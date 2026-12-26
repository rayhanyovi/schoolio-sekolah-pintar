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
  canReadMaterial,
  canTeacherManageSubjectClass,
} from "@/lib/authz";
import { ROLES } from "@/lib/constants";
import { deleteObjects } from "@/lib/object-storage";
import { rejectForeignReferences } from "@/lib/school-scope";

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

  const row = await prisma.material.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    include: { subject: true, class: true, teacher: true, attachments: true },
  });
  if (!row) return jsonError("NOT_FOUND", "Materi tidak ditemukan", 404);

  if (!(await canReadMaterial(auth, row))) {
    return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke materi ini", 403);
  }

  return jsonOk(row);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const existing = await prisma.material.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: {
      id: true,
      teacherId: true,
      subjectId: true,
      classId: true,
    },
  });
  if (!existing) return jsonError("NOT_FOUND", "Materi tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER && existing.teacherId !== auth.userId) {
    return jsonError("FORBIDDEN", "Anda tidak bisa mengubah materi ini", 403);
  }

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  if (body.title !== undefined && !String(body.title ?? "").trim()) {
    return jsonError("VALIDATION_ERROR", "Judul materi wajib diisi", 400);
  }
  if (auth.role === ROLES.TEACHER) {
    const nextSubjectId =
      typeof body.subjectId === "string" ? body.subjectId : existing.subjectId;
    const nextClassId =
      body.classId !== undefined ? body.classId : existing.classId;
    const allowed = await canTeacherManageSubjectClass(
      auth.userId,
      nextSubjectId,
      schoolId,
      nextClassId ?? null
    );
    if (!allowed) {
      return jsonError(
        "FORBIDDEN",
        "Guru tidak memiliki akses ke kombinasi mapel/kelas ini",
        403
      );
    }
  }

  const teacherId =
    auth.role === ROLES.ADMIN
      ? body.teacherId !== undefined
        ? body.teacherId
        : existing.teacherId
      : auth.userId;
  if (!teacherId) {
    return jsonError("VALIDATION_ERROR", "Guru wajib dipilih", 400);
  }

  const referenceError = await rejectForeignReferences(schoolId, {
    subjectIds: [body.subjectId],
    classIds: [body.classId],
    teacherIds: [teacherId],
  });
  if (referenceError) return referenceError;

  const row = await prisma.material.update({
    where: { id: routeParams.id },
    data: {
      title: body.title,
      description: body.description,
      subjectId: body.subjectId,
      classId: body.classId,
      teacherId,
    },
  });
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

  const existing = await prisma.material.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { teacherId: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Materi tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER && existing.teacherId !== auth.userId) {
    return jsonError("FORBIDDEN", "Anda tidak bisa menghapus materi ini", 403);
  }

  const intents = await prisma.uploadIntent.findMany({
    where: { materialId: routeParams.id },
    select: { id: true, storageKey: true },
  });
  await prisma.$transaction(async (tx) => {
    await tx.uploadScanJob.deleteMany({
      where: { intentId: { in: intents.map((intent) => intent.id) } },
    });
    await tx.materialAttachment.deleteMany({ where: { materialId: routeParams.id } });
    await tx.uploadIntent.deleteMany({ where: { materialId: routeParams.id } });
    await tx.material.delete({ where: { id: routeParams.id } });
    await deleteObjects(intents.map((intent) => intent.storageKey), schoolId, tx);
  });
  return jsonOk({ id: routeParams.id });
}
