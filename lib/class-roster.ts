import { prisma } from "@/lib/prisma";

/**
 * Siswa sebuah kelas, juga kelas semester lalu yang siswanya sudah pindah ke
 * kelas baru. Yang pindah di tengah semester ikut kelas terakhirnya.
 */
export const listRosterIds = async (classRow: {
  id: string;
  schoolId: string;
  academicYearId: string | null;
}) => {
  const [now, stays] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { classId: classRow.id },
      select: { userId: true },
    }),
    prisma.studentClassEnrollment.findMany({
      where: {
        class: {
          schoolId: classRow.schoolId,
          academicYearId: classRow.academicYearId,
        },
      },
      select: { studentId: true, classId: true },
      orderBy: { startedAt: "asc" },
    }),
  ]);
  const last = new Map(stays.map((stay) => [stay.studentId, stay.classId]));
  for (const { userId } of now) last.set(userId, classRow.id);
  return [...last]
    .filter(([, classId]) => classId === classRow.id)
    .map(([studentId]) => studentId);
};
