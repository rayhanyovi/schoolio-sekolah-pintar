import { NextRequest } from "next/server";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import {
  canTeacherManageSubjectClass,
  getStudentClassId,
  listLinkedClassIdsForParent,
} from "@/lib/authz";
import { resolveAcademicYearScope } from "@/lib/academic-year-scope";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";
import { Prisma, Semester } from "@prisma/client";

const toSemester = (value: unknown): Semester | null => {
  if (typeof value !== "string") return null;
  const normalized = value.toUpperCase();
  if (normalized === "ODD" || normalized === "EVEN") {
    return normalized as Semester;
  }
  return null;
};

const toWeight = (value: unknown): number | null => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) return null;
  return parsed;
};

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
  const subjectId = searchParams.get("subjectId");
  const classId = searchParams.get("classId");
  const semesterParam = searchParams.get("semester");
  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;
  if (!includeAllAcademicYears && !academicYearId) {
    return jsonOk([]);
  }
  const semester = semesterParam ? toSemester(semesterParam) : null;
  if (semesterParam && !semester) {
    return jsonError("VALIDATION_ERROR", "semester harus ODD atau EVEN", 400);
  }

  const where: Prisma.GradeWeightWhereInput = {
    class: { schoolId, ...(academicYearId ? { academicYearId } : {}) },
  };
  if (subjectId) where.subjectId = subjectId;
  if (classId) where.classId = classId;
  if (semester) where.semester = semester;
  // Siswa dan orang tua melihat bobot kelasnya sendiri saja.
  if (auth.role === ROLES.STUDENT || auth.role === ROLES.PARENT) {
    const own =
      auth.role === ROLES.STUDENT
        ? [await getStudentClassId(auth.userId)]
        : await listLinkedClassIdsForParent(auth.userId);
    where.AND = [
      { classId: { in: own.filter((id): id is string => Boolean(id)) } },
    ];
  }

  const rows = await prisma.gradeWeight.findMany({
    where,
    include: {
      subject: { select: { name: true } },
      class: { select: { name: true } },
    },
    orderBy: [{ subjectId: "asc" }, { classId: "asc" }, { semester: "asc" }],
  });

  const data = rows.map((row) => ({
    id: row.id,
    subjectId: row.subjectId,
    subjectName: row.subject.name,
    classId: row.classId,
    className: row.class.name,
    semester: row.semester,
    homeworkWeight: row.homeworkWeight,
    quizWeight: row.quizWeight,
    examWeight: row.examWeight,
    practicalWeight: row.practicalWeight,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));

  return jsonOk(data);
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  if (!body?.subjectId || !body?.classId) {
    return jsonError(
      "VALIDATION_ERROR",
      "Mata pelajaran dan kelas wajib diisi",
      400
    );
  }

  // Kelas selalu milik satu semester, jadi semesternya boleh tidak disebut.
  const semester = toSemester(
    body.semester ??
      (
        await prisma.class.findFirst({
          where: { id: body.classId, schoolId },
          select: { academicYear: { select: { semester: true } } },
        })
      )?.academicYear?.semester
  );
  if (!semester) {
    return jsonError(
      "VALIDATION_ERROR",
      "Kelas ini belum punya tahun ajaran, jadi bobotnya belum bisa disimpan.",
      400
    );
  }

  const homeworkWeight = toWeight(body.homeworkWeight);
  const quizWeight = toWeight(body.quizWeight);
  const examWeight = toWeight(body.examWeight);
  const practicalWeight = toWeight(body.practicalWeight);
  if (
    homeworkWeight === null ||
    quizWeight === null ||
    examWeight === null ||
    practicalWeight === null
  ) {
    return jsonError(
      "VALIDATION_ERROR",
      "Bobot harus angka bulat, paling kecil 0.",
      400
    );
  }

  const totalWeight =
    homeworkWeight + quizWeight + examWeight + practicalWeight;
  if (totalWeight !== 100) {
    return jsonError(
      "VALIDATION_ERROR",
      "Jumlah bobot harus tepat 100%.",
      400
    );
  }

  const referenceError = await rejectForeignReferences(schoolId, {
    subjectIds: [body.subjectId],
    classIds: [body.classId],
  });
  if (referenceError) return referenceError;

  if (
    auth.role === ROLES.TEACHER &&
    !(await canTeacherManageSubjectClass(
      auth.userId,
      body.subjectId,
      schoolId,
      body.classId
    ))
  ) {
    return jsonError(
      "FORBIDDEN",
      "Kamu tidak mengajar mata pelajaran ini di kelas itu.",
      403
    );
  }

  const row = await prisma.gradeWeight.upsert({
    where: {
      subjectId_classId_semester: {
        subjectId: body.subjectId,
        classId: body.classId,
        semester,
      },
    },
    update: {
      homeworkWeight,
      quizWeight,
      examWeight,
      practicalWeight,
    },
    create: {
      subjectId: body.subjectId,
      classId: body.classId,
      semester,
      homeworkWeight,
      quizWeight,
      examWeight,
      practicalWeight,
    },
    include: {
      subject: { select: { name: true } },
      class: { select: { name: true } },
    },
  });

  return jsonOk({
    id: row.id,
    subjectId: row.subjectId,
    subjectName: row.subject.name,
    classId: row.classId,
    className: row.class.name,
    semester: row.semester,
    homeworkWeight: row.homeworkWeight,
    quizWeight: row.quizWeight,
    examWeight: row.examWeight,
    practicalWeight: row.practicalWeight,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
