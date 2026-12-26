"use client";

import { SubjectMark } from "@/components/dash/marks";
import { Row, RowMenu } from "@/components/dash/List";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ASSIGNMENT_TYPES,
  type AssignmentType,
  DIFFICULTY_LEVELS,
  type DifficultyLevel,
} from "@/lib/constants";
import type { QuestionSummary } from "@/lib/schemas";

interface QuestionCardProps {
  question: QuestionSummary;
  selected?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
  onEdit?: (question: QuestionSummary) => void;
  onDuplicate?: (question: QuestionSummary) => void;
  onDelete?: (question: QuestionSummary) => void;
  onAddToPackage?: (question: QuestionSummary) => void;
  selectable?: boolean;
}

export function QuestionCard({
  question,
  selected = false,
  onSelect,
  onEdit,
  onDuplicate,
  onDelete,
  onAddToPackage,
  selectable = false,
}: QuestionCardProps) {
  return (
    <Row
      before={
        selectable ? (
          <Checkbox
            checked={selected}
            onCheckedChange={(checked) =>
              onSelect?.(question.id, checked as boolean)
            }
            aria-label={`Pilih soal: ${question.text}`}
          />
        ) : (
          <SubjectMark name={question.subject} />
        )
      }
      title={question.text}
      onOpen={onEdit && (() => onEdit(question))}
      detail={[
        question.subject,
        question.topic,
        ASSIGNMENT_TYPES[question.type as AssignmentType],
      ]}
    >
      <span className="count">
        <b>{DIFFICULTY_LEVELS[question.difficulty as DifficultyLevel]}</b>
        {question.points} poin
      </span>
      <RowMenu
        about="soal ini"
        actions={[
          onEdit && { label: "Ubah", onSelect: () => onEdit(question) },
          onDuplicate && {
            label: "Duplikat",
            onSelect: () => onDuplicate(question),
          },
          onAddToPackage && {
            label: "Tambah ke paket",
            onSelect: () => onAddToPackage(question),
          },
          onDelete && {
            label: "Hapus",
            onSelect: () => onDelete(question),
            danger: true,
          },
        ]}
      />
    </Row>
  );
}
