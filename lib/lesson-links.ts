import type { Prisma } from "@prisma/client";

/**
 * Guru yang dijadwalkan ikut tercatat sebagai pengampu, dan kelasnya tercatat
 * punya pelajaran itu. Tanpa ini ia tidak bisa memberi tugas atau materi.
 */
export const linkLesson = async (
  tx: Prisma.TransactionClient,
  lesson: { subjectId: string; classId: string; teacherId: string | null }
) => {
  const { subjectId, classId, teacherId } = lesson;
  await tx.subjectClass.createMany({
    data: [{ subjectId, classId }],
    skipDuplicates: true,
  });
  if (teacherId) {
    await tx.subjectTeacher.createMany({
      data: [{ subjectId, teacherId }],
      skipDuplicates: true,
    });
  }
};
