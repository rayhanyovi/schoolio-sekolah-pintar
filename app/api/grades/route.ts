import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { resolveAcademicYearScope } from "@/lib/academic-year-scope";
import { listLinkedStudentIds } from "@/lib/authz";
import { ROLES } from "@/lib/constants";
import { describeSubmissionFile } from "@/lib/submission-file";
import { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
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

  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId");
  const subjectId = searchParams.get("subjectId");
  const studentId = searchParams.get("studentId");
  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;
  if (!includeAllAcademicYears && !academicYearId) {
    return jsonOk([]);
  }

  const classWhere: Record<string, unknown> = { schoolId };
  if (academicYearId) classWhere.academicYearId = academicYearId;
  const assignmentWhere: Record<string, unknown> = { subject: { schoolId } };
  const where: Record<string, unknown> = { assignment: assignmentWhere };
  if (studentId) where.studentId = studentId;
  if (subjectId) assignmentWhere.subjectId = subjectId;
  if (classId) {
    assignmentWhere.classes = { some: { classId, class: classWhere } };
  } else if (academicYearId) {
    assignmentWhere.classes = { some: { class: classWhere } };
  }

  if (auth.role === ROLES.STUDENT) {
    where.studentId = auth.userId;
  }

  if (auth.role === ROLES.PARENT) {
    const linkedStudentIds = await listLinkedStudentIds(auth.userId);
    if (!linkedStudentIds.length) {
      return jsonOk([]);
    }
    if (studentId && !linkedStudentIds.includes(studentId)) {
      return jsonError("FORBIDDEN", "Kamu tidak punya akses ke siswa ini", 403);
    }
    where.studentId = studentId
      ? studentId
      : { in: linkedStudentIds };
  }

  const rows = await prisma.assignmentSubmission.findMany({
    where: where as Prisma.AssignmentSubmissionWhereInput,
    include: {
      student: true,
      assignment: { include: { subject: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const data = rows.map((row) => ({
    id: row.id,
    assignmentId: row.assignmentId,
    assignmentTitle: row.assignment.title,
    subjectId: row.assignment.subjectId,
    subjectName: row.assignment.subject.name,
    studentId: row.studentId,
    studentName: row.student.name,
    status: row.status,
    grade: row.grade ?? null,
    feedback: row.feedback ?? "",
    gradeComponent: row.assignment.gradeComponent,
    file: auth.role === ROLES.PARENT ? null : describeSubmissionFile(row),
    submittedAt: row.submittedAt ?? undefined,
    createdAt: row.createdAt,
  }));

  return jsonOk(data);
}
