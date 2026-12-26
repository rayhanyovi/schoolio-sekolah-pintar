"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { ASSIGNMENT_TYPES, DIFFICULTY_LEVELS } from "@/lib/constants";
import { optionLetter } from "@/lib/question-answers";
import type { QuestionSummary, SubjectSummary } from "@/lib/schemas";

type Option = { key: number; text: string; isRight: boolean };

const toOptions = (question: QuestionSummary | null): Option[] =>
  (question?.options.length ? question.options : ["", "", "", ""]).map(
    (text, index) => ({
      key: index,
      text,
      isRight: Boolean(question?.correctAnswers.includes(index)),
    }),
  );

type FormProps = {
  question: QuestionSummary | null;
  subjects: SubjectSummary[];
  /** Gagal dengan alasannya kalau belum tersimpan. */
  onSave: (question: Partial<QuestionSummary>) => Promise<void>;
};

function QuestionForm({
  question,
  subjects,
  onSave,
  onClose,
}: FormProps & { onClose: () => void }) {
  const { isSaving, problem, setProblem, save } = useSave();
  const [form, setForm] = useState({
    type: question?.type ?? "MCQ",
    subject: question?.subject ?? (subjects.length === 1 ? subjects[0].name : ""),
    topic: question?.topic ?? "",
    difficulty: question?.difficulty ?? "MEDIUM",
    points: String(question?.points ?? 10),
    text: question?.text ?? "",
    rubric: question?.rubric ?? "",
  });
  // Pilihan disimpan walau tipenya sempat diganti, jadi tidak hilang.
  const [options, setOptions] = useState(() => toOptions(question));
  const change = (next: Partial<typeof form>) =>
    setForm((now) => ({ ...now, ...next }));
  const changeOption = (key: number, next: Partial<Option>) =>
    setOptions((now) =>
      now.map((item) => (item.key === key ? { ...item, ...next } : item)),
    );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const points = Number(form.points);
    const filled = options.filter((item) => item.text.trim());
    const isChoice = form.type === "MCQ";
    const missing = !form.subject
      ? "Pilih mata pelajarannya."
      : !form.topic.trim()
        ? "Isi topik atau babnya."
        : !Number.isInteger(points) || points < 1
          ? "Poin harus angka bulat, minimal 1."
          : !form.text.trim()
            ? "Tulis pertanyaannya."
            : isChoice && filled.length < 2
              ? "Isi minimal dua pilihan jawaban."
              : isChoice && !options.some((item) => item.isRight)
                ? "Centang pilihan yang benar."
                : isChoice && options.some((item) => item.isRight && !item.text.trim())
                  ? "Pilihan yang benar masih kosong."
                  : "";
    setProblem(missing);
    if (missing) return;
    void save(async () => {
      await onSave({
        ...form,
        points,
        topic: form.topic.trim(),
        text: form.text.trim(),
        rubric: form.type === "ESSAY" ? form.rubric.trim() : "",
        options: isChoice ? filled.map((item) => item.text.trim()) : [],
        correctAnswers: isChoice
          ? filled.flatMap((item, index) => (item.isRight ? [index] : []))
          : [],
        allowedFormats: question?.allowedFormats ?? [],
      });
      onClose();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="question-type">Tipe soal</Label>
          <Select
            value={form.type}
            onValueChange={(type) => change({ type })}
          >
            <SelectTrigger id="question-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ASSIGNMENT_TYPES).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="question-subject">Mata pelajaran</Label>
          <Select
            value={form.subject}
            onValueChange={(subject) => change({ subject })}
          >
            <SelectTrigger id="question-subject">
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
        <div className="space-y-2">
          <Label htmlFor="question-topic">Topik atau bab</Label>
          <Input
            id="question-topic"
            value={form.topic}
            onChange={(event) => change({ topic: event.target.value })}
            placeholder="Aljabar"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="question-difficulty">Tingkat</Label>
            <Select
              value={form.difficulty}
              onValueChange={(difficulty) => change({ difficulty })}
            >
              <SelectTrigger id="question-difficulty">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DIFFICULTY_LEVELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="question-points">Poin</Label>
            <Input
              id="question-points"
              inputMode="numeric"
              value={form.points}
              onChange={(event) => change({ points: event.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="question-text">Pertanyaan</Label>
        <Textarea
          id="question-text"
          value={form.text}
          onChange={(event) => change({ text: event.target.value })}
          rows={3}
        />
      </div>

      {form.type === "MCQ" && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">
            Pilihan jawaban, centang yang benar
          </legend>
          {options.map((item, index) => (
            <div key={item.key} className="flex items-center gap-2">
              <Checkbox
                aria-label={`Pilihan ${optionLetter(index)} benar`}
                checked={item.isRight}
                onCheckedChange={(checked) =>
                  changeOption(item.key, { isRight: checked === true })
                }
              />
              <span className="w-5 text-sm font-medium">
                {optionLetter(index)}.
              </span>
              <Input
                aria-label={`Pilihan ${optionLetter(index)}`}
                value={item.text}
                onChange={(event) =>
                  changeOption(item.key, { text: event.target.value })
                }
              />
              {options.length > 2 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Hapus pilihan ${optionLetter(index)}`}
                  onClick={() =>
                    setOptions(options.filter(({ key }) => key !== item.key))
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setOptions([
                  ...options,
                  {
                    key: Math.max(...options.map(({ key }) => key)) + 1,
                    text: "",
                    isRight: false,
                  },
                ])
              }
            >
              <Plus className="mr-1 h-4 w-4" />
              Tambah pilihan
            </Button>
          )}
        </fieldset>
      )}

      {form.type === "ESSAY" && (
        <div className="space-y-2">
          <Label htmlFor="question-rubric">
            Rubrik penilaian (boleh kosong)
          </Label>
          <Textarea
            id="question-rubric"
            value={form.rubric}
            onChange={(event) => change({ rubric: event.target.value })}
            rows={3}
          />
        </div>
      )}

      <FormFooter problem={problem} isSaving={isSaving} onCancel={onClose} />
    </form>
  );
}

export function QuestionFormDialog({
  open,
  onOpenChange,
  question,
  ...form
}: FormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const shown = useFrozen(open, question);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{shown ? "Ubah soal" : "Buat soal"}</DialogTitle>
          <DialogDescription>
            {shown
              ? "Tugas yang memakai soal ini ikut berubah."
              : "Soalnya masuk ke Bank Soal dan bisa dipakai di banyak tugas."}
          </DialogDescription>
        </DialogHeader>
        <QuestionForm
          {...form}
          question={shown}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
