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
import { ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, { params }: Params) {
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
  if (!existing) return jsonError("NOT_FOUND", "Package not found", 404);

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const questionIds: string[] = body?.questionIds ?? [];
  if (!Array.isArray(questionIds)) {
    return jsonError("VALIDATION_ERROR", "questionIds array is required");
  }
  const referenceError = await rejectForeignReferences(schoolId, {
    questionIds,
  });
  if (referenceError) return referenceError;

  await prisma.questionPackageItem.deleteMany({ where: { packageId: routeParams.id } });
  if (questionIds.length) {
    await prisma.questionPackageItem.createMany({
      data: questionIds.map((questionId, index) => ({
        packageId: routeParams.id,
        questionId,
        position: index + 1,
      })),
      skipDuplicates: true,
    });
  }

  return jsonOk({ id: routeParams.id, questionIds });
}
