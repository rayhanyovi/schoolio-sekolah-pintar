"use client";

import { useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { listClassStudents } from "@/lib/handlers/classes";
import type { ClassSummary } from "@/lib/schemas";
import { getErrorMessage } from "@/lib/utils";

interface ClassDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classData: ClassSummary | null;
}

export function ClassDetailSheet({ open, onOpenChange, classData }: ClassDetailSheetProps) {
  const { data: students = [], error, isPending: isLoading } = useQuery({
    queryKey: ["class-students", classData?.id],
    queryFn: () => listClassStudents(classData!.id),
    enabled: open && Boolean(classData),
    staleTime: 0,
  });

  if (!classData) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="pr-10 text-left">
          <SheetTitle>{classData.name}</SheetTitle>
          <p className="text-muted-foreground">
            {[
              classData.homeroomTeacher
                ? `Wali kelas ${classData.homeroomTeacher}`
                : "Belum ada wali kelas",
              classData.major && `jurusan ${classData.major}`,
              classData.academicYear,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </SheetHeader>

        <section className="mt-6">
          <h3 className="font-display text-lg font-bold">
            {classData.studentCount} siswa
          </h3>
          {classData.maleCount + classData.femaleCount > 0 && (
            <p className="text-sm text-muted-foreground">
              {classData.maleCount} laki-laki, {classData.femaleCount} perempuan
            </p>
          )}
          {isLoading ? (
            <p className="py-6 text-muted-foreground" aria-live="polite">
              Memuat data siswa…
            </p>
          ) : error ? (
            <p role="alert" className="py-6 text-destructive">
              {getErrorMessage(error, "Daftar siswa belum bisa dimuat.")}
            </p>
          ) : students.length > 0 ? (
            <ol className="mt-3">
              {students.map((student, index) => (
                <li
                  key={student.id}
                  className="flex items-baseline gap-3 border-b py-2.5 last:border-0"
                >
                  <span className="w-6 text-muted-foreground">{index + 1}</span>
                  <span className="flex-1 font-medium">{student.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {student.gender === "MALE"
                      ? "Laki-laki"
                      : student.gender === "FEMALE"
                        ? "Perempuan"
                        : "Belum diisi"}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-6 text-muted-foreground">Belum ada siswa.</p>
          )}
        </section>
      </SheetContent>
    </Sheet>
  );
}
