"use client";

import { useState } from "react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormFooter } from "@/components/ui/form-footer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFrozen } from "@/hooks/use-frozen";
import { useSave } from "@/hooks/use-save";
import { EVENT_TYPES, type EventType } from "@/lib/constants";
import type { CalendarEventSummary } from "@/lib/schemas";

/** Tanggal dikirim sebagai yyyy-MM-dd, supaya tidak bergeser karena zona waktu. */
export type EventFormValues = {
  title: string;
  description: string;
  date: string;
  endDate: string | null;
  type: EventType;
};

const inputDate = (date?: Date | null) =>
  date ? format(date, "yyyy-MM-dd") : "";

type FormProps = {
  event: CalendarEventSummary | null;
  /** Hari yang sudah terisi untuk acara baru. */
  day: Date;
  /** Gagal dengan alasannya kalau belum tersimpan. */
  onSubmit: (data: EventFormValues) => Promise<void>;
};

function EventForm({
  event,
  day,
  onSubmit,
  onClose,
}: FormProps & { onClose: () => void }) {
  const { isSaving, problem, setProblem, save } = useSave();
  const [form, setForm] = useState({
    title: event?.title ?? "",
    description: event?.description ?? "",
    date: inputDate(event?.date ?? day),
    endDate: inputDate(event?.endDate),
    type: (event?.type ?? "ACADEMIC") as EventType,
  });
  const change = (next: Partial<typeof form>) =>
    setForm((now) => ({ ...now, ...next }));

  const submit = (submitted: React.FormEvent) => {
    submitted.preventDefault();
    if (!form.title.trim() || !form.date) {
      setProblem("Judul dan tanggal mulai wajib diisi.");
      return;
    }
    if (form.endDate && form.endDate < form.date) {
      setProblem("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      return;
    }
    void save(async () => {
      await onSubmit({
        ...form,
        title: form.title.trim(),
        endDate: form.endDate || null,
      });
      onClose();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="event-title">Judul</Label>
        <Input
          id="event-title"
          value={form.title}
          onChange={(e) => change({ title: e.target.value })}
          placeholder="Ujian Tengah Semester"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="event-type">Jenis</Label>
        <Select
          value={form.type}
          onValueChange={(value) => change({ type: value as EventType })}
        >
          <SelectTrigger id="event-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(EVENT_TYPES).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="event-date">Mulai</Label>
          <Input
            id="event-date"
            type="date"
            value={form.date}
            onChange={(e) => change({ date: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="event-end">Selesai (boleh kosong)</Label>
          <Input
            id="event-end"
            type="date"
            min={form.date}
            value={form.endDate}
            onChange={(e) => change({ endDate: e.target.value })}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="event-description">Keterangan (boleh kosong)</Label>
        <Textarea
          id="event-description"
          value={form.description}
          onChange={(e) => change({ description: e.target.value })}
          rows={3}
        />
      </div>
      <FormFooter problem={problem} isSaving={isSaving} onCancel={onClose} />
    </form>
  );
}

export function EventFormDialog({
  open,
  onOpenChange,
  event,
  ...form
}: FormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const shown = useFrozen(open, event);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shown ? "Ubah acara" : "Tambah acara"}</DialogTitle>
        </DialogHeader>
        <EventForm {...form} event={shown} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
