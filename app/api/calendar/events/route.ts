import { NextRequest } from "next/server";
import { findEventProblem, parseEventDate } from "@/lib/calendar-event";
import { prisma } from "@/lib/prisma";
import {
  isMockEnabled,
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  rejectBadFilter,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import {
  appendWhereAndCondition,
  resolveAcademicYearScope,
} from "@/lib/academic-year-scope";
import {
  getStudentClassId,
  listLinkedClassIdsForParent,
} from "@/lib/authz";
import { ROLES } from "@/lib/constants";
import { mockEvents } from "@/lib/mockData";
import {
  calendarEventInSchoolWhere,
  rejectForeignReferences,
} from "@/lib/school-scope";
import { EventType, Prisma } from "@prisma/client";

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

  const badFilter = rejectBadFilter(request, { enums: { type: EventType }, dates: ["dateFrom", "dateTo"] });
  if (badFilter) return badFilter;
  const { searchParams } = new URL(request.url);
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");
  const type = searchParams.get("type");
  const classId = searchParams.get("classId");
  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;
  if (!includeAllAcademicYears && !academicYearId) {
    return jsonOk([]);
  }

  if (isMockEnabled()) {
    const data = mockEvents.filter((item) => {
      const typeMatch = type ? item.type === type : true;
      const classMatch = classId
        ? (item.classIds ?? []).includes(classId)
        : true;
      const fromMatch = dateFrom ? item.date >= new Date(dateFrom) : true;
      const toMatch = dateTo ? item.date <= new Date(dateTo) : true;
      return typeMatch && classMatch && fromMatch && toMatch;
    });
    return jsonOk(data);
  }

  const where: Prisma.CalendarEventWhereInput = {
    AND: [calendarEventInSchoolWhere(schoolId)],
  };
  if (type) where.type = type as EventType;
  if (classId) where.classes = { some: { classId } };
  // Acara beberapa hari ikut selama sebagian harinya ada di rentang ini.
  const from = parseEventDate(dateFrom);
  const to = parseEventDate(dateTo);
  if (from === undefined || to === undefined) {
    return jsonError("VALIDATION_ERROR", "Tanggal tidak valid", 400);
  }
  if (to) appendWhereAndCondition(where, { date: { lte: to } });
  if (from) {
    appendWhereAndCondition(where, {
      OR: [{ date: { gte: from } }, { endDate: { gte: from } }],
    });
  }

  if (auth.role === ROLES.STUDENT) {
    const ownClassId = await getStudentClassId(auth.userId);
    if (!ownClassId) {
      return jsonOk([]);
    }
    if (classId && classId !== ownClassId) {
      return jsonError("FORBIDDEN", "Kamu tidak punya akses ke kelas ini", 403);
    }
    if (!classId) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { classes: { some: { classId: ownClassId } } },
            { classes: { none: {} } },
          ],
        },
      ];
    }
  }

  if (auth.role === ROLES.PARENT) {
    const linkedClassIds = await listLinkedClassIdsForParent(auth.userId);
    if (!linkedClassIds.length) {
      return jsonOk([]);
    }
    if (classId && !linkedClassIds.includes(classId)) {
      return jsonError("FORBIDDEN", "Kamu tidak punya akses ke kelas ini", 403);
    }
    if (!classId) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { classes: { some: { classId: { in: linkedClassIds } } } },
            { classes: { none: {} } },
          ],
        },
      ];
    }
  }

  if (academicYearId) {
    appendWhereAndCondition(
      where,
      classId
        ? {
            classes: { some: { classId, class: { academicYearId } } },
          }
        : {
            OR: [
              { classes: { some: { class: { academicYearId } } } },
              { classes: { none: {} } },
            ],
          }
    );
  }

  const rows = await prisma.calendarEvent.findMany({
    where,
    include: { classes: { where: { class: { schoolId } } } },
    orderBy: { date: "asc" },
  });

  const data = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    date: row.date,
    endDate: row.endDate ?? undefined,
    type: row.type,
    classIds: row.classes.map((link) => link.classId),
    isRecurring: row.isRecurring,
    createdBy: row.createdById ?? "",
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
  if (!body?.title || !body?.date) {
    return jsonError("VALIDATION_ERROR", "Judul dan tanggal wajib diisi");
  }
  const problem = findEventProblem(body);
  if (problem) return jsonError("VALIDATION_ERROR", problem, 400);

  const classIds: string[] = body.classIds ?? [];
  const referenceError = await rejectForeignReferences(schoolId, {
    classIds,
  });
  if (referenceError) return referenceError;

  const row = await prisma.calendarEvent.create({
    data: {
      title: body.title,
      description: body.description ?? "",
      date: new Date(body.date),
      endDate: body.endDate ? new Date(body.endDate) : null,
      type: (body.type as EventType | undefined) ?? "ACADEMIC",
      isRecurring: Boolean(body.isRecurring),
      createdById: auth.userId,
    },
  });

  if (classIds.length) {
    await prisma.calendarEventClass.createMany({
      data: classIds.map((cid) => ({ eventId: row.id, classId: cid })),
      skipDuplicates: true,
    });
  }

  return jsonOk(row, { status: 201 });
}
