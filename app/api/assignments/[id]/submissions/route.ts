import { randomUUID } from "node:crypto";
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
import { recordAudit } from "@/lib/audit";
import { getStudentClassId, listLinkedStudentIds } from "@/lib/authz";
import { canSubmitAssignmentAt } from "@/lib/assignment-policy";
import { ROLES } from "@/lib/constants";
import { deleteObjects, putObject } from "@/lib/object-storage";
import { readAnswers } from "@/lib/question-answers";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import {
  cleanFileName,
  describeSubmissionFile,
  isBodyTooLarge,
  isMultipart,
} from "@/lib/submission-file";
import { getUploadMimeType, getUploadProblem } from "@/lib/upload-rules";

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
  const where: Record<string, unknown> = {
    assignmentId: id,
    assignment: { subject: { schoolId } },
  };

  if (auth.role === ROLES.STUDENT) {
    where.studentId = auth.userId;
  }

  if (auth.role === ROLES.PARENT) {
    const linkedStudentIds = await listLinkedStudentIds(auth.userId);
    if (!linkedStudentIds.length) {
      return jsonOk([]);
    }
    where.studentId = { in: linkedStudentIds };
  }

  if (auth.role === ROLES.TEACHER) {
    const assignment = await prisma.assignment.findFirst({
      where: { id, subject: { schoolId } },
      select: { teacherId: true },
    });
    if (!assignment || assignment.teacherId !== auth.userId) {
      return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke submission ini", 403);
    }
  }

  const rows = await prisma.assignmentSubmission.findMany({
    where,
    include: { student: true },
    orderBy: { createdAt: "desc" },
  });

  const data = rows.map((row) => ({
    id: row.id,
    assignmentId: row.assignmentId,
    studentId: row.studentId,
    studentName: row.student.name,
    status: row.status,
    submittedAt: row.submittedAt ?? undefined,
    grade: row.grade ?? null,
    feedback: row.feedback ?? "",
    response: auth.role === ROLES.PARENT ? null : row.response ?? null,
    file: auth.role === ROLES.PARENT ? null : describeSubmissionFile(row),
    createdAt: row.createdAt,
  }));

  return jsonOk(data);
}

/** Isi pengumpulan: berkas lewat multipart, jawaban tertulis lewat JSON. */
const readSubmission = async (request: NextRequest) => {
  if (!isMultipart(request)) {
    const body = await parseJsonRecordBody(request);
    return body instanceof Response ? body : { body, file: null };
  }
  if (isBodyTooLarge(request)) {
    return jsonError("VALIDATION_ERROR", "Ukuran berkas maksimal 4 MB.", 413);
  }
  const form = await request.formData().catch(() => null);
  const upload = form?.get("file");
  if (!(upload instanceof File)) {
    return jsonError("VALIDATION_ERROR", "Berkas tugas belum dipilih", 400);
  }
  const name = cleanFileName(upload.name);
  const problem = getUploadProblem({ name, size: upload.size });
  if (problem) return jsonError("VALIDATION_ERROR", problem, 400);
  return {
    body: {
      response: { fileName: name, size: upload.size, type: getUploadMimeType(name) },
    } as Record<string, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
    file: Buffer.from(await upload.arrayBuffer()),
  };
};

