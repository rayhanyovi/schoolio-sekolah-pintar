import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { jsonError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const INVALID_CLASS_OR_SUBJECT = "Kelas atau mapel tidak valid untuk sekolah ini";

/** Cara menghitung berapa id yang benar-benar milik sekolah, per jenis data. */
const REFERENCE_CHECKS = {
  subjectIds: {
    message: INVALID_CLASS_OR_SUBJECT,
    count: (ids: string[], schoolId: string) =>
      prisma.subject.count({ where: { id: { in: ids }, schoolId } }),
  },
  classIds: {
    message: INVALID_CLASS_OR_SUBJECT,
    count: (ids: string[], schoolId: string) =>
      prisma.class.count({ where: { id: { in: ids }, schoolId } }),
  },
  teacherIds: {
    message: "Ada guru lintas sekolah",
    count: (ids: string[], schoolId: string) =>
      prisma.user.count({ where: { id: { in: ids }, schoolId } }),
  },
  studentIds: {
    message: "Ada siswa lintas sekolah",
    count: (ids: string[], schoolId: string) =>
      prisma.user.count({ where: { id: { in: ids }, schoolId } }),
  },
  scheduleIds: {
    message: "Jadwal tidak valid untuk sekolah ini",
    count: (ids: string[], schoolId: string) =>
      prisma.classSchedule.count({
        where: { id: { in: ids }, class: { schoolId } },
      }),
  },
  sessionIds: {
    message: "Sesi absensi tidak valid untuk sekolah ini",
    count: (ids: string[], schoolId: string) =>
      prisma.attendanceSession.count({
        where: { id: { in: ids }, class: { schoolId } },
      }),
  },
  questionIds: {
    message: "Ada soal lintas sekolah",
    count: (ids: string[], schoolId: string) =>
      prisma.question.count({ where: { id: { in: ids }, subject: { schoolId } } }),
  },
  questionPackageIds: {
    message: "Paket soal tidak valid untuk sekolah ini",
    count: (ids: string[], schoolId: string) =>
      prisma.questionPackage.count({
        where: { id: { in: ids }, subject: { schoolId } },
      }),
  },
};

type SchoolReferences = Partial<Record<keyof typeof REFERENCE_CHECKS, unknown[]>>;

/**
 * Tolak body request yang menunjuk data sekolah lain. Nilai null/undefined
 * dilewati. Nilai selain string ditolak, karena objek seperti `{ set: "id" }`
 * akan dijalankan Prisma saat update tanpa pernah diperiksa.
 */
export const rejectForeignReferences = async (
  schoolId: string,
  references: SchoolReferences
): Promise<NextResponse | null> => {
  for (const key of Object.keys(references) as Array<keyof SchoolReferences>) {
    const { message, count } = REFERENCE_CHECKS[key];
    const ids = Array.from(
      new Set((references[key] ?? []).filter((id) => id !== null && id !== undefined))
    );
    if (!ids.length) continue;
    const isValid =
      ids.every((id): id is string => typeof id === "string") &&
      (await count(ids, schoolId)) === ids.length;
    if (!isValid) return jsonError("FORBIDDEN", message, 403);
  }
  return null;
};

/**
 * `CalendarEvent` tidak punya `schoolId`, jadi pemiliknya adalah sekolah
 * pembuatnya. Kalau akun pembuat sudah dihapus, dipakai sekolah dari kelasnya.
 * Event tanpa pembuat dan tanpa kelas tidak tampil di sekolah mana pun.
 */
export const calendarEventInSchoolWhere = (
  schoolId: string
): Prisma.CalendarEventWhereInput => ({
  OR: [
    { createdBy: { schoolId } },
    {
      createdById: null,
      classes: { some: { class: { schoolId } }, every: { class: { schoolId } } },
    },
  ],
});

/**
 * Soal dan paket soal hanya punya mapel sebagai penanda sekolah. Mapel boleh
 * dikirim sebagai `subjectId` atau nama (`subject`), asal ada di sekolah ini.
 * Hasil `null` berarti body tidak menyebut mapel sama sekali.
 */
export const resolveSchoolSubjectId = async (
  schoolId: string,
  body: Record<string, unknown>
): Promise<string | null | NextResponse> => {
  if (body.subjectId) {
    const referenceError = await rejectForeignReferences(schoolId, {
      subjectIds: [body.subjectId],
    });
    return referenceError ?? (body.subjectId as string);
  }
  if (typeof body.subject !== "string" || !body.subject.trim()) return null;

  const subject = await prisma.subject.findFirst({
    where: { name: body.subject.trim(), schoolId },
    select: { id: true },
  });
  return (
    subject?.id ??
    jsonError("VALIDATION_ERROR", "Mapel tidak ditemukan di sekolah ini", 400)
  );
};
