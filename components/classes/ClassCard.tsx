"use client";

import { ClassMark } from "@/components/dash/marks";
import { Row, RowMenu } from "@/components/dash/List";
import type { ClassSummary } from "@/lib/schemas";

interface ClassCardProps {
  classData: ClassSummary;
  /** Kosong untuk yang hanya boleh melihat. */
  onEdit?: (classData: ClassSummary) => void;
  onDelete: (id: string) => void;
  onViewDetails: (classData: ClassSummary) => void;
}

export function ClassCard({
  classData,
  onEdit,
  onDelete,
  onViewDetails,
}: ClassCardProps) {
  return (
    <Row
      before={<ClassMark name={classData.name} />}
      title={classData.name}
      onOpen={() => onViewDetails(classData)}
      detail={[
        classData.homeroomTeacher && `Wali kelas ${classData.homeroomTeacher}`,
        classData.academicYear,
      ]}
    >
      <span className="count">
        <b>{classData.studentCount} siswa</b>
        {/* Jenis kelamin boleh kosong; "0 laki-laki" akan terbaca salah. */}
        {classData.maleCount + classData.femaleCount > 0 &&
          `${classData.maleCount} laki-laki, ${classData.femaleCount} perempuan`}
      </span>
      <RowMenu
        about={classData.name}
        actions={[
          { label: "Lihat", onSelect: () => onViewDetails(classData) },
          onEdit && { label: "Ubah", onSelect: () => onEdit(classData) },
          onEdit && {
            label: "Hapus",
            onSelect: () => onDelete(classData.id),
            danger: true,
          },
        ]}
      />
    </Row>
  );
}
