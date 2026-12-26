"use client";

import { Row, RowMenu } from "@/components/dash/List";
import { SUBJECT_CATEGORIES, type SubjectCategory } from "@/lib/constants";
import type { SubjectSummary } from "@/lib/schemas";

interface SubjectCardProps {
  subject: SubjectSummary;
  onEdit: (subject: SubjectSummary) => void;
  onDelete: (id: string) => void;
}

export function SubjectCard({ subject, onEdit, onDelete }: SubjectCardProps) {
  const majors = subject.appliesToAllMajors
    ? "semua jurusan"
    : subject.majorCodes.length > 0
      ? `jurusan ${subject.majorCodes.join(" dan ")}`
      : null;
  return (
    <Row
      title={subject.name}
      detail={[
        subject.code,
        SUBJECT_CATEGORIES[subject.category as SubjectCategory],
        majors,
      ]}
      text={
        subject.teachers.length > 0
          ? `Diajar ${subject.teachers.map((teacher) => teacher.name).join(", ")}`
          : "Belum ada guru pengampu"
      }
    >
      <span className="count">{subject.classIds.length} kelas</span>
      <RowMenu
        about={subject.name}
        actions={[
          { label: "Ubah", onSelect: () => onEdit(subject) },
          {
            label: "Hapus",
            onSelect: () => onDelete(subject.id),
            danger: true,
          },
        ]}
      />
    </Row>
  );
}
