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
import { mockPackages } from "@/lib/questionTypes";
import { rejectForeignReferences, resolveSchoolSubjectId } from "@/lib/school-scope";
import { removeQuestionPackage } from "@/lib/removal";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  if (isMockEnabled()) {
    const item = mockPackages.find((row) => row.id === routeParams.id);
    if (!item) return jsonError("NOT_FOUND", "Paket soal tidak ditemukan", 404);
    return jsonOk(item);
  }

  const row = await prisma.questionPackage.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    include: {
      items: { where: { question: { subject: { schoolId } } } },
      subject: true,
    },
  });
  if (!row) return jsonError("NOT_FOUND", "Paket soal tidak ditemukan", 404);

  const data = {
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    subject: row.subject?.name ?? row.subjectText ?? "",
    questionIds: row.items
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((item) => item.questionId),
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt ?? undefined,
    usageCount: row.usageCount,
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

  const existing = await prisma.questionPackage.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { id: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Paket soal tidak ditemukan", 404);

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const subjectId = await resolveSchoolSubjectId(schoolId, body);
  if (subjectId instanceof Response) return subjectId;
  const referenceError = await rejectForeignReferences(schoolId, {
    questionIds: Array.isArray(body.questionIds) ? body.questionIds : [],
  });
  if (referenceError) return referenceError;

  const row = await prisma.questionPackage.update({
    where: { id: routeParams.id },
    data: {
      name: body.name,
      description: body.description,
      // Tanpa mapel baru, mapel lama dipertahankan: itu penanda sekolahnya.
      ...(subjectId ? { subjectId, subjectText: null } : {}),
      lastUsedAt: body.lastUsedAt ? new Date(body.lastUsedAt) : undefined,
      usageCount: body.usageCount,
    },
  });

  if (Array.isArray(body.questionIds)) {
    await prisma.questionPackageItem.deleteMany({ where: { packageId: row.id } });
    if (body.questionIds.length) {
      await prisma.questionPackageItem.createMany({
        data: body.questionIds.map((questionId: string, index: number) => ({
          packageId: row.id,
          questionId,
          position: index + 1,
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

  const existing = await prisma.questionPackage.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { id: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Paket soal tidak ditemukan", 404);

  const refused = await removeQuestionPackage(routeParams.id);
  if (refused) return refused;
  return jsonOk({ id: routeParams.id });
}
