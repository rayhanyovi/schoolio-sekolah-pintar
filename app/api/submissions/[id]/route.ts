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
import { canSubmitAssignmentAt } from "@/lib/assignment-policy";
import { createInAppNotifications } from "@/lib/notification-service";
import { ROLES } from "@/lib/constants";
import { SubmissionStatus } from "@prisma/client";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const existing = await prisma.assignmentSubmission.findFirst({
    where: { id, assignment: { subject: { schoolId } } },
    include: {
      assignment: {
        select: {
          teacherId: true,
          dueDate: true,
          allowLateSubmission: true,
          lateUntil: true,
          maxAttempts: true,
          gradingPolicy: true,
        },
      },
    },
  });
  if (!existing) {
    return jsonError("NOT_FOUND", "Submission not found", 404);
  }

  if (auth.role === ROLES.STUDENT && existing.studentId !== auth.userId) {
    return jsonError("FORBIDDEN", "Anda tidak bisa mengubah submission ini", 403);
  }
  if (
    auth.role === ROLES.TEACHER &&
    existing.assignment.teacherId !== auth.userId
  ) {
    return jsonError("FORBIDDEN", "Anda tidak bisa mengubah submission ini", 403);
  }

  if (body.response !== undefined && existing.fileKey) {
    return jsonError(
      "CONFLICT",
      "Jawaban berupa berkas diganti dengan mengirim berkas baru",
      409
    );
  }

  const requestedStatus =
    typeof body.status === "string" ? body.status : undefined;
  if (
    requestedStatus !== undefined &&
    !["PENDING", "SUBMITTED", "GRADED"].includes(requestedStatus)
  ) {
    return jsonError("VALIDATION_ERROR", "Status submission tidak valid", 400);
  }
  const isGradeMutationRequested =
    body.grade !== undefined ||
    body.feedback !== undefined ||
    requestedStatus === "GRADED";
  if (auth.role === ROLES.STUDENT && isGradeMutationRequested) {
    return jsonError("FORBIDDEN", "Anda tidak bisa mengubah penilaian submission", 403);
  }
  if (
    auth.role === ROLES.STUDENT &&
    requestedStatus !== undefined &&
    requestedStatus !== "SUBMITTED"
  ) {
    return jsonError("FORBIDDEN", "Status submission tidak valid untuk siswa", 403);
  }

  const status = (
    requestedStatus !== undefined
      ? requestedStatus
      : auth.role === ROLES.STUDENT
        ? "SUBMITTED"
        : undefined
  ) as SubmissionStatus | undefined;
  const isStudentSubmissionAttempt =
    auth.role === ROLES.STUDENT && status === "SUBMITTED";
  if (isStudentSubmissionAttempt) {
    const submitWindow = canSubmitAssignmentAt({
      dueDate: existing.assignment.dueDate,
      allowLateSubmission: existing.assignment.allowLateSubmission,
      lateUntil: existing.assignment.lateUntil,
    });
    if (!submitWindow.allowed) {
      return jsonError("CONFLICT", submitWindow.reason ?? "Submission ditolak", 409);
    }
    const maxAttempts = existing.assignment.maxAttempts;
    const nextAttemptCount = existing.attemptCount + 1;
    if (maxAttempts !== null && maxAttempts !== undefined && nextAttemptCount > maxAttempts) {
      return jsonError(
        "CONFLICT",
        "Jumlah percobaan submit telah melebihi batas maxAttempts",
        409
      );
    }
  }
  const submittedAt =
    body.submittedAt !== undefined
      ? body.submittedAt
        ? new Date(String(body.submittedAt))
        : null
      : status === "SUBMITTED"
        ? new Date()
        : undefined;
  const isStudentActor = auth.role === ROLES.STUDENT;
  const requestedGrade =
    typeof body.grade === "number" ? body.grade : undefined;
  if (
    body.grade !== undefined &&
    body.grade !== null &&
    requestedGrade === undefined
  ) {
    return jsonError("VALIDATION_ERROR", "grade harus berupa angka", 400);
  }
  const reason =
    typeof body.reason === "string" && body.reason.trim().length > 0
      ? body.reason.trim()
      : null;

  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.assignmentSubmission.update({
      where: { id },
      data: {
        status,
        grade: isStudentActor
          ? undefined
          : body.grade === null
            ? null
            : requestedGrade !== undefined
              ? existing.assignment.gradingPolicy === "HIGHEST"
                ? Math.max(existing.grade ?? Number.NEGATIVE_INFINITY, requestedGrade)
                : requestedGrade
              : undefined,
        feedback: isStudentActor ? undefined : body.feedback,
        response: body.response,
        submittedAt,
        attemptCount:
          isStudentSubmissionAttempt ? existing.attemptCount + 1 : undefined,
      },
    });

    const shouldLogSubmissionLifecycle =
      existing.status !== updated.status ||
      (existing.submittedAt?.getTime() ?? null) !==
        (updated.submittedAt?.getTime() ?? null);
    if (shouldLogSubmissionLifecycle) {
      await recordAudit(
        auth,
        {
          action: "SUBMISSION_STATUS_CHANGED",
          entityType: "AssignmentSubmission",
          entityId: updated.id,
          beforeData: {
            status: existing.status,
            attemptCount: existing.attemptCount,
            submittedAt: existing.submittedAt,
          },
          afterData: {
            status: updated.status,
            attemptCount: updated.attemptCount,
            submittedAt: updated.submittedAt,
          },
          metadata: {
            assignmentId: updated.assignmentId,
            studentId: updated.studentId,
          },
        },
        tx
      );
    }

    const shouldLogGradeAudit =
      !isStudentActor &&
      (existing.grade !== updated.grade ||
        (existing.feedback ?? null) !== (updated.feedback ?? null) ||
        existing.status !== updated.status);

    if (shouldLogGradeAudit) {
      const action =
        existing.status !== updated.status && updated.status === "GRADED"
          ? "GRADE_PUBLISHED"
          : "GRADE_UPDATED";
      await recordAudit(
        auth,
        {
          action,
          entityType: "AssignmentSubmission",
          entityId: updated.id,
          beforeData: {
            status: existing.status,
            grade: existing.grade,
            feedback: existing.feedback,
          },
          afterData: {
            status: updated.status,
            grade: updated.grade,
            feedback: updated.feedback,
          },
          metadata: {
            assignmentId: updated.assignmentId,
            studentId: updated.studentId,
          },
          reason,
        },
        tx
      );

      if (updated.status === "GRADED") {
        const parentLinks = await tx.parentStudent.findMany({
          where: { studentId: updated.studentId },
          select: { parentId: true },
        });
        await createInAppNotifications(tx, {
          recipientIds: [updated.studentId, ...parentLinks.map((link) => link.parentId)],
          type: "GRADE_PUBLISHED",
          title: "Nilai Dipublikasikan",
          message: `Nilai terbaru telah dipublikasikan untuk submission ${updated.assignmentId}.`,
          data: {
            assignmentId: updated.assignmentId,
            submissionId: updated.id,
            studentId: updated.studentId,
            grade: updated.grade,
          },
          triggeredById: auth.userId,
        });
      }
    }

    return updated;
  });

  return jsonOk(row);
}
