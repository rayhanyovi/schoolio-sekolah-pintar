import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";
import {
  calendarEventInSchoolWhere,
  rejectForeignReferences,
} from "@/lib/school-scope";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const event = await prisma.calendarEvent.findFirst({
    where: { id: routeParams.id, ...calendarEventInSchoolWhere(schoolId) },
    select: { createdById: true },
  });
  if (!event) return jsonError("NOT_FOUND", "Event not found", 404);
  if (auth.role === ROLES.TEACHER && event.createdById !== auth.userId) {
    return jsonError("FORBIDDEN", "Anda tidak bisa mengubah event ini", 403);
  }

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const classIds: string[] = body?.classIds ?? [];
  if (!Array.isArray(classIds)) {
    return jsonError("VALIDATION_ERROR", "classIds array is required");
  }
  const referenceError = await rejectForeignReferences(schoolId, {
    classIds,
  });
  if (referenceError) return referenceError;

  await prisma.calendarEventClass.deleteMany({ where: { eventId: routeParams.id } });
  if (classIds.length) {
    await prisma.calendarEventClass.createMany({
      data: classIds.map((classId) => ({
        eventId: routeParams.id,
        classId,
      })),
      skipDuplicates: true,
    });
  }

  return jsonOk({ id: routeParams.id, classIds });
}
