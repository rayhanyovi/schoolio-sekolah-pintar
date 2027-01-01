import { canTeacherWriteAttendance } from "@/lib/attendance-policy";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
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
import { buildAttendanceSessionKey } from "@/lib/attendance-session-key";
import { ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";
import { Prisma } from "@prisma/client";
import { z } from "zod";

const createAttendanceSessionSchema = z.object({
  classId: z.string().trim().min(1, "classId wajib diisi"),
  subjectId: z.string().trim().min(1, "subjectId wajib diisi"),
  date: z.string().trim().min(1, "date wajib diisi"),
  teacherId: z.string().trim().optional().nullable(),
  takenByTeacherId: z.string().trim().optional().nullable(),
  scheduleId: z.string().trim().optional().nullable(),
  startTime: z.string().trim().optional().nullable(),
  endTime: z.string().trim().optional().nullable(),
});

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

  const badFilter = rejectBadFilter(request, { dates: ["date"] });
  if (badFilter) return badFilter;
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId");
  const subjectId = searchParams.get("subjectId");
  const teacherId = searchParams.get("teacherId");
  const date = searchParams.get("date");
  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;
  if (!includeAllAcademicYears && !academicYearId) {
    return jsonOk([]);
  }

  const classWhere: Prisma.ClassWhereInput = { schoolId };
  if (academicYearId) classWhere.academicYearId = academicYearId;

  const where: Prisma.AttendanceSessionWhereInput = { class: classWhere };
  if (classId) where.classId = classId;
  if (subjectId) where.subjectId = subjectId;
  if (teacherId) where.teacherId = teacherId;
  if (date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    where.date = { gte: start, lt: end };
  }

  if (auth.role === ROLES.TEACHER) {
    const teacherFilter: Prisma.AttendanceSessionWhereInput = {
      OR: [{ teacherId: auth.userId }, { takenByTeacherId: auth.userId }],
    };
    where.AND = [teacherFilter];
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

  const rows = await prisma.attendanceSession.findMany({
    where,
    include: {
      class: true,
      subject: true,
      teacher: true,
      takenBy: true,
      overriddenBy: true,
    },
    orderBy: { date: "desc" },
  });

  const data = rows.map((row) => ({
    id: row.id,
    classId: row.classId,
    className: row.class.name,
    subjectId: row.subjectId,
    subjectName: row.subject.name,
    teacherId: row.teacherId ?? undefined,
    teacherName: row.teacher?.name ?? "",
    takenByTeacherId: row.takenByTeacherId ?? undefined,
    takenByTeacherName: row.takenBy?.name ?? "",
    status: row.status,
    overrideReason: row.overrideReason ?? "",
    overriddenById: row.overriddenById ?? undefined,
    overriddenByName: row.overriddenBy?.name ?? "",
    overriddenAt: row.overriddenAt ?? undefined,
    lockedAt: row.lockedAt ?? undefined,
    finalizedAt: row.finalizedAt ?? undefined,
    scheduleId: row.scheduleId ?? undefined,
    date: row.date,
    startTime: row.startTime ?? "",
    endTime: row.endTime ?? "",
    isClosed: !canTeacherWriteAttendance(row.status, row.date),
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

  const parsedBody = await parseJsonBody(request, createAttendanceSessionSchema);
  if (parsedBody instanceof Response) return parsedBody;
  const body = parsedBody;
  const sessionDate = new Date(body.date);
  if (Number.isNaN(sessionDate.getTime())) {
    return jsonError("VALIDATION_ERROR", "Tanggal tidak valid");
  }

  const [classRow, subject] = await Promise.all([
    prisma.class.findFirst({
      where: { id: body.classId, schoolId },
      select: { id: true },
    }),
    prisma.subject.findFirst({
      where: { id: body.subjectId, schoolId },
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

  if (auth.role === ROLES.TEACHER) {
    // Pelajaran di jadwalnya sendiri selalu boleh, walau belum tercatat sebagai pengampu.
    const ownLesson = body.scheduleId
      ? await prisma.classSchedule.findFirst({
          where: {
            id: body.scheduleId,
            teacherId: auth.userId,
            classId: body.classId,
            subjectId: body.subjectId,
          },
          select: { id: true },
        })
      : null;
    const allowed =
      Boolean(ownLesson) ||
      (await canTeacherManageSubjectClass(
        auth.userId,
        body.subjectId,
        schoolId,
        body.classId
      ));
    if (!allowed) {
      return jsonError(
        "FORBIDDEN",
        "Guru tidak memiliki akses ke kombinasi mapel/kelas ini",
        403
      );
    }
  }

  const teacherId = auth.role === ROLES.ADMIN ? body.teacherId ?? null : auth.userId;
  const takenByTeacherId =
    auth.role === ROLES.ADMIN
      ? body.takenByTeacherId ?? null
      : auth.userId;
  const referenceError = await rejectForeignReferences(schoolId, {
    teacherIds: [teacherId, takenByTeacherId],
    scheduleIds: [body.scheduleId],
  });
  if (referenceError) return referenceError;

  const sessionKey = buildAttendanceSessionKey({
    classId: body.classId,
    subjectId: body.subjectId,
    date: sessionDate,
    scheduleId: body.scheduleId ?? null,
    startTime: body.startTime ?? null,
    endTime: body.endTime ?? null,
  });

  const row = await prisma.attendanceSession.upsert({
    where: { sessionKey },
    create: {
      sessionKey,
      classId: body.classId,
      subjectId: body.subjectId,
      teacherId,
      takenByTeacherId,
      scheduleId: body.scheduleId ?? null,
      date: sessionDate,
      startTime: body.startTime ?? null,
      endTime: body.endTime ?? null,
    },
    update: {
      classId: body.classId,
      subjectId: body.subjectId,
      // Guru yang membuka pelajarannya lagi tidak menggeser guru pengganti.
      ...(auth.role === ROLES.ADMIN ? { teacherId, takenByTeacherId } : {}),
      scheduleId: body.scheduleId ?? null,
      date: sessionDate,
      startTime: body.startTime ?? null,
      endTime: body.endTime ?? null,
    },
  });

  return jsonOk(row);
}