export async function POST(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.STUDENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  const rateLimitError = enforceRateLimit(
    request,
    RATE_LIMIT_POLICIES.submissionCreate,
    auth.userId
  );
  if (rateLimitError) return rateLimitError;
  const assignment = await prisma.assignment.findFirst({
    where: { id, subject: { schoolId } },
    select: {
      id: true,
      dueDate: true,
      allowLateSubmission: true,
      lateUntil: true,
      maxAttempts: true,
      deliveryType: true,
      status: true,
      classes: { select: { classId: true } },
    },
  });
  if (!assignment) {
    return jsonError("NOT_FOUND", "Tugas tidak ditemukan", 404);
  }
  const ownClassId = await getStudentClassId(auth.userId);
  if (!assignment.classes.some((link) => link.classId === ownClassId)) {
    return jsonError("FORBIDDEN", "Tugas ini bukan untuk kelas siswa ini", 403);
  }
  if (assignment.status === "CLOSED") {
    return jsonError("CONFLICT", "Tugas ini sudah ditutup", 409);
  }
  const submitWindow = canSubmitAssignmentAt({
    dueDate: assignment.dueDate,
    allowLateSubmission: assignment.allowLateSubmission,
    lateUntil: assignment.lateUntil,
  });
  if (!submitWindow.allowed) {
    return jsonError("CONFLICT", submitWindow.reason ?? "Submission ditolak", 409);
  }

  const submission = await readSubmission(request);
  if (submission instanceof Response) return submission;
  const { body, file } = submission;
  if (assignment.deliveryType === "FILE" && !file) {
    return jsonError("VALIDATION_ERROR", "Berkas tugas belum dikirim", 400);
  }
  if (file && assignment.deliveryType && assignment.deliveryType !== "FILE") {
    return jsonError("VALIDATION_ERROR", "Tugas ini dijawab dengan tulisan, bukan berkas", 400);
  }
  if (!file && body.response?.answers) {
    const links = await prisma.assignmentQuestion.findMany({
      where: { assignmentId: id },
      include: { question: true },
    });
    const answers = readAnswers(
      links.map(({ question }) => ({
        ...question,
        multiple: question.correctAnswers.length > 1,
      })),
      body.response
    );
    if (!Object.keys(answers).length) {
      return jsonError("VALIDATION_ERROR", "Belum ada soal yang dijawab", 400);
    }
    body.response = { answers };
  } else if (!file) {
    const written =
      typeof body.response === "string" ? body.response : body.response?.text;
    if (typeof written !== "string" || !written.trim()) {
      return jsonError("VALIDATION_ERROR", "Jawabannya masih kosong", 400);
    }
  }
  const fileKey = file
    ? `submissions/${assignment.id}/${auth.userId}/${randomUUID()}`
    : null;

  // Berkas dan jawabannya disimpan bersama: kalau salah satu gagal, keduanya batal.
  const row = await prisma.$transaction(async (tx) => {
    const existing = await tx.assignmentSubmission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId: id,
          studentId: auth.userId,
        },
      },
      select: {
        id: true,
        status: true,
        attemptCount: true,
        submittedAt: true,
        fileKey: true,
      },
    });
    const nextAttemptCount = (existing?.attemptCount ?? 0) + 1;
    if (
      assignment.maxAttempts !== null &&
      assignment.maxAttempts !== undefined &&
      nextAttemptCount > assignment.maxAttempts
    ) {
      return null;
    }

    if (file && fileKey) await putObject(fileKey, file, schoolId, tx);
    const saved = await tx.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: id,
          studentId: auth.userId,
        },
      },
      update: {
        status: "SUBMITTED",
        attemptCount: nextAttemptCount,
        submittedAt: new Date(),
        response: body.response ?? null,
        fileKey,
      },
      create: {
        assignmentId: id,
        studentId: auth.userId,
        status: "SUBMITTED",
        attemptCount: nextAttemptCount,
        submittedAt: new Date(),
        response: body.response ?? null,
        fileKey,
      },
    });

    await deleteObjects([existing?.fileKey], schoolId, tx);

    const shouldLogLifecycle =
      !existing ||
      existing.status !== saved.status ||
      (existing.submittedAt?.getTime() ?? null) !==
        (saved.submittedAt?.getTime() ?? null);
    if (shouldLogLifecycle) {
      await recordAudit(
        auth,
        {
          action: existing ? "SUBMISSION_STATUS_CHANGED" : "SUBMISSION_CREATED",
          entityType: "AssignmentSubmission",
          entityId: saved.id,
          beforeData: existing
            ? {
                status: existing.status,
                attemptCount: existing.attemptCount,
                submittedAt: existing.submittedAt,
              }
            : null,
          afterData: {
            status: saved.status,
            attemptCount: saved.attemptCount,
            submittedAt: saved.submittedAt,
          },
          metadata: {
            assignmentId: saved.assignmentId,
            studentId: saved.studentId,
          },
        },
        tx
      );
    }

    return saved;
  });

  if (!row) {
    return jsonError(
      "CONFLICT",
      `Tugas ini hanya bisa dikumpulkan ${assignment.maxAttempts} kali`,
      409
    );
  }

  return jsonOk(row, { status: 200 });
}
