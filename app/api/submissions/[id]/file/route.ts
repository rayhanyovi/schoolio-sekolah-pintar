import { NextRequest } from "next/server";
import {
  jsonError,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { sendStoredFile } from "@/lib/file-response";
import { prisma } from "@/lib/prisma";
import { describeSubmissionFile } from "@/lib/submission-file";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  // Orang tua melihat nilai, tapi isi jawaban anak memang tidak dibuka untuk mereka.
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const submission = await prisma.assignmentSubmission.findFirst({
    where: { id, assignment: { subject: { schoolId } } },
    select: {
      studentId: true,
      fileKey: true,
      response: true,
      assignment: { select: { teacherId: true } },
    },
  });
  if (!submission) {
    return jsonError("NOT_FOUND", "Jawaban tidak ditemukan", 404);
  }
  if (
    (auth.role === ROLES.STUDENT && submission.studentId !== auth.userId) ||
    (auth.role === ROLES.TEACHER && submission.assignment.teacherId !== auth.userId)
  ) {
    return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke berkas ini", 403);
  }

  const file = describeSubmissionFile(submission);
  return sendStoredFile({
    storageKey: submission.fileKey,
    fileName: file?.name ?? "berkas",
    fileType: file?.type ?? "",
  });
}
