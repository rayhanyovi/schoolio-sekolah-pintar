import { NextRequest } from "next/server";
import { linkLesson } from "@/lib/lesson-links";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  rejectBadFilter,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { resolveAcademicYearScope } from "@/lib/academic-year-scope";
import {
  canTeacherManageSubjectClass,
  getStudentClassId,
  listLinkedClassIdsForParent,
} from "@/lib/authz";
import { rejectScheduleClash } from "@/lib/schedule-clash";
import { validateScheduleTimeRange } from "@/lib/schedule-time";
import { DAYS_OF_WEEK, ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";
import { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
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

  const badFilter = rejectBadFilter(request, { enums: { dayOfWeek: DAYS_OF_WEEK } });
  if (badFilter) return badFilter;
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId");
  const teacherId = searchParams.get("teacherId");
  const dayOfWeek = searchParams.get("dayOfWeek");
  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;
  if (!includeAllAcademicYears && !academicYearId) {
    return jsonOk([]);
  }

  const classWhere: Record<string, unknown> = { schoolId };
  if (academicYearId) classWhere.academicYearId = academicYearId;

  const where: Record<string, unknown> = {
    class: classWhere,
  };
  if (classId) where.classId = classId;
  if (teacherId) where.teacherId = teacherId;
  if (dayOfWeek) where.dayOfWeek = dayOfWeek;

  if (auth.role === ROLES.TEACHER) {
    where.teacherId = auth.userId;
  }

  if (auth.role === ROLES.STUDENT) {
    const ownClassId = await getStudentClassId(auth.userId);
    if (!ownClassId) {
      return jsonOk([]);
    }
    if (classId && classId !== ownClassId) {
      return jsonError("FORBIDDEN", "Kamu tidak punya akses ke kelas ini", 403);
    }
    where.classId = ownClassId;
  }

  if (auth.role === ROLES.PARENT) {
    const linkedClassIds = await listLinkedClassIdsForParent(auth.userId);
    if (!linkedClassIds.length) {
      return jsonOk([]);
    }
    if (classId && !linkedClassIds.includes(classId)) {
      return jsonError("FORBIDDEN", "Kamu tidak punya akses ke kelas ini", 403);
    }
    where.classId = classId ? classId : { in: linkedClassIds };
  }

  const rows = await prisma.classSchedule.findMany({
    where: where as Prisma.ClassScheduleWhereInput,
    include: { class: true, subject: true, teacher: true },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });

  const data = rows.map((row) => ({
    id: row.id,
    classId: row.classId,
    className: row.class?.name ?? "",
    subjectId: row.subjectId,
    subjectName: row.subject?.name ?? "",
    subjectCode: row.subject?.code ?? "",
    teacherId: row.teacherId ?? undefined,
    teacherName: row.teacher?.name ?? "",
    dayOfWeek: row.dayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
    room: row.room ?? "",
    color: row.color ?? row.subject?.color ?? "",
  }));

  return jsonOk(data);
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  if (!body?.classId || !body?.subjectId || !body?.dayOfWeek || !body?.startTime || !body?.endTime) {
    return jsonError(
      "VALIDATION_ERROR",
      "Kelas, mata pelajaran, hari, dan jam wajib diisi"
    );
  }

  if (!(body.dayOfWeek in DAYS_OF_WEEK)) {
    return jsonError("VALIDATION_ERROR", "Hari pelajaran tidak valid", 400);
  }
  const timeRangeError = validateScheduleTimeRange(body.startTime, body.endTime);
  if (timeRangeError) {
    return jsonError("VALIDATION_ERROR", timeRangeError);
  }
  const resolvedTeacherId =
    auth.role === ROLES.ADMIN ? body.teacherId ?? null : auth.userId;
  const resolvedRoom =
    typeof body.room === "string" ? body.room.trim() : "";

  const [classRow, subject] = await Promise.all([
    prisma.class.findFirst({
      where: { id: body.classId, schoolId },
      select: { id: true, academicYearId: true },
    }),
    prisma.subject.findFirst({
      where: { id: body.subjectId, schoolId },
      select: { id: true, color: true },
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
    teacherIds: [resolvedTeacherId],
  });
  if (referenceError) return referenceError;

  const clash = await rejectScheduleClash(schoolId, classRow.academicYearId, {
    classId: body.classId,
    teacherId: resolvedTeacherId,
    room: resolvedRoom,
    dayOfWeek: body.dayOfWeek,
    startTime: body.startTime,
    endTime: body.endTime,
  });
  if (clash) return clash;

  if (auth.role === ROLES.TEACHER) {
    const allowed = await canTeacherManageSubjectClass(
      auth.userId,
      body.subjectId,
      schoolId,
      body.classId
    );
    if (!allowed) {
      return jsonError(
        "FORBIDDEN",
        "Guru tidak memiliki akses ke kombinasi mapel/kelas ini",
        403
      );
    }
  }

  const lesson = {
    data: {
      classId: body.classId,
      subjectId: body.subjectId,
      teacherId: resolvedTeacherId,
      dayOfWeek: body.dayOfWeek,
      startTime: body.startTime,
      endTime: body.endTime,
      room: resolvedRoom || null,
      color: subject?.color ?? "bg-primary",
    },
  };
  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.classSchedule.create(lesson);
    if (auth.role === ROLES.ADMIN) await linkLesson(tx, created);
    return created;
  });

  return jsonOk(row, { status: 201 });
}
