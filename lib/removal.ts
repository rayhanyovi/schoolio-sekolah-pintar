import { Prisma } from "@prisma/client";
import { jsonError } from "@/lib/api";
import { deleteObjects } from "@/lib/object-storage";
import { prisma } from "@/lib/prisma";

type Tx = Prisma.TransactionClient;
type Use = [count: number, label: string];

const listing = new Intl.ListFormat("id", { type: "conjunction" });

/** 409 dengan alasan yang bisa dibaca, atau `null` kalau boleh dihapus. */
const stillUsed = (name: string, uses: Use[], verb = "masih punya") => {
  const found = uses.filter(([count]) => count > 0);
  if (!found.length) return null;
  const what = listing.format(found.map(([count, label]) => `${count} ${label}`));
  return jsonError(
    "CONFLICT",
    `${name} ${verb} ${what}, jadi belum bisa dihapus.`,
    409
  );
};

/** Menghapus dalam satu transaksi; data yang ternyata masih terpakai menjadi 409, bukan 500. */
const remove = async (work: (tx: Tx) => Promise<unknown>) => {
  try {
    await prisma.$transaction(work);
    return null;
  } catch (error) {
    if ((error as { code?: string }).code === "P2003") {
      return jsonError(
        "CONFLICT",
        "Data ini masih dipakai di tempat lain, jadi belum bisa dihapus.",
        409
      );
    }
    throw error;
  }
};

export const removeAssignment = (id: string, schoolId: string) =>
  remove(async (tx) => {
    const files = await tx.assignmentSubmission.findMany({
      where: { assignmentId: id },
      select: { fileKey: true },
    });
    await tx.assignmentClass.deleteMany({ where: { assignmentId: id } });
    await tx.assignmentQuestion.deleteMany({ where: { assignmentId: id } });
    await tx.assignmentSubmission.deleteMany({ where: { assignmentId: id } });
    await tx.assignment.delete({ where: { id } });
    await deleteObjects(files.map((row) => row.fileKey), schoolId, tx);
  });

export const removeClass = async (id: string) => {
  const inClass = { where: { classId: id } };
  const [students, schedules, sessions, assignments, materials, reports] =
    await Promise.all([
      prisma.studentProfile.count(inClass),
      prisma.classSchedule.count(inClass),
      prisma.attendanceSession.count(inClass),
      prisma.assignmentClass.count(inClass),
      prisma.material.count(inClass),
      prisma.reportCardSnapshot.count(inClass),
    ]);
  const used = stillUsed("Kelas ini", [
    [students, "siswa"],
    [schedules, "jadwal"],
    [sessions, "sesi absensi"],
    [assignments, "tugas"],
    [materials, "materi"],
    [reports, "rapor"],
  ]);
  if (used) return used;
  return remove(async (tx) => {
    await tx.subjectClass.deleteMany(inClass);
    await tx.gradeWeight.deleteMany(inClass);
    await tx.calendarEventClass.deleteMany(inClass);
    await tx.studentClassEnrollment.deleteMany(inClass);
    await tx.class.delete({ where: { id } });
  });
};

export const removeSubject = async (id: string) => {
  const inSubject = { where: { subjectId: id } };
  const [schedules, sessions, assignments, materials, threads, questions, packages] =
    await Promise.all([
      prisma.classSchedule.count(inSubject),
      prisma.attendanceSession.count(inSubject),
      prisma.assignment.count(inSubject),
      prisma.material.count(inSubject),
      prisma.forumThread.count(inSubject),
      prisma.question.count(inSubject),
      prisma.questionPackage.count(inSubject),
    ]);
  const used = stillUsed("Mata pelajaran ini", [
    [schedules, "jadwal"],
    [sessions, "sesi absensi"],
    [assignments, "tugas"],
    [materials, "materi"],
    [threads, "diskusi"],
    [questions, "soal"],
    [packages, "paket soal"],
  ]);
  if (used) return used;
  return remove(async (tx) => {
    await tx.subjectClass.deleteMany(inSubject);
    await tx.subjectTeacher.deleteMany(inSubject);
    await tx.gradeWeight.deleteMany(inSubject);
    await tx.subject.delete({ where: { id } });
  });
};

export const removeMajor = async (id: string, code: string, schoolId: string) => {
  const classes = await prisma.class.count({
    where: { schoolId, major: { equals: code, mode: "insensitive" } },
  });
  return (
    stillUsed("Jurusan ini", [[classes, "kelas"]], "masih dipakai") ??
    remove(async (tx) => {
      await tx.majorTeacher.deleteMany({ where: { majorId: id } });
      await tx.major.delete({ where: { id } });
    })
  );
};

