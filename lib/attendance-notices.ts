import type { Prisma } from "@prisma/client";
import { format } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { createInAppNotifications } from "@/lib/notification-service";

/** Tanggal sesi disimpan sebagai tengah malam UTC; yang dibaca tanggalnya saja. */
const dayName = (date: Date) =>
  format(new Date(`${date.toISOString().slice(0, 10)}T00:00:00`), "EEEE, d MMMM", {
    locale: indonesian,
  });

/** Memberi tahu siswa yang alpa dan orang tuanya, dengan nama dan pelajarannya. */
export const notifyAbsence = async (
  tx: Prisma.TransactionClient,
  sessionId: string,
  studentIds: string[],
  triggeredById: string,
) => {
  if (!studentIds.length) return;
  const [session, students, links] = await Promise.all([
    tx.attendanceSession.findUnique({
      where: { id: sessionId },
      select: { date: true, classId: true, subject: { select: { id: true, name: true } } },
    }),
    tx.user.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, name: true },
    }),
    tx.parentStudent.findMany({
      where: { studentId: { in: studentIds } },
      select: { parentId: true, studentId: true },
    }),
  ]);
  if (!session) return;
  for (const student of students) {
    await createInAppNotifications(tx, {
      recipientIds: [
        student.id,
        ...links
          .filter((link) => link.studentId === student.id)
          .map((link) => link.parentId),
      ],
      type: "ATTENDANCE_ALERT",
      title: "Tercatat alpa",
      message: `${student.name}, ${session.subject.name}, ${dayName(session.date)}.`,
      data: {
        sessionId,
        classId: session.classId,
        subjectId: session.subject.id,
        date: session.date.toISOString(),
        studentIds: [student.id],
      },
      triggeredById,
    });
  }
};

/** Memberi tahu guru yang ditunjuk menggantikan. */
export const notifySubstitute = async (
  tx: Prisma.TransactionClient,
  sessionId: string,
  teacherId: string,
  triggeredById: string,
) => {
  const session = await tx.attendanceSession.findUnique({
    where: { id: sessionId },
    select: {
      date: true,
      startTime: true,
      endTime: true,
      class: { select: { name: true } },
      subject: { select: { name: true } },
      teacher: { select: { name: true } },
    },
  });
  if (!session) return;
  const time =
    session.startTime && session.endTime
      ? `, ${session.startTime} sampai ${session.endTime}`
      : "";
  await createInAppNotifications(tx, {
    recipientIds: [teacherId],
    type: "SYSTEM",
    title: `Kamu menggantikan ${session.teacher?.name ?? "guru lain"}`,
    message: `${session.subject.name} di ${session.class.name}, ${dayName(session.date)}${time}.`,
    data: { sessionId },
    triggeredById,
  });
};
