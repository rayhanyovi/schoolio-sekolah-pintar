import { NextRequest } from "next/server";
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
import { ROLES } from "@/lib/constants";
import { mockAcademicYears } from "@/lib/mockData";
import { rejectAcademicYear } from "@/lib/academic-year";
import { removeAcademicYear } from "@/lib/removal";

type Params = { params: Promise<{ id: string }> };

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

  if (isMockEnabled()) {
    const item = mockAcademicYears.find((row) => row.id === id);
    if (!item) return jsonError("NOT_FOUND", "Tahun ajaran tidak ditemukan", 404);
    return jsonOk(item);
  }

  const row = await prisma.academicYear.findFirst({
    where: { id, schoolId },
  });
  if (!row) return jsonError("NOT_FOUND", "Tahun ajaran tidak ditemukan", 404);
  return jsonOk(row);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const existing = await prisma.academicYear.findFirst({
    where: { id, schoolId },
  });
  if (!existing) return jsonError("NOT_FOUND", "Tahun ajaran tidak ditemukan", 404);
  const next = {
    year: typeof body.year === "string" ? body.year.trim() : existing.year,
    semester: body.semester ?? existing.semester,
    startDate: body.startDate ? new Date(body.startDate) : existing.startDate,
    endDate: body.endDate ? new Date(body.endDate) : existing.endDate,
  };
  const refused = await rejectAcademicYear(schoolId, next, id);
  if (refused) return refused;
  const row = await prisma.$transaction(async (tx) => {
    if (body.isActive === true) {
      await tx.academicYear.updateMany({
        where: { schoolId, isActive: true },
        data: { isActive: false },
      });
    }
    return tx.academicYear.update({
      where: { id },
      data: {
        ...next,
        isActive: typeof body.isActive === "boolean" ? body.isActive : undefined,
      },
    });
  });
  return jsonOk(row);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;

  const existing = await prisma.academicYear.findFirst({
    where: { id, schoolId },
    select: { isActive: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Tahun ajaran tidak ditemukan", 404);
  const refused = await removeAcademicYear(id, existing.isActive);
  if (refused) return refused;
  return jsonOk({ id });
}