export const removeAcademicYear = async (id: string, isActive: boolean) => {
  if (isActive) {
    return jsonError(
      "CONFLICT",
      "Tahun ajaran ini sedang dipakai. Aktifkan tahun ajaran lain dulu.",
      409
    );
  }
  const inYear = { where: { academicYearId: id } };
  const [classes, reports, enrollments] = await Promise.all([
    prisma.class.count(inYear),
    prisma.reportCardSnapshot.count(inYear),
    prisma.studentClassEnrollment.count(inYear),
  ]);
  return (
    stillUsed("Tahun ajaran ini", [
      [classes, "kelas"],
      [reports, "rapor"],
      [enrollments, "riwayat kelas siswa"],
    ]) ?? remove((tx) => tx.academicYear.delete({ where: { id } }))
  );
};

export const removeSchedule = (id: string) =>
  // Sesi absensi yang sudah tercatat tetap ada, hanya lepas dari jadwalnya.
  remove((tx) => tx.classSchedule.delete({ where: { id } }));

export const removeAttendanceSession = (id: string) =>
  remove(async (tx) => {
    await tx.attendanceRecord.deleteMany({ where: { sessionId: id } });
    await tx.teacherAttendance.deleteMany({ where: { sessionId: id } });
    await tx.attendanceSession.delete({ where: { id } });
  });

export const removeCalendarEvent = (id: string) =>
  remove(async (tx) => {
    await tx.calendarEventClass.deleteMany({ where: { eventId: id } });
    await tx.calendarEvent.delete({ where: { id } });
  });

export const removeThread = (id: string) =>
  remove(async (tx) => {
    await tx.forumReply.deleteMany({ where: { threadId: id } });
    await tx.forumThread.delete({ where: { id } });
  });

export const removeQuestion = async (id: string) => {
  const assignments = await prisma.assignmentQuestion.count({
    where: { questionId: id },
  });
  return (
    stillUsed("Soal ini", [[assignments, "tugas"]], "masih dipakai di") ??
    remove(async (tx) => {
      await tx.questionPackageItem.deleteMany({ where: { questionId: id } });
      await tx.question.delete({ where: { id } });
    })
  );
};

/** Soal-soalnya sendiri tetap ada di Bank Soal, begitu juga tugas yang memakainya. */
export const removeQuestionPackage = (id: string) =>
  remove(async (tx) => {
    await tx.questionPackageItem.deleteMany({ where: { packageId: id } });
    await tx.questionPackage.delete({ where: { id } });
  });

/**
 * Akun yang salah dibuat bisa dihapus. Akun yang sudah punya riwayat tidak,
 * supaya nilai dan absensi sekolah tidak ikut hilang.
 */
export const removeUser = async (
  id: string,
  audit: (tx: Tx) => Promise<unknown>
) => {
  const [submissions, records, assignments, materials, sessions, teacherDays, posts, reports] =
    await Promise.all([
      prisma.assignmentSubmission.count({ where: { studentId: id } }),
      prisma.attendanceRecord.count({ where: { studentId: id } }),
      prisma.assignment.count({ where: { teacherId: id } }),
      prisma.material.count({ where: { teacherId: id } }),
      prisma.attendanceSession.count({
        where: {
          OR: [{ teacherId: id }, { takenByTeacherId: id }, { overriddenById: id }],
        },
      }),
      prisma.teacherAttendance.count({ where: { teacherId: id } }),
      Promise.all([
        prisma.forumThread.count({ where: { authorId: id } }),
        prisma.forumReply.count({ where: { authorId: id } }),
      ]).then(([threads, replies]) => threads + replies),
      prisma.reportCardSnapshot.count({ where: { publishedById: id } }),
    ]);
  const used = stillUsed("Akun ini", [
    [submissions, "jawaban tugas"],
    [records, "catatan absensi"],
    [assignments, "tugas"],
    [materials, "materi"],
    [sessions, "sesi absensi"],
    [teacherDays, "catatan kehadiran guru"],
    [posts, "tulisan di forum"],
    [reports, "rapor yang diterbitkan"],
  ]);
  if (used) return used;
  return remove(async (tx) => {
    const own = { where: { userId: id } };
    await tx.studentProfile.deleteMany(own);
    await tx.teacherProfile.deleteMany(own);
    await tx.parentProfile.deleteMany(own);
    await tx.notificationPreference.deleteMany(own);
    await tx.notification.deleteMany({ where: { recipientId: id } });
    await tx.note.deleteMany({ where: { authorId: id } });
    await tx.parentStudent.deleteMany({
      where: { OR: [{ parentId: id }, { studentId: id }] },
    });
    await tx.parentInvite.deleteMany({
      where: { OR: [{ studentId: id }, { createdByUserId: id }] },
    });
    await tx.studentClassEnrollment.deleteMany({ where: { studentId: id } });
    await tx.subjectTeacher.deleteMany({ where: { teacherId: id } });
    await tx.majorTeacher.deleteMany({ where: { teacherId: id } });
    await tx.user.delete({ where: { id } });
    await audit(tx);
  });
};
