"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { updateScheduleTemplates } from "@/lib/handlers/settings";
import type { ScheduleTemplateSummary } from "@/lib/schemas";

const minutes = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};
const clock = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

export function LessonHours({ hours }: { hours: ScheduleTemplateSummary[] }) {
  const { toast } = useToast();
  const [slots, setSlots] = useState(hours);
  const [problem, setProblem] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const edit = (id: string, change: Partial<ScheduleTemplateSummary>) =>
    setSlots((now) =>
      now.map((slot) => (slot.id === id ? { ...slot, ...change } : slot)),
    );

  const add = () =>
    setSlots((now) => {
      const last = now[now.length - 1];
      const lessons = now.filter((slot) => !slot.isBreak);
      const length = lessons.length
        ? minutes(lessons[0].endTime) - minutes(lessons[0].startTime)
        : 45;
      const start = last ? minutes(last.endTime) : 7 * 60;
      const end = Math.min(start + length, 24 * 60 - 1);
      return [
        ...now,
        {
          id: `new-${Date.now()}`,
          name: `Jam ke-${lessons.length + 1}`,
          startTime: clock(Math.min(start, end)),
          endTime: clock(end),
          duration: length,
          isBreak: false,
        },
      ];
    });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const sorted = [...slots].sort((a, b) =>
      a.startTime.localeCompare(b.startTime),
    );
    const bad = sorted.find(
      (slot) =>
        !slot.name.trim() ||
        !slot.startTime ||
        !slot.endTime ||
        slot.endTime <= slot.startTime,
    );
    const clash = sorted.find(
      (slot, index) => index > 0 && slot.startTime < sorted[index - 1].endTime,
    );
    if (bad) {
      setProblem(
        bad.name.trim()
          ? `${bad.name}: jam selesai harus sesudah jam mulai.`
          : "Setiap jam perlu nama.",
      );
      return;
    }
    if (clash) {
      setProblem(`${clash.name} mulai sebelum jam sebelumnya selesai.`);
      return;
    }
    setProblem("");
    setIsSaving(true);
    try {
      setSlots(
        await updateScheduleTemplates(
          sorted.map((slot) => ({
            id: slot.id.startsWith("new-") ? undefined : slot.id,
            name: slot.name.trim(),
            startTime: slot.startTime,
            endTime: slot.endTime,
            duration: minutes(slot.endTime) - minutes(slot.startTime),
            isBreak: slot.isBreak,
          })),
        ),
      );
      toast({ title: "Jam pelajaran disimpan" });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Belum tersimpan.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className="sheet" onSubmit={save} noValidate>
      <p className="text-muted-foreground">
        Jam ini jadi pilihan saat menambah jadwal. Jadwal yang sudah ada tidak
        ikut berubah.
      </p>
      <ul className="hours">
        {slots.map((slot) => (
          <li key={slot.id}>
            <Input
              aria-label="Nama jam"
              value={slot.name}
              onChange={(event) => edit(slot.id, { name: event.target.value })}
            />
            <Input
              type="time"
              aria-label={`Mulai ${slot.name}`}
              value={slot.startTime}
              onChange={(event) =>
                edit(slot.id, { startTime: event.target.value })
              }
            />
            <Input
              type="time"
              aria-label={`Selesai ${slot.name}`}
              value={slot.endTime}
              onChange={(event) => edit(slot.id, { endTime: event.target.value })}
            />
            <label>
              <Checkbox
                checked={slot.isBreak}
                onCheckedChange={(checked) =>
                  edit(slot.id, { isBreak: checked === true })
                }
              />
              Istirahat
            </label>
            <button
              type="button"
              className="row-menu"
              aria-label={`Hapus ${slot.name}`}
              onClick={() =>
                setSlots((now) => now.filter((item) => item.id !== slot.id))
              }
            >
              <X aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <p role="alert" className="text-destructive empty:hidden">
        {problem}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSaving}>
          Simpan
        </Button>
        <Button type="button" variant="outline" onClick={add}>
          Tambah jam
        </Button>
      </div>
    </form>
  );
}
