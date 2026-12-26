"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { UserSummary } from "@/lib/schemas";

function ParentPicker({
  parents,
  linkedIds,
  onSave,
  onClose,
}: {
  parents: UserSummary[];
  linkedIds: string[];
  onSave: (parentIds: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState(linkedIds);
  const [search, setSearch] = useState("");
  const [problem, setProblem] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const query = search.trim().toLowerCase();
  const found = parents
    .filter(
      (parent) =>
        parent.name.toLowerCase().includes(query) ||
        (parent.email ?? "").toLowerCase().includes(query),
    )
    // the ones already linked stay in sight
    .sort(
      (a, b) =>
        Number(linkedIds.includes(b.id)) - Number(linkedIds.includes(a.id)),
    );

  const save = async () => {
    setProblem("");
    setIsSaving(true);
    try {
      await onSave(chosen);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Belum tersimpan.");
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Input
        aria-label="Cari orang tua"
        placeholder="Cari nama atau email"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <ScrollArea className="h-[260px] rounded-xl border px-3 py-1">
        {found.map((parent) => (
          <label
            key={parent.id}
            className="flex min-h-12 cursor-pointer items-center gap-3"
          >
            <Checkbox
              checked={chosen.includes(parent.id)}
              onCheckedChange={(checked) =>
                setChosen((now) =>
                  checked
                    ? [...now, parent.id]
                    : now.filter((id) => id !== parent.id),
                )
              }
            />
            <span className="min-w-0">
              {parent.name}
              <span className="block truncate text-sm text-muted-foreground">
                {parent.email}
              </span>
            </span>
          </label>
        ))}
        {found.length === 0 && (
          <p className="py-3 text-muted-foreground">
            Tidak ada akun orang tua yang cocok.
          </p>
        )}
      </ScrollArea>
      <p role="alert" className="text-destructive empty:hidden">
        {problem}
      </p>
      <DialogFooter className="gap-2 sm:space-x-0">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button onClick={() => void save()} disabled={isSaving}>
          Simpan
        </Button>
      </DialogFooter>
    </div>
  );
}

/** Which parents belong to one student. */
export function LinkUserDialog({
  student,
  parents,
  linkedIds,
  onSave,
  onClose,
}: {
  /** Null while it is closed. */
  student: UserSummary | null;
  parents: UserSummary[];
  linkedIds: string[];
  /** Rejects with the reason when it could not be saved. */
  onSave: (parentIds: string[]) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <Dialog open={student !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Orang tua {student?.name}</DialogTitle>
          <DialogDescription>
            Yang dipilih bisa melihat nilai, tugas, dan absensinya.
          </DialogDescription>
        </DialogHeader>
        {student && (
          <ParentPicker
            key={student.id}
            parents={parents}
            linkedIds={linkedIds}
            onSave={onSave}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
