"use client";

import { useState } from "react";
import { inPickedOrder, sumPoints } from "@/components/questions/QuestionPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  QuestionPackageSummary,
  QuestionSummary,
  SubjectSummary,
} from "@/lib/schemas";

type PickerProps = {
  packages: QuestionPackageSummary[];
  questions: QuestionSummary[];
  subjects: SubjectSummary[];
  startSubject?: string;
  onSelect: (pkg: QuestionPackageSummary) => void;
};

function Picker({
  packages,
  questions,
  subjects,
  startSubject = "all",
  onSelect,
  onClose,
}: PickerProps & { onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState(startSubject || "all");
  const [pickedId, setPickedId] = useState("");
  const query = search.trim().toLowerCase();
  const found = packages.filter(
    (item) =>
      (subject === "all" || item.subject === subject) &&
      `${item.name} ${item.description}`.toLowerCase().includes(query),
  );
  // Paket yang tersaring keluar tidak ikut terpilih.
  const picked = found.find((item) => item.id === pickedId);

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label="Cari paket soal"
          placeholder="Cari paket soal"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select value={subject} onValueChange={setSubject}>
          <SelectTrigger aria-label="Mata pelajaran paket">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua mata pelajaran</SelectItem>
            {subjects.map((item) => (
              <SelectItem key={item.id} value={item.name}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="max-h-[45dvh] overflow-y-auto rounded-xl border px-3">
        {found.map((item) => {
          const inside = inPickedOrder(questions, item.questionIds);
          return (
            <div key={item.id} className="border-b py-3 last:border-0">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="radio"
                  name="question-package"
                  className="mt-1.5 h-4 w-4 accent-[hsl(var(--primary))]"
                  checked={picked?.id === item.id}
                  onChange={() => setPickedId(item.id)}
                />
                <span className="min-w-0">
                  <b className="font-medium">{item.name}</b>
                  <span className="block text-sm text-muted-foreground">
                    {[
                      item.subject,
                      `${inside.length} soal`,
                      `${sumPoints(inside)} poin`,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
              </label>
              {picked?.id === item.id && (
                <ol className="ml-11 mt-2 list-decimal space-y-1 text-sm">
                  {inside.map((question) => (
                    <li key={question.id} className="break-words">
                      {question.text}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
        {found.length === 0 && (
          <p className="py-4 text-muted-foreground">
            {packages.length
              ? "Tidak ada paket soal yang cocok."
              : "Belum ada paket soal."}
          </p>
        )}
      </div>
      <DialogFooter className="gap-2 sm:space-x-0">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button
          disabled={!picked?.questionIds.length}
          onClick={() => {
            if (!picked) return;
            onSelect(picked);
            onClose();
          }}
        >
          Pakai paket ini
        </Button>
      </DialogFooter>
    </>
  );
}

export function SelectPackageDialog({
  open,
  onOpenChange,
  ...picker
}: PickerProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pakai paket soal</DialogTitle>
          <DialogDescription>
            Semua soal di dalam paketnya masuk ke tugas ini.
          </DialogDescription>
        </DialogHeader>
        <Picker {...picker} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
