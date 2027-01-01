"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { FormFooter } from "@/components/ui/form-footer";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useFrozen } from "@/hooks/use-frozen";
import { useSave } from "@/hooks/use-save";
import type { SubjectSummary, TeacherOption } from "@/lib/schemas";

function TeacherPicker({
  currentIds,
  teachers,
  onSubmit,
  onClose,
}: {
  currentIds: string[];
  teachers: TeacherOption[];
  onSubmit: (teacherIds: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const { isSaving, problem, save } = useSave();
  const [chosen, setChosen] = useState(currentIds);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const found = teachers
    .filter((teacher) => teacher.name.toLowerCase().includes(query))
    // yang sudah mengampu tetap kelihatan di atas
    .sort(
      (a, b) =>
        Number(currentIds.includes(b.id)) - Number(currentIds.includes(a.id)),
    );

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save(async () => {
          await onSubmit(chosen);
          onClose();
        });
      }}
    >
      <Input
        aria-label="Cari guru"
        placeholder="Cari guru"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <ScrollArea className="h-[300px] rounded-xl border px-3 py-1">
        {found.map((teacher) => (
          <label
            key={teacher.id}
            className="flex min-h-11 cursor-pointer items-center gap-3"
          >
            <Checkbox
              checked={chosen.includes(teacher.id)}
              onCheckedChange={(checked) =>
                setChosen((now) =>
                  checked
                    ? [...now, teacher.id]
                    : now.filter((id) => id !== teacher.id),
                )
              }
            />
            {teacher.name}
          </label>
        ))}
        {found.length === 0 && (
          <p className="py-3 text-muted-foreground">
            {teachers.length ? "Tidak ada guru yang cocok." : "Belum ada guru."}
          </p>
        )}
      </ScrollArea>
      <FormFooter
        problem={problem}
        isSaving={isSaving}
        label={`Simpan ${chosen.length} guru`}
        onCancel={onClose}
      />
    </form>
  );
}

/** Siapa saja yang mengampu satu mata pelajaran. */
export function AssignTeacherDialog({
  subject,
  teachers,
  onSubmit,
  onClose,
}: {
  /** Null selama dialognya tertutup. */
  subject: SubjectSummary | null;
  teachers: TeacherOption[];
  /** Gagal dengan alasannya kalau belum tersimpan. */
  onSubmit: (teacherIds: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const shown = useFrozen(subject !== null, subject);
  return (
    <Dialog open={subject !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Guru {shown?.name}</DialogTitle>
          <DialogDescription>
            Yang dipilih bisa memberi tugas, materi, dan nilai di pelajaran ini.
          </DialogDescription>
        </DialogHeader>
        {shown && (
          <TeacherPicker
            key={shown.id}
            currentIds={shown.teachers.map((teacher) => teacher.id)}
            teachers={teachers}
            onSubmit={onSubmit}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
