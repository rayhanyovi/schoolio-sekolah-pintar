import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  rejectBadFilter,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { resolveAcademicYearScope } from "@/lib/academic-year-scope";
import { listLinkedStudentIds } from "@/lib/authz";
import { createInAppNotifications } from "@/lib/notification-service";
import { ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";
import {
  AssignmentDeliveryType,
  AssignmentKind,
  AssignmentStatus,
  GradingPolicy,
  Prisma,
} from "@prisma/client";
import { z } from "zod";

const isTeacherAssignedToSubject = async (teacherId: string, subjectId: string) => {
  const relation = await prisma.subjectTeacher.findUnique({
    where: {
      subjectId_teacherId: {
        subjectId,
        teacherId,
      },
    },
    select: { teacherId: true },
  });
  return Boolean(relation);
};

const isSubjectLinkedToAllClasses = async (
  subjectId: string,
  classIds: string[]
) => {
  if (!classIds.length) return true;
  const rows = await prisma.subjectClass.findMany({
    where: {
      subjectId,
      classId: { in: classIds },
    },
    select: { classId: true },
  });
  return rows.length === classIds.length;
};

const GRADE_COMPONENT_VALUES = ["HOMEWORK", "QUIZ", "EXAM", "PRACTICAL"] as const;
type GradeComponentValue = (typeof GRADE_COMPONENT_VALUES)[number];

const parseGradeComponent = (value: unknown): GradeComponentValue | null => {
  if (typeof value !== "string") return null;
  const normalized = value.toUpperCase();
  return GRADE_COMPONENT_VALUES.includes(normalized as GradeComponentValue)
    ? (normalized as GradeComponentValue)
    : null;
};

const inferGradeComponentFromKind = (
  value: unknown
): GradeComponentValue => {
  const normalized = typeof value === "string" ? value.toUpperCase() : "";
  if (normalized === "QUIZ") return "QUIZ";
  if (normalized === "EXAM") return "EXAM";
  if (normalized === "PROJECT") return "PRACTICAL";
  return "HOMEWORK";
};

const createAssignmentSchema = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi"),
  subjectId: z.string().trim().min(1, "Mata pelajaran wajib diisi"),
  dueDate: z.string().trim().min(1, "Batas waktu wajib diisi"),
  description: z.string().optional().nullable(),
  classIds: z.array(z.string()).optional(),
  teacherId: z.string().optional().nullable(),
  allowLateSubmission: z.boolean().optional(),
  lateUntil: z.string().optional().nullable(),
  maxAttempts: z.union([z.number(), z.string(), z.null()]).optional(),
  gradingPolicy: z.string().optional().nullable(),
  gradeComponent: z.string().optional().nullable(),
  kind: z.string().optional().nullable(),
  deliveryType: z.string().optional().nullable(),
  type: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
});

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

  const badFilter = rejectBadFilter(request, { enums: { status: AssignmentStatus } });
  if (badFilter) return badFilter;
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId");
  const subjectId = searchParams.get("subjectId");
  const teacherId = searchParams.get("teacherId");
  const status = searchParams.get("status");
  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;
  if (!includeAllAcademicYears && !academicYearId) {
    return jsonOk([]);
  }

  const where: Record<string, unknown> = {
    subject: { schoolId },
  };
  const withAcademicYearClassFilter = (input: Record<string, unknown>) =>
    ({
      ...input,
      class: {
        schoolId,
        ...(academicYearId ? { academicYearId } : {}),
      },
    });
  if (subjectId) where.subjectId = subjectId;
  if (teacherId) where.teacherId = teacherId;
  if (status) where.status = status;
  if (classId) {
    where.classes = { some: withAcademicYearClassFilter({ classId }) };
  } else if (academicYearId) {
    where.classes = { some: withAcademicYearClassFilter({}) };
  }

  if (auth.role === ROLES.TEACHER) {
    where.teacherId = auth.userId;
  }

  if (auth.role === ROLES.STUDENT) {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: auth.userId },
      select: { classId: true },
    });
    const ownClassId = profile?.classId ?? null;
    if (!ownClassId) {
      return jsonOk([]);
    }
    where.classes = {
      some: withAcademicYearClassFilter({ classId: ownClassId }),
    };
  }

  if (auth.role === ROLES.PARENT) {
    const linkedStudentIds = await listLinkedStudentIds(auth.userId);
    if (!linkedStudentIds.length) {
      return jsonOk([]);
    }
    const profiles = await prisma.studentProfile.findMany({
      where: { userId: { in: linkedStudentIds } },
      select: { classId: true },
    });
    const classIds = Array.from(
      new Set(
        profiles
          .map((profile) => profile.classId)
          .filter((value): value is string => Boolean(value))
      )
    );
    if (!classIds.length) {
      return jsonOk([]);
    }
    where.classes = {
      some: withAcademicYearClassFilter({
        classId: { in: classIds },
      }),
    };
  }

  const rows = await prisma.assignment.findMany({
    where: where as Prisma.AssignmentWhereInput,
    include: {
      subject: true,
      teacher: true,
      classes: true,
    },
    orderBy: { dueDate: "asc" },
  });

  const data = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    subjectId: row.subjectId,
    subjectName: row.subject.name,
    teacherId: row.teacherId,
    teacherName: row.teacher.name,
    classIds: row.classes.map((link) => link.classId),
    dueDate: row.dueDate,
    allowLateSubmission: row.allowLateSubmission,
    lateUntil: row.lateUntil,
    maxAttempts: row.maxAttempts,
    gradingPolicy: row.gradingPolicy,
    gradeComponent: row.gradeComponent,
    createdAt: row.createdAt,
    kind: row.kind,
    deliveryType: row.deliveryType,
    type: row.deliveryType ?? row.kind,
    status: row.status,
  }));

  return jsonOk(data);
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedBody = await parseJsonBody(request, createAssignmentSchema);
  if (parsedBody instanceof Response) return parsedBody;
  const body = parsedBody;
  const dueDate = new Date(body.dueDate);
  if (Number.isNaN(dueDate.getTime())) {
    return jsonError("VALIDATION_ERROR", "Batas waktu tidak valid");
  }
  const allowLateSubmission = Boolean(body.allowLateSubmission);
  const lateUntil =
    body.lateUntil === undefined || body.lateUntil === null || body.lateUntil === ""
      ? null
      : new Date(body.lateUntil);
  if (lateUntil && Number.isNaN(lateUntil.getTime())) {
    return jsonError("VALIDATION_ERROR", "Batas terlambat tidak valid");
  }
  if (allowLateSubmission && !lateUntil) {
    return jsonError(
      "VALIDATION_ERROR",
      "Isi batas untuk yang terlambat",
      400
    );
  }
  if (allowLateSubmission && lateUntil && lateUntil.getTime() <= dueDate.getTime()) {
    return jsonError(
      "VALIDATION_ERROR",
      "Batas terlambat harus sesudah batas waktu",
      400
    );
  }
  const maxAttempts =
    body.maxAttempts === undefined || body.maxAttempts === null || body.maxAttempts === ""
      ? null
      : Number(body.maxAttempts);
  if (
    maxAttempts !== null &&
    (!Number.isInteger(maxAttempts) || maxAttempts <= 0)
  ) {
    return jsonError(
      "VALIDATION_ERROR",
      "maxAttempts harus berupa bilangan bulat positif",
      400
    );
  }
  const gradingPolicy =
    body.gradingPolicy === undefined || body.gradingPolicy === null
      ? "LATEST"
      : String(body.gradingPolicy).toUpperCase();
  if (!["LATEST", "HIGHEST", "MANUAL"].includes(gradingPolicy)) {
    return jsonError(
      "VALIDATION_ERROR",
      "gradingPolicy harus salah satu dari LATEST, HIGHEST, MANUAL",
      400
    );
  }
  const requestedGradeComponent =
    body.gradeComponent === undefined ||
    body.gradeComponent === null ||
    body.gradeComponent === ""
      ? null
      : parseGradeComponent(body.gradeComponent);
  if (
    body.gradeComponent !== undefined &&
    body.gradeComponent !== null &&
    body.gradeComponent !== "" &&
    !requestedGradeComponent
  ) {
    return jsonError(
      "VALIDATION_ERROR",
      "gradeComponent harus salah satu dari HOMEWORK, QUIZ, EXAM, PRACTICAL",
      400
    );
  }
  const gradeComponent =
    requestedGradeComponent ?? inferGradeComponentFromKind(body.kind);
  const classIds: string[] = Array.isArray(body.classIds) ? body.classIds : [];

  const teacherId =
    auth.role === ROLES.ADMIN ? body.teacherId ?? auth.userId : auth.userId;

  const referenceError = await rejectForeignReferences(schoolId, {
    subjectIds: [body.subjectId],
    classIds,
    teacherIds: [teacherId],
  });
  if (referenceError) return referenceError;

  if (auth.role === ROLES.TEACHER) {
    const hasSubjectAccess = await isTeacherAssignedToSubject(
      auth.userId,
      body.subjectId
    );
    if (!hasSubjectAccess) {
      return jsonError(
        "FORBIDDEN",
        "Guru tidak terdaftar sebagai pengampu mapel ini",
        403
      );
    }
    const hasClassAccess = await isSubjectLinkedToAllClasses(
      body.subjectId,
      classIds
    );
    if (!hasClassAccess) {
      return jsonError(
        "FORBIDDEN",
        "Kelas yang dipilih tidak sesuai relasi mapel",
        403
      );
    }
  }

  const row = await prisma.assignment.create({
    data: {
      title: body.title,
      description: body.description ?? "",
      subjectId: body.subjectId,
      teacherId,
      dueDate,
      allowLateSubmission,
      lateUntil: allowLateSubmission ? lateUntil : null,
      maxAttempts,
      gradingPolicy: gradingPolicy as GradingPolicy,
      gradeComponent,
      kind: (body.kind as AssignmentKind | null | undefined) ?? null,
      deliveryType:
        (body.deliveryType as AssignmentDeliveryType | null | undefined) ??
        (body.type as AssignmentDeliveryType | null | undefined) ??
        null,
      status: (body.status as AssignmentStatus | null | undefined) ?? "ACTIVE",
    },
  });

  if (classIds.length) {
    await prisma.assignmentClass.createMany({
      data: classIds.map((cid) => ({ assignmentId: row.id, classId: cid })),
      skipDuplicates: true,
    });

    const studentProfiles = await prisma.studentProfile.findMany({
      where: { classId: { in: classIds }, status: "ACTIVE" },
      select: { userId: true },
    });
    const studentIds = studentProfiles.map((profile) => profile.userId);
    if (studentIds.length) {
      const dueDateLabel = new Intl.DateTimeFormat("id-ID", {
        dateStyle: "full",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      }).format(dueDate);
      await createInAppNotifications(prisma, {
        recipientIds: studentIds,
        type: "ASSIGNMENT_NEW",
        title: `Tugas baru: ${row.title}`,
        message: `Kumpulkan paling lambat ${dueDateLabel}.`,
        data: {
          assignmentId: row.id,
          subjectId: row.subjectId,
          dueDate: row.dueDate.toISOString(),
        },
        triggeredById: auth.userId,
      });

      const isDueSoon = row.dueDate.getTime() - Date.now() <= 48 * 60 * 60 * 1000;
      if (isDueSoon) {
        await createInAppNotifications(prisma, {
          recipientIds: studentIds,
          type: "ASSIGNMENT_DEADLINE",
          title: `Segera dikumpulkan: ${row.title}`,
          message: `Batasnya ${dueDateLabel}.`,
          data: {
            assignmentId: row.id,
            subjectId: row.subjectId,
            dueDate: row.dueDate.toISOString(),
          },
          triggeredById: auth.userId,
        });
      }
    }
  }

  return jsonOk(row, { status: 201 });
}
