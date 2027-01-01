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
import { ROLES } from "@/lib/constants";
import { listRosterIds } from "@/lib/class-roster";
import { gradeOf, Mark, toWeights } from "@/lib/grading";
import { Prisma, Semester } from "@prisma/client";

const toSemester = (value: string | null): Semester | null => {
  if (!value) return null;
  const normalized = value.toUpperCase();
  if (normalized === "ODD" || normalized === "EVEN") {
    return normalized as Semester;
  }
  return null;
};

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId");
  const subjectId = searchParams.get("subjectId");
  const semesterParam = searchParams.get("semester");
  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;
  if (!includeAllAcademicYears && !academicYearId) {
    return jsonOk([]);
  }
  const requestedSemester = toSemester(semesterParam);
  if (semesterParam && !requestedSemester) {
    return jsonError("VALIDATION_ERROR", "semester harus ODD atau EVEN", 400);
  }

  const classWhere: Record<string, unknown> = { schoolId };
  if (academicYearId) classWhere.academicYearId = academicYearId;
  const assignmentWhere: Record<string, unknown> = { subject: { schoolId } };
  const where: Record<string, unknown> = { assignment: assignmentWhere };
  if (subjectId) assignmentWhere.subjectId = subjectId;
  if (classId) {
    assignmentWhere.classes = { some: { classId, class: classWhere } };
  } else if (academicYearId) {
    assignmentWhere.classes = { some: { class: classWhere } };
  }
  if (auth.role === ROLES.TEACHER) {
    assignmentWhere.teacherId = auth.userId;
  }
  const classRow = classId
    ? await prisma.class.findFirst({
        where: { id: classId, schoolId },
        select: {
          id: true,
          schoolId: true,
          academicYearId: true,
          academicYear: { select: { semester: true } },
        },
      })
    : null;
  if (classId) {
    if (!classRow) return jsonError("NOT_FOUND", "Kelas tidak ditemukan", 404);
    // Tugas bisa dibagikan ke beberapa kelas; siswa kelas lain tidak ikut.
    where.studentId = { in: await listRosterIds(classRow) };
  }

  const rows = await prisma.assignmentSubmission.findMany({
    where: where as Prisma.AssignmentSubmissionWhereInput,
    include: {
      student: true,
      assignment: {
        select: {
          subjectId: true,
          gradeComponent: true,
        },
      },
    },
  });

  const effectiveSemester =
    requestedSemester ??
    classRow?.academicYear?.semester ??
    (
      await prisma.academicYear.findFirst({
        where: { isActive: true, schoolId },
        select: { semester: true },
      })
    )?.semester ??
    null;

  const weights = toWeights(
    classId && subjectId && effectiveSemester
      ? await prisma.gradeWeight.findUnique({
          where: {
            subjectId_classId_semester: {
              subjectId,
              classId,
              semester: effectiveSemester,
            },
          },
        })
      : null
  );

  const students = new Map<string, { name: string; marks: Mark[] }>();
  for (const row of rows) {
    if (row.grade === null) continue;
    const student = students.get(row.studentId) ?? {
      name: row.student.name,
      marks: [],
    };
    student.marks.push({
      component: row.assignment.gradeComponent,
      grade: row.grade,
    });
    students.set(row.studentId, student);
  }

  const data = [...students]
    .map(([studentId, { name, marks }]) => {
      const { averages, final } = gradeOf(marks, weights);
      return {
        studentId,
        studentName: name,
        average: final ?? 0,
        assignments: marks.length,
        componentAverages: averages,
        weights,
        semester: effectiveSemester,
      };
    })
    .sort((a, b) => a.studentName.localeCompare(b.studentName));

  return jsonOk(data);
}
