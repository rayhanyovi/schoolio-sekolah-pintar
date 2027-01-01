"use client";

import { SubjectMark } from "@/components/dash/marks";
import { Row, RowMenu } from "@/components/dash/List";
import { SUBJECT_CATEGORIES, type SubjectCategory } from "@/lib/constants";
import type { SubjectSummary } from "@/lib/schemas";

interface SubjectCardProps {
  subject: SubjectSummary;
  /** Kosong untuk yang hanya boleh melihat. */
  onEdit?: (subject: SubjectSummary) => void;
  onAssign: (subject: SubjectSummary) => void;
  onDelete: (id: string) => void;
}

export function SubjectCard({
  subject,
  onEdit,
  onAssign,
  onDelete,
}: SubjectCardProps) {
  const majors = subject.appliesToAllMajors
    ? "semua jurusan"
    : subject.majorCodes.length > 0
      ? `jurusan ${subject.majorCodes.join(" dan ")}`
      : null;
  return (
    <Row
      before={<SubjectMark name={subject.name} />}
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
          onEdit && { label: "Ubah", onSelect: () => onEdit(subject) },
          onEdit && {
            label: "Atur guru",
            onSelect: () => onAssign(subject),
          },
          onEdit && {
            label: "Hapus",
            onSelect: () => onDelete(subject.id),
            danger: true,
          },
        ]}
      />
    </Row>
  );
}
