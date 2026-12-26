import { NextRequest } from "next/server";
import { findEventProblem } from "@/lib/calendar-event";
import { prisma } from "@/lib/prisma";
import {
  isMockEnabled,
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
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
import { removeCalendarEvent } from "@/lib/removal";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const routeParams = await params;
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

  if (isMockEnabled()) {
    const item = mockEvents.find((row) => row.id === routeParams.id);
    if (!item) return jsonError("NOT_FOUND", "Acara tidak ditemukan", 404);
    return jsonOk(item);
  }

  const row = await prisma.calendarEvent.findFirst({
    where: { id: routeParams.id, ...calendarEventInSchoolWhere(schoolId) },
    include: { classes: { where: { class: { schoolId } } } },
  });
  if (!row) return jsonError("NOT_FOUND", "Acara tidak ditemukan", 404);

  if (auth.role === ROLES.STUDENT) {
    const ownClassId = await getStudentClassId(auth.userId);
    if (!ownClassId) {
      return jsonError("FORBIDDEN", "Kamu tidak memiliki akses ke acara ini", 403);
    }
    const classIds = row.classes.map((link) => link.classId);
    if (classIds.length > 0 && !classIds.includes(ownClassId)) {
      return jsonError("FORBIDDEN", "Kamu tidak memiliki akses ke acara ini", 403);
    }
  }

  if (auth.role === ROLES.PARENT) {
    const linkedClassIds = await listLinkedClassIdsForParent(auth.userId);
    const classIds = row.classes.map((link) => link.classId);
    if (
      classIds.length > 0 &&
      !classIds.some((classId) => linkedClassIds.includes(classId))
    ) {
      return jsonError("FORBIDDEN", "Kamu tidak memiliki akses ke acara ini", 403);
    }
  }

  const data = {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    date: row.date,
    endDate: row.endDate ?? undefined,
    type: row.type,
    classIds: row.classes.map((link) => link.classId),
    isRecurring: row.isRecurring,
    createdBy: row.createdById ?? "",
  };

  return jsonOk(data);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const existing = await prisma.calendarEvent.findFirst({
    where: { id: routeParams.id, ...calendarEventInSchoolWhere(schoolId) },
    select: { createdById: true, date: true, endDate: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Acara tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER && existing.createdById !== auth.userId) {
    return jsonError("FORBIDDEN", "Kamu tidak bisa mengubah acara ini", 403);
  }

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const problem = findEventProblem({
    ...body,
    date: body.date ?? existing.date,
    endDate: body.endDate === undefined ? existing.endDate : body.endDate,
  });
  if (problem) return jsonError("VALIDATION_ERROR", problem, 400);
  const referenceError = await rejectForeignReferences(schoolId, {
    classIds: Array.isArray(body.classIds) ? body.classIds : [],
  });
  if (referenceError) return referenceError;
  const row = await prisma.calendarEvent.update({
    where: { id: routeParams.id },
    data: {
      title: body.title,
      description: body.description,
      date: body.date ? new Date(body.date) : undefined,
      // null menghapus tanggal selesainya; yang tidak dikirim tidak diubah.
      endDate:
        body.endDate === undefined
          ? undefined
          : body.endDate
            ? new Date(body.endDate)
            : null,
      type: body.type,
      isRecurring: body.isRecurring,
    },
  });

  if (Array.isArray(body.classIds)) {
    await prisma.calendarEventClass.deleteMany({ where: { eventId: row.id } });
    if (body.classIds.length) {
      await prisma.calendarEventClass.createMany({
        data: body.classIds.map((cid: string) => ({
          eventId: row.id,
          classId: cid,
        })),
        skipDuplicates: true,
      });
    }
  }

  return jsonOk(row);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const existing = await prisma.calendarEvent.findFirst({
    where: { id: routeParams.id, ...calendarEventInSchoolWhere(schoolId) },
    select: { createdById: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Acara tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER && existing.createdById !== auth.userId) {
    return jsonError("FORBIDDEN", "Kamu tidak bisa menghapus acara ini", 403);
  }

  const refused = await removeCalendarEvent(routeParams.id);
  if (refused) return refused;
  return jsonOk({ id: routeParams.id });
}
