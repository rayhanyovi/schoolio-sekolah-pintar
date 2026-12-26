"use client";

import { Row, RowMenu } from "@/components/dash/List";
import type { ClassSummary } from "@/lib/schemas";

interface ClassCardProps {
  classData: ClassSummary;
  onEdit: (classData: ClassSummary) => void;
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
      title={classData.name}
      onOpen={() => onViewDetails(classData)}
      detail={[
        classData.homeroomTeacher && `Wali kelas ${classData.homeroomTeacher}`,
        classData.academicYear,
      ]}
    >
      <span className="count">
        <b>{classData.studentCount} siswa</b>
        {classData.maleCount} laki-laki, {classData.femaleCount} perempuan
      </span>
      <RowMenu
        about={classData.name}
        actions={[
          { label: "Lihat", onSelect: () => onViewDetails(classData) },
          { label: "Ubah", onSelect: () => onEdit(classData) },
          {
            label: "Hapus",
            onSelect: () => onDelete(classData.id),
            danger: true,
          },
        ]}
      />
    </Row>
  );
}
