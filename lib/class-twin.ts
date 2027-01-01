import { jsonError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

/** 409 kalau tahun ajaran itu sudah punya kelas dengan nama yang sama. */
export const findClassTwin = async (
  schoolId: string,
  academicYearId: string,
  name: string,
  ownId?: string
) => {
  const twin = await prisma.class.findFirst({
    where: {
      schoolId,
      academicYearId,
      name: { equals: name, mode: "insensitive" },
      ...(ownId ? { id: { not: ownId } } : {}),
    },
    select: { name: true },
  });
  return twin
    ? jsonError("CONFLICT", `Kelas ${twin.name} sudah ada.`, 409)
    : null;
};
