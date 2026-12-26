import { jsonError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

type Input = {
  year: string;
  semester: string;
  startDate: Date;
  endDate: Date;
};

/** Alasan sebuah semester tidak bisa disimpan, atau `null`. */
export const rejectAcademicYear = async (
  schoolId: string,
  input: Input,
  ownId?: string
) => {
  const [, first, second] = /^(\d{4})\/(\d{4})$/.exec(input.year) ?? [];
  if (!first || Number(second) !== Number(first) + 1) {
    return jsonError(
      "VALIDATION_ERROR",
      "Tulis tahun ajaran seperti 2026/2027.",
      400
    );
  }
  if (input.semester !== "ODD" && input.semester !== "EVEN") {
    return jsonError("VALIDATION_ERROR", "Semester tidak valid.", 400);
  }
  const start = input.startDate.getTime();
  const end = input.endDate.getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return jsonError("VALIDATION_ERROR", "Isi tanggal mulai dan selesai.", 400);
  }
  if (end <= start) {
    return jsonError(
      "VALIDATION_ERROR",
      "Tanggal selesai harus sesudah tanggal mulai.",
      400
    );
  }
  const same = await prisma.academicYear.findFirst({
    where: {
      schoolId,
      year: input.year,
      semester: input.semester,
      ...(ownId ? { id: { not: ownId } } : {}),
    },
    select: { id: true },
  });
  return same
    ? jsonError("CONFLICT", "Semester ini sudah ada di daftar.", 409)
    : null;
};
