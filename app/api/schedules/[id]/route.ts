import { NextRequest } from "next/server";
import { linkLesson } from "@/lib/lesson-links";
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
import { rejectScheduleClash } from "@/lib/schedule-clash";
import { validateScheduleTimeRange } from "@/lib/schedule-time";
import { DAYS_OF_WEEK, ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";
import { DayOfWeek } from "@prisma/client";
import { removeSchedule } from "@/lib/removal";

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
  if (!row) return jsonError("NOT_FOUND", "Jadwal tidak ditemukan", 404);

  if (auth.role === ROLES.TEACHER) {
    const allowed = await canTeacherManageSchedule(auth.userId, schoolId, row);
    if (!allowed) {
      return jsonError("FORBIDDEN", "Kamu tidak memiliki akses ke jadwal ini", 403);
    }
  }

  if (auth.role === ROLES.STUDENT) {
    const ownClassId = await getStudentClassId(auth.userId);
    if (!ownClassId || row.classId !== ownClassId) {
      return jsonError("FORBIDDEN", "Kamu tidak memiliki akses ke jadwal ini", 403);
    }
  }

  if (auth.role === ROLES.PARENT) {
    const linkedClassIds = await listLinkedClassIdsForParent(auth.userId);
    if (!linkedClassIds.includes(row.classId)) {
      return jsonError("FORBIDDEN", "Kamu tidak memiliki akses ke jadwal ini", 403);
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
  if (!existing) return jsonError("NOT_FOUND", "Jadwal tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER) {
    const canManage = await canTeacherManageSchedule(auth.userId, schoolId, existing);
    if (!canManage) {
      return jsonError("FORBIDDEN", "Kamu tidak bisa mengubah jadwal ini", 403);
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
  if (!(nextDayOfWeek in DAYS_OF_WEEK)) {
    return jsonError("VALIDATION_ERROR", "Hari pelajaran tidak valid", 400);
  }
  const timeRangeError = validateScheduleTimeRange(nextStartTime, nextEndTime);
  if (timeRangeError) {
    return jsonError("VALIDATION_ERROR", timeRangeError);
  }

  const [classRow, subject] = await Promise.all([
    prisma.class.findFirst({
      where: { id: nextClassId, schoolId },
      select: { id: true, academicYearId: true },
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

  const clash = await rejectScheduleClash(
    schoolId,
    classRow.academicYearId,
    {
      classId: nextClassId,
      teacherId: nextTeacherId,
      room: nextRoom,
      dayOfWeek: nextDayOfWeek,
      startTime: nextStartTime,
      endTime: nextEndTime,
    },
    existing.id
  );
  if (clash) return clash;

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

  const change = {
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
  };
  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.classSchedule.update(change);
    if (auth.role === ROLES.ADMIN) await linkLesson(tx, updated);
    return updated;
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
  if (!existing) return jsonError("NOT_FOUND", "Jadwal tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER) {
    const allowed = await canTeacherManageSchedule(auth.userId, schoolId, existing);
    if (!allowed) {
      return jsonError("FORBIDDEN", "Kamu tidak bisa menghapus jadwal ini", 403);
    }
  }

  const refused = await removeSchedule(id);
  if (refused) return refused;
  return jsonOk({ id });
}
