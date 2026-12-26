import { prisma } from "@/lib/prisma";

const EMPTY = { studentCount: 0, maleCount: 0, femaleCount: 0 };

/**
 * Jumlah siswa aktif tiap kelas, dihitung dari datanya. Angka yang tersimpan di
 * tabel kelas tidak ikut berubah saat siswa ditambah, dipindah, atau dihapus.
 */
export const countStudents = async (classIds: string[]) => {
  const rows = classIds.length
    ? await prisma.studentProfile.groupBy({
        by: ["classId", "gender"],
        where: { classId: { in: classIds }, status: "ACTIVE" },
        _count: { _all: true },
      })
    : [];
  const counts = new Map<string, typeof EMPTY>();
  for (const row of rows) {
    if (!row.classId) continue;
    const count = counts.get(row.classId) ?? { ...EMPTY };
    count.studentCount += row._count._all;
    if (row.gender === "MALE") count.maleCount += row._count._all;
    if (row.gender === "FEMALE") count.femaleCount += row._count._all;
    counts.set(row.classId, count);
  }
  return (classId: string) => counts.get(classId) ?? { ...EMPTY };
};
