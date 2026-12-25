import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import {
  canTeacherManageSubjectClass,
  getStudentClassId,
  listLinkedClassIdsForParent,
} from "@/lib/authz";
import {
  findClassOverlapSchedule,
  findRoomOverlapSchedule,
  findTeacherOverlapSchedule,
  validateScheduleTimeRange,
} from "@/lib/schedule-time";
import { ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";
import { DayOfWeek } from "@prisma/client";

type Params = { params: Promise<{ id: string }> };

const canTeacherManageSchedule = async (
  teacherId: string,
  schoolId: string,
  schedule: {
    teacherId: string | null;
    subjectId: string;
    classId: string;
  }
) => {
  if (schedule.teacherId === teacherId) return true;
  return canTeacherManageSubjectClass(
    teacherId,
    schedule.subjectId,
    schoolId,
    schedule.classId
  );
};

export async function GET(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [
    ROLES.ADMIN,
    ROLES.TEACHER,
    ROLES.STUDENT,
    ROLES.PARENT,
  ]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonError("VALIDATION_ERROR", "id is required");
  }
  const row = await prisma.classSchedule.findFirst({
    where: { id, class: { schoolId } },
    include: { class: true, subject: true, teacher: true },
  });
  if (!row) return jsonError("NOT_FOUND", "Schedule not found", 404);

  if (auth.role === ROLES.TEACHER) {
    const allowed = await canTeacherManageSchedule(auth.userId, schoolId, row);
    if (!allowed) {
      return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke jadwal ini", 403);
    }
  }

  if (auth.role === ROLES.STUDENT) {
    const ownClassId = await getStudentClassId(auth.userId);
    if (!ownClassId || row.classId !== ownClassId) {
      return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke jadwal ini", 403);
    }
  }

  if (auth.role === ROLES.PARENT) {
    const linkedClassIds = await listLinkedClassIdsForParent(auth.userId);
    if (!linkedClassIds.includes(row.classId)) {
      return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke jadwal ini", 403);
    }
  }

  return jsonOk(row);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonError("VALIDATION_ERROR", "id is required");
  }
  const existing = await prisma.classSchedule.findFirst({
    where: { id, class: { schoolId } },
    select: {
      id: true,
      classId: true,
      subjectId: true,
      teacherId: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      room: true,
    },
  });
  if (!existing) return jsonError("NOT_FOUND", "Schedule not found", 404);
  if (auth.role === ROLES.TEACHER) {
    const canManage = await canTeacherManageSchedule(auth.userId, schoolId, existing);
    if (!canManage) {
      return jsonError("FORBIDDEN", "Anda tidak bisa mengubah jadwal ini", 403);
    }
  }

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const nextClassId =
    typeof body.classId === "string" ? body.classId : existing.classId;
  const nextSubjectId =
    typeof body.subjectId === "string" ? body.subjectId : existing.subjectId;
  const nextDayOfWeek = (
    typeof body.dayOfWeek === "string" ? body.dayOfWeek : existing.dayOfWeek
  ) as DayOfWeek;
  const nextTeacherId =
    auth.role === ROLES.ADMIN
      ? body.teacherId !== undefined
        ? body.teacherId
        : existing.teacherId
      : body.teacherId !== undefined
        ? auth.userId
        : existing.teacherId;
  const nextRoom =
    body.room !== undefined
      ? typeof body.room === "string"
        ? body.room.trim()
        : ""
      : existing.room ?? "";
  const nextStartTime =
    typeof body.startTime === "string" ? body.startTime : existing.startTime;
  const nextEndTime =
    typeof body.endTime === "string" ? body.endTime : existing.endTime;
  const timeRangeError = validateScheduleTimeRange(nextStartTime, nextEndTime);
  if (timeRangeError) {
    return jsonError("VALIDATION_ERROR", timeRangeError);
  }

  const [classRow, subject] = await Promise.all([
    prisma.class.findFirst({
      where: { id: nextClassId, schoolId },
      select: { id: true },
    }),
    prisma.subject.findFirst({
      where: { id: nextSubjectId, schoolId },
      select: { id: true },
    }),
  ]);
  if (!classRow || !subject) {
    return jsonError(
      "FORBIDDEN",
      "Kelas atau mapel tidak valid untuk sekolah ini",
      403
    );
  }

  const referenceError = await rejectForeignReferences(schoolId, {
    teacherIds: auth.role === ROLES.ADMIN ? [body.teacherId] : [],
  });
  if (referenceError) return referenceError;

  const classSchedules = await prisma.classSchedule.findMany({
    where: {
      classId: nextClassId,
      dayOfWeek: nextDayOfWeek,
      class: { schoolId },
    },
    select: {
      id: true,
      classId: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
    },
  });
  const classConflict = findClassOverlapSchedule(
    classSchedules,
    {
      classId: nextClassId,
      dayOfWeek: nextDayOfWeek,
      startTime: nextStartTime,
      endTime: nextEndTime,
    },
    existing.id
  );
  if (classConflict) {
    return jsonError(
      "CONFLICT",
      "Jadwal bentrok dengan jadwal kelas lain pada rentang waktu yang sama",
      409
    );
  }

  if (nextTeacherId) {
    const teacherSchedules = await prisma.classSchedule.findMany({
      where: {
        teacherId: nextTeacherId,
        dayOfWeek: nextDayOfWeek,
        class: { schoolId },
      },
      select: {
        id: true,
        teacherId: true,
        dayOfWeek: true,
        startTime: true,
        endTime: true,
      },
    });
    const teacherConflict = findTeacherOverlapSchedule(
      teacherSchedules,
      {
        teacherId: nextTeacherId,
        dayOfWeek: nextDayOfWeek,
        startTime: nextStartTime,
        endTime: nextEndTime,
      },
      existing.id
    );
    if (teacherConflict) {
      return jsonError(
        "CONFLICT",
        "Jadwal bentrok dengan jadwal guru pada rentang waktu yang sama",
        409
      );
    }
  }

  if (nextRoom) {
    const roomSchedules = await prisma.classSchedule.findMany({
      where: {
        dayOfWeek: nextDayOfWeek,
        room: { not: null },
        class: { schoolId },
      },
      select: {
        id: true,
        room: true,
        dayOfWeek: true,
        startTime: true,
        endTime: true,
      },
    });
    const roomConflict = findRoomOverlapSchedule(
      roomSchedules,
      {
        room: nextRoom,
        dayOfWeek: nextDayOfWeek,
        startTime: nextStartTime,
        endTime: nextEndTime,
      },
      existing.id
    );
    if (roomConflict) {
      return jsonError(
        "CONFLICT",
        "Jadwal bentrok dengan penggunaan ruang pada rentang waktu yang sama",
        409
      );
    }
  }

  if (auth.role === ROLES.TEACHER) {
    const allowed = await canTeacherManageSubjectClass(
      auth.userId,
      nextSubjectId,
      schoolId,
      nextClassId
    );
    if (!allowed) {
      return jsonError(
        "FORBIDDEN",
        "Guru tidak memiliki akses ke kombinasi mapel/kelas ini",
        403
      );
    }
  }

  const row = await prisma.classSchedule.update({
    where: { id },
    data: {
      classId: nextClassId,
      subjectId: nextSubjectId,
      teacherId:
        auth.role === ROLES.ADMIN ? body.teacherId : body.teacherId !== undefined ? auth.userId : undefined,
      dayOfWeek: body.dayOfWeek,
      startTime: body.startTime,
      endTime: body.endTime,
      room:
        body.room !== undefined
          ? typeof body.room === "string"
            ? body.room.trim() || null
            : null
          : undefined,
      color: body.color,
    },
  });
  return jsonOk(row);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonError("VALIDATION_ERROR", "id is required");
  }
  const existing = await prisma.classSchedule.findFirst({
    where: { id, class: { schoolId } },
    select: {
      classId: true,
      subjectId: true,
      teacherId: true,
    },
  });
  if (!existing) return jsonError("NOT_FOUND", "Schedule not found", 404);
  if (auth.role === ROLES.TEACHER) {
    const allowed = await canTeacherManageSchedule(auth.userId, schoolId, existing);
    if (!allowed) {
      return jsonError("FORBIDDEN", "Anda tidak bisa menghapus jadwal ini", 403);
    }
  }

  await prisma.classSchedule.delete({ where: { id } });
  return jsonOk({ id });
}
