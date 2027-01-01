import { DayOfWeek } from "@prisma/client";
import { jsonError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import {
  findClassOverlapSchedule,
  findRoomOverlapSchedule,
  findTeacherOverlapSchedule,
} from "@/lib/schedule-time";

type Lesson = {
  classId: string;
  teacherId: string | null;
  room: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
};

/**
 * 409 dengan alasan kalau kelas, guru, atau ruangnya sudah terpakai di jam itu.
 * Hanya kelas di tahun ajaran yang sama yang dihitung: jadwal semester lalu
 * tetap tersimpan, tapi tidak lagi berjalan.
 */
export const rejectScheduleClash = async (
  schoolId: string,
  academicYearId: string | null,
  lesson: Lesson,
  ownId?: string
) => {
  const others = await prisma.classSchedule.findMany({
    where: {
      dayOfWeek: lesson.dayOfWeek,
      class: { schoolId, academicYearId },
    },
    select: {
      id: true,
      classId: true,
      teacherId: true,
      room: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      class: { select: { name: true } },
      subject: { select: { name: true } },
      teacher: { select: { name: true } },
    },
  });
  const describe = (id: string) => {
    const other = others.find((item) => item.id === id);
    return {
      className: other?.class?.name ?? "kelas lain",
      subject: other?.subject?.name ?? "pelajaran lain",
      teacher: other?.teacher?.name ?? "Guru ini",
      time: `${other?.startTime} sampai ${other?.endTime}`,
    };
  };

  const inClass = findClassOverlapSchedule(others, lesson, ownId);
  if (inClass) {
    const { className, subject, time } = describe(inClass.id);
    return jsonError(
      "CONFLICT",
      `${className} sudah ada pelajaran ${subject}, ${time}.`,
      409
    );
  }
  const taught =
    lesson.teacherId &&
    findTeacherOverlapSchedule(
      others,
      { ...lesson, teacherId: lesson.teacherId },
      ownId
    );
  if (taught) {
    const { className, teacher, time } = describe(taught.id);
    return jsonError(
      "CONFLICT",
      `${teacher} sudah mengajar di ${className}, ${time}.`,
      409
    );
  }
  const occupied = lesson.room && findRoomOverlapSchedule(others, lesson, ownId);
  if (occupied) {
    const { className, time } = describe(occupied.id);
    return jsonError(
      "CONFLICT",
      `${lesson.room} sudah dipakai ${className}, ${time}.`,
      409
    );
  }
  return null;
};
