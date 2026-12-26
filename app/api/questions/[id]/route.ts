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
import { mockQuestions } from "@/lib/questionTypes";
import { resolveSchoolSubjectId } from "@/lib/school-scope";
import { removeQuestion } from "@/lib/removal";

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
    const item = mockQuestions.find((row) => row.id === routeParams.id);
    if (!item) return jsonError("NOT_FOUND", "Soal tidak ditemukan", 404);
    return jsonOk(item);
  }

  const row = await prisma.question.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    include: { subject: true },
  });
  if (!row) return jsonError("NOT_FOUND", "Soal tidak ditemukan", 404);

  const data = {
    id: row.id,
    type: row.type,
    subject: row.subject?.name ?? row.subjectText ?? "",
    topic: row.topic,
    difficulty: row.difficulty,
    text: row.text,
    options: row.options,
    correctAnswers: row.correctAnswers,
    rubric: row.rubric ?? undefined,
    allowedFormats: row.allowedFormats,
    points: row.points,
    createdAt: row.createdAt,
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

  const existing = await prisma.question.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { id: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Soal tidak ditemukan", 404);

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const subjectId = await resolveSchoolSubjectId(schoolId, body);
  if (subjectId instanceof Response) return subjectId;

  const row = await prisma.question.update({
    where: { id: routeParams.id },
    data: {
      type: body.type,
      // Tanpa mapel baru, mapel lama dipertahankan: itu penanda sekolahnya.
      ...(subjectId ? { subjectId, subjectText: null } : {}),
      topic: body.topic,
      difficulty: body.difficulty,
      text: body.text,
      options: body.options,
      correctAnswers: body.correctAnswers,
      rubric: body.rubric,
      allowedFormats: body.allowedFormats,
      points: body.points,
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

  const existing = await prisma.question.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { id: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Soal tidak ditemukan", 404);

  const refused = await removeQuestion(routeParams.id);
  if (refused) return refused;
  return jsonOk({ id: routeParams.id });
}
