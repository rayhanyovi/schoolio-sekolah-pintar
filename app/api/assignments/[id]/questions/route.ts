import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { getStudentClassId } from "@/lib/authz";
import { ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";

type Params = { params: Promise<{ id: string }> };

/** Soal tugas ini. Kunci jawaban dan rubrik hanya dikirim ke guru dan admin. */
export async function GET(request: Request, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  const assignment = await prisma.assignment.findFirst({
    where: { id, subject: { schoolId } },
    select: { teacherId: true, classes: { select: { classId: true } } },
  });
  if (!assignment) return jsonError("NOT_FOUND", "Assignment not found", 404);
  if (auth.role === ROLES.TEACHER && assignment.teacherId !== auth.userId) {
    return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke tugas ini", 403);
  }
  if (auth.role === ROLES.STUDENT) {
    const ownClassId = await getStudentClassId(auth.userId);
    if (!assignment.classes.some((link) => link.classId === ownClassId)) {
      return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke tugas ini", 403);
    }
  }

  const rows = await prisma.assignmentQuestion.findMany({
    where: { assignmentId: id },
    include: { question: true },
    orderBy: { position: "asc" },
  });
  return jsonOk(
    rows.map(({ question }) => ({
      id: question.id,
      type: question.type,
      text: question.text,
      options: question.options ?? [],
      points: question.points,
      multiple: (question.correctAnswers ?? []).length > 1,
      ...(auth.role === ROLES.STUDENT
        ? {}
        : {
            correctAnswers: question.correctAnswers ?? [],
            rubric: question.rubric ?? null,
          }),
    }))
  );
}

export async function PUT(request: Request, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  const assignment = await prisma.assignment.findFirst({
    where: { id, subject: { schoolId } },
    select: { teacherId: true },
  });
  if (!assignment) return jsonError("NOT_FOUND", "Assignment not found", 404);
  if (auth.role === ROLES.TEACHER && assignment.teacherId !== auth.userId) {
    return jsonError("FORBIDDEN", "Anda tidak bisa mengubah soal tugas ini", 403);
  }

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const questionIds: string[] | undefined = body?.questionIds;
  const questionPackageId: string | null = body?.questionPackageId ?? null;

  if (questionIds && !Array.isArray(questionIds)) {
    return jsonError("VALIDATION_ERROR", "questionIds must be an array");
  }
  const referenceError = await rejectForeignReferences(schoolId, {
    questionIds,
    questionPackageIds: [questionPackageId],
  });
  if (referenceError) return referenceError;

  const answered = await prisma.assignmentSubmission.count({
    where: { assignmentId: id, status: { not: "PENDING" } },
  });
  if (answered) {
    return jsonError(
      "CONFLICT",
      "Sudah ada siswa yang menjawab, jadi soalnya tidak bisa diganti",
      409
    );
  }

  await prisma.assignment.update({
    where: { id },
    data: {
      questionPackageId,
    },
  });

  if (questionIds) {
    await prisma.assignmentQuestion.deleteMany({ where: { assignmentId: id } });
    if (questionIds.length) {
      await prisma.assignmentQuestion.createMany({
        data: questionIds.map((questionId, index) => ({
          assignmentId: id,
          questionId,
          position: index + 1,
        })),
        skipDuplicates: true,
      });
    }
  } else if (questionPackageId) {
    const items = await prisma.questionPackageItem.findMany({
      where: { packageId: questionPackageId, question: { subject: { schoolId } } },
      orderBy: { position: "asc" },
    });
    await prisma.assignmentQuestion.deleteMany({ where: { assignmentId: id } });
    if (items.length) {
      await prisma.assignmentQuestion.createMany({
        data: items.map((item, index) => ({
          assignmentId: id,
          questionId: item.questionId,
          position: item.position ?? index + 1,
        })),
        skipDuplicates: true,
      });
    }
  }

  return jsonOk({ id, questionPackageId, questionIds: questionIds ?? [] });
}
