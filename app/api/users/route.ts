import { NextRequest } from "next/server";
import { Gender, Prisma, Role, StudentLifecycleStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isEmail } from "@/lib/email";
import { hashPassword } from "@/lib/password";
import { normalizeCredentialIdentifier } from "@/lib/auth-credential";
import { getDefaultUserPassword } from "@/lib/default-password";
import { isSaasMode } from "@/lib/app-mode";
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { resolveAcademicYearScope } from "@/lib/academic-year-scope";
import { ROLES } from "@/lib/constants";

const STUDENT_LIFECYCLE_VALUES: StudentLifecycleStatus[] = [
  "ACTIVE",
  "INACTIVE",
  "GRADUATED",
  "TRANSFERRED_OUT",
];

const toStudentLifecycleStatus = (
  value: unknown
): StudentLifecycleStatus | null => {
  if (typeof value !== "string") return null;
  const normalized = value.toUpperCase();
  return STUDENT_LIFECYCLE_VALUES.includes(normalized as StudentLifecycleStatus)
    ? (normalized as StudentLifecycleStatus)
    : null;
};

const createUserSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi"),
  role: z.enum(["ADMIN", "TEACHER", "STUDENT", "PARENT"]),
  email: z.string().trim().optional().nullable(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  bio: z.string().optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  birthDate: z.string().optional().nullable(),
  classId: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  studentLifecycleStatus: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { searchParams } = new URL(request.url);
  const role = searchParams.get("role");
  const classId = searchParams.get("classId");
  const q = searchParams.get("q")?.toLowerCase() ?? "";
  const includeInactive = searchParams.get("includeInactive") === "true";
  const requestedStudentStatus = searchParams.get("studentLifecycleStatus");

  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;

  const studentStatus = requestedStudentStatus
    ? toStudentLifecycleStatus(requestedStudentStatus)
    : null;
  if (requestedStudentStatus && !studentStatus) {
    return jsonError(
      "VALIDATION_ERROR",
      "studentLifecycleStatus tidak valid",
      400
    );
  }

  const where: Prisma.UserWhereInput = { schoolId };
  if (role && !(role in Role)) {
    return jsonError("VALIDATION_ERROR", "Peran tidak valid", 400);
  }
  if (role) where.role = role as Role;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
    ];
  }

  const isStudentScopedQuery = role === "STUDENT" || Boolean(classId);
  if (isStudentScopedQuery) {
    if (!includeAllAcademicYears && !academicYearId) {
      return jsonOk([]);
    }
    const studentProfileWhere: Prisma.StudentProfileWhereInput = {};
    if (classId) {
      studentProfileWhere.classId = classId;
    }
    if (academicYearId) {
      studentProfileWhere.class = { academicYearId, schoolId };
    }
    if (studentStatus) {
      studentProfileWhere.status = studentStatus;
    } else if (!includeInactive) {
      studentProfileWhere.status = "ACTIVE";
    }
    where.studentProfile = studentProfileWhere;
  }

  const rows = await prisma.user.findMany({
    where,
    include: { studentProfile: true, teacherProfile: true, parentProfile: true },
    orderBy: { name: "asc" },
  });

  return jsonOk(rows);
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedBody = await parseJsonBody(request, createUserSchema);
  if (parsedBody instanceof Response) return parsedBody;
  const body = parsedBody;
  const selfHostMode = !isSaasMode();
  const credentialIdentifier = body.email
    ? normalizeCredentialIdentifier(body.email)
    : "";

  if (credentialIdentifier && !isEmail(credentialIdentifier)) {
    return jsonError("VALIDATION_ERROR", "Alamat emailnya belum benar", 400);
  }
  if (body.gender && !(body.gender in Gender)) {
    return jsonError("VALIDATION_ERROR", "Jenis kelamin tidak valid", 400);
  }

  if (selfHostMode && !credentialIdentifier) {
    return jsonError(
      "VALIDATION_ERROR",
      "Email wajib diisi agar akun bisa login di mode self-host",
      400
    );
  }

  const defaultPassword = selfHostMode ? getDefaultUserPassword() : null;
  const defaultPasswordHash = selfHostMode
    ? await hashPassword(defaultPassword!)
    : null;

  const studentLifecycleStatus =
    body.studentLifecycleStatus === undefined ||
    body.studentLifecycleStatus === null ||
    body.studentLifecycleStatus === ""
      ? "ACTIVE"
      : toStudentLifecycleStatus(body.studentLifecycleStatus);
  if (
    body.role === "STUDENT" &&
    body.studentLifecycleStatus !== undefined &&
    !studentLifecycleStatus
  ) {
    return jsonError(
      "VALIDATION_ERROR",
      "studentLifecycleStatus tidak valid",
      400
    );
  }

  try {
    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: body.name,
          email: body.email || null,
          role: body.role,
          schoolId,
          phone: body.phone ?? null,
          address: body.address ?? null,
          bio: body.bio ?? null,
          avatarUrl: body.avatarUrl ?? null,
          birthDate: body.birthDate ? new Date(body.birthDate) : null,
          // Peran ditentukan admin, jadi tidak ditanyakan lagi saat login pertama.
          roleSelectedAt: new Date(),
        },
      });

      if (selfHostMode) {
        const existingCredential = await tx.authCredential.findUnique({
          where: { identifier: credentialIdentifier },
          select: { id: true },
        });
        if (existingCredential) {
          throw new Error("CONFLICT_IDENTIFIER");
        }

        await tx.authCredential.create({
          data: {
            userId: created.id,
            identifier: credentialIdentifier,
            passwordHash: defaultPasswordHash!.passwordHash,
            passwordSalt: defaultPasswordHash!.passwordSalt,
            mustChangePassword: true,
            isDefaultPassword: true,
          },
        });
      }

      if (body.role === "STUDENT") {
        const targetClassId = body.classId ?? null;
        if (targetClassId) {
          const existingClass = await tx.class.findFirst({
            where: { id: targetClassId, schoolId },
            select: { id: true },
          });
          if (!existingClass) {
            throw new Error("FORBIDDEN_CLASS");
          }
        }

        await tx.studentProfile.create({
          data: {
            userId: created.id,
            classId: targetClassId,
            gender: (body.gender as Gender | null | undefined) ?? null,
            status: studentLifecycleStatus ?? "ACTIVE",
          },
        });

        if (targetClassId) {
          const classRow = await tx.class.findUnique({
            where: { id: targetClassId },
            select: { academicYearId: true },
          });
          await tx.studentClassEnrollment.create({
            data: {
              studentId: created.id,
              classId: targetClassId,
              academicYearId: classRow?.academicYearId ?? null,
            },
          });
        }
      }

      if (body.role === "TEACHER") {
        await tx.teacherProfile.create({ data: { userId: created.id } });
      }

      if (body.role === "PARENT") {
        await tx.parentProfile.create({ data: { userId: created.id } });
      }

      await recordAudit(
        auth,
        {
          action: "USER_CREATED",
          entityType: "User",
          entityId: created.id,
          beforeData: null,
          afterData: {
            id: created.id,
            name: created.name,
            email: created.email,
            role: created.role,
          },
        },
        tx
      );

      return {
        ...created,
        credentialProvisioned: selfHostMode,
      };
    });

    return jsonOk(row, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "CONFLICT_IDENTIFIER") {
      return jsonError("CONFLICT", "Email sudah dipakai akun lain", 409);
    }
    if (error instanceof Error && error.message === "FORBIDDEN_CLASS") {
      return jsonError("FORBIDDEN", "Kelas tidak valid untuk sekolah ini", 403);
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return jsonError("CONFLICT", "Email sudah dipakai akun lain", 409);
    }
    throw error;
  }
}

