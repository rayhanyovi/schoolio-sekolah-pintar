"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import {
  inPickedOrder,
  QuestionPicker,
  sumPoints,
} from "@/components/questions/QuestionPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormFooter } from "@/components/ui/form-footer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useFrozen } from "@/hooks/use-frozen";
import { useSave } from "@/hooks/use-save";
import type {
  QuestionPackageSummary,
  QuestionSummary,
  SubjectSummary,
} from "@/lib/schemas";

type FormProps = {
  package_: QuestionPackageSummary | null;
  availableQuestions: QuestionSummary[];
  subjects: SubjectSummary[];
  /** Gagal dengan alasannya kalau belum tersimpan. */
  onSave: (pkg: Partial<QuestionPackageSummary>) => Promise<void>;
};

function PackageForm({
  package_,
  availableQuestions,
  subjects,
  onSave,
  onClose,
}: FormProps & { onClose: () => void }) {
  const { isSaving, problem, setProblem, save } = useSave();
  const [name, setName] = useState(package_?.name ?? "");
  const [description, setDescription] = useState(package_?.description ?? "");
  const [subject, setSubject] = useState(package_?.subject ?? "");
  const [ids, setIds] = useState(package_?.questionIds ?? []);
  const picked = inPickedOrder(availableQuestions, ids);

  const move = (index: number, by: number) => {
    const next = picked.map((item) => item.id);
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setIds(next);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !subject || !picked.length) {
      setProblem(
        !name.trim()
          ? "Isi nama paketnya."
          : !subject
            ? "Pilih mata pelajarannya."
            : "Pilih minimal satu soal.",
      );
      return;
    }
    void save(async () => {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        subject,
        questionIds: picked.map((item) => item.id),
      });
      onClose();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="min-w-0 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="package-name">Nama paket</Label>
          <Input
            id="package-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="UTS Matematika kelas 10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="package-subject">Mata pelajaran</Label>
          <Select value={subject} onValueChange={setSubject}>
            <SelectTrigger id="package-subject">
              <SelectValue placeholder="Pilih mata pelajaran" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((item) => (
                <SelectItem key={item.id} value={item.name}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="package-description">Keterangan (boleh kosong)</Label>
        <Textarea
          id="package-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={2}
        />
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">
          Isi paket: {picked.length} soal, {sumPoints(picked)} poin
        </h3>
        {picked.length > 0 && (
          <ol className="rounded-xl border px-3">
            {picked.map((item, index) => (
              <li
                key={item.id}
                className="flex items-center gap-1 border-b py-1 last:border-0"
              >
                <span className="min-w-0 flex-1 truncate">
                  {index + 1}. {item.text}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === 0}
                  aria-label={`Naikkan soal ${index + 1}`}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === picked.length - 1}
                  aria-label={`Turunkan soal ${index + 1}`}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Lepas soal ${index + 1}`}
                  onClick={() => setIds(ids.filter((id) => id !== item.id))}
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">Ambil dari Bank Soal</h3>
        <QuestionPicker
          questions={availableQuestions}
          subjects={subjects}
          chosen={ids}
          onChange={setIds}
          startSubject={package_?.subject}
        />
      </section>

      <FormFooter problem={problem} isSaving={isSaving} onCancel={onClose} />
    </form>
  );
}

export function PackageFormDialog({
  open,
  onOpenChange,
  package_,
  ...form
}: FormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const shown = useFrozen(open, package_);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{shown ? "Ubah paket soal" : "Buat paket soal"}</DialogTitle>
          <DialogDescription>
            Soal yang sering dipakai bersama, supaya sekali pilih langsung masuk
            ke tugas.
          </DialogDescription>
        </DialogHeader>
        <PackageForm
          {...form}
          package_={shown}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
