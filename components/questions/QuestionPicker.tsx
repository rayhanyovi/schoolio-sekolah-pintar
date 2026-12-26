"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ASSIGNMENT_TYPES, type AssignmentType } from "@/lib/constants";
import type { QuestionSummary, SubjectSummary } from "@/lib/schemas";

/** Soal-soal menurut urutan dipilihnya, bukan urutan di Bank Soal. */
export const inPickedOrder = (questions: QuestionSummary[], ids: string[]) =>
  ids.flatMap((id) => questions.find((item) => item.id === id) ?? []);

export const sumPoints = (questions: QuestionSummary[]) =>
  questions.reduce((sum, item) => sum + item.points, 0);

/** Daftar Bank Soal untuk dicentang, dengan pencarian dan saringannya. */
export function QuestionPicker({
  questions,
  subjects,
  chosen,
  onChange,
  startSubject = "all",
}: {
  questions: QuestionSummary[];
  subjects: SubjectSummary[];
  chosen: string[];
  onChange: (ids: string[]) => void;
  /** Nama mata pelajaran yang langsung tersaring saat dibuka. */
  startSubject?: string;
}) {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState(startSubject || "all");
  const [type, setType] = useState("all");

  const query = search.trim().toLowerCase();
  const found = questions.filter(
    (item) =>
      (subject === "all" || item.subject === subject) &&
      (type === "all" || item.type === type) &&
      `${item.text} ${item.topic}`.toLowerCase().includes(query),
  );
  const foundIds = found.map((item) => item.id);
  const hasAll = found.length > 0 && foundIds.every((id) => chosen.includes(id));

  return (
    <div className="space-y-3">
      <Input
        aria-label="Cari soal"
        placeholder="Cari soal"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="grid grid-cols-2 gap-2">
        <Select value={subject} onValueChange={setSubject}>
          <SelectTrigger aria-label="Mata pelajaran soal">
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
        <Select value={type} onValueChange={setType}>
          <SelectTrigger aria-label="Tipe soal">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua tipe</SelectItem>
            {Object.entries(ASSIGNMENT_TYPES).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="max-h-[38dvh] overflow-y-auto rounded-xl border px-3">
        {found.map((item) => (
          <label
            key={item.id}
            className="flex cursor-pointer items-start gap-3 border-b py-3 last:border-0"
          >
            <Checkbox
              className="mt-1"
              checked={chosen.includes(item.id)}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...chosen, item.id]
                    : chosen.filter((id) => id !== item.id),
                )
              }
            />
            <span className="min-w-0">
              <span className="line-clamp-2 break-words">{item.text}</span>
              <span className="text-sm text-muted-foreground">
                {[
                  item.subject,
                  item.topic,
                  ASSIGNMENT_TYPES[item.type as AssignmentType],
                  `${item.points} poin`,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </span>
          </label>
        ))}
        {found.length === 0 && (
          <p className="py-4 text-muted-foreground">
            {questions.length
              ? "Tidak ada soal yang cocok."
              : "Bank Soal masih kosong."}
          </p>
        )}
      </div>
      {found.length > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() =>
            onChange(
              hasAll
                ? chosen.filter((id) => !foundIds.includes(id))
                : [...new Set([...chosen, ...foundIds])],
            )
          }
        >
          {hasAll ? "Lepas" : "Pilih"} {found.length} soal ini
        </Button>
      )}
    </div>
  );
}
