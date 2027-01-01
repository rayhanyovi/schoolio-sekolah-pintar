import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonOk, parseJsonBody } from "@/lib/api";
import { jsonAuthError, jsonUnexpectedAuthError } from "@/lib/auth-error-response";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { normalizeCredentialIdentifier } from "@/lib/auth-credential";
import {
  createSessionToken,
  sessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/server-auth";
import { ROLES } from "@/lib/constants";
import {
  hashParentInviteCode,
  normalizeParentInviteCode,
  isParentInviteExpired,
} from "@/lib/parent-invite-code";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import {
  DEMO_MODE_FORBIDDEN_MESSAGE,
  isDemoModeEnabled,
} from "@/lib/demo-mode";

const registerSchema = z.object({
  email: z.string().trim().email("email tidak valid"),
  password: z.string().min(8, "Kata sandi minimal 8 karakter"),
  confirmPassword: z.string().min(8, "Konfirmasi kata sandi minimal 8 karakter"),
  parentInviteCode: z.string().trim().optional().nullable(),
})
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak cocok",
  });

export async function POST(request: NextRequest) {
  if (isDemoModeEnabled()) {
    return jsonAuthError(
      request,
      "register",
      "FORBIDDEN",
      DEMO_MODE_FORBIDDEN_MESSAGE,
      403,
      "demo_mode_enabled"
    );
  }

  const parsedBody = await parseJsonBody(request, registerSchema);
  if (parsedBody instanceof Response) return parsedBody;
  const body = parsedBody;
  const identifier = normalizeCredentialIdentifier(body.email);

  if (!identifier) {
    return jsonAuthError(
      request,
      "register",
      "VALIDATION_ERROR",
      "email wajib diisi",
      400,
      "missing_identifier",
      { field: "email" }
    );
  }
  const rateLimitError = enforceRateLimit(
    request,
    RATE_LIMIT_POLICIES.authRegister,
    identifier
  );
  if (rateLimitError) return rateLimitError;

  try {
    const existingCredential = await prisma.authCredential.findUnique({
      where: { identifier },
      select: { id: true },
    });
    if (existingCredential) {
      return jsonAuthError(
        request,
        "register",
        "CONFLICT",
        "Email ini sudah terdaftar",
        409,
        "identifier_already_registered",
        { field: "email" }
      );
    }

    const rawParentInviteCode = body.parentInviteCode?.trim() ?? "";
    const hasParentInviteCode = rawParentInviteCode.length > 0;
    const passwordResult = await hashPassword(body.password);
    const created = await prisma.$transaction(async (tx) => {
      if (hasParentInviteCode) {
        const normalizedCode = normalizeParentInviteCode(rawParentInviteCode);
        if (!normalizedCode) {
          return null;
        }

        const parentInvite = await tx.parentInvite.findFirst({
          where: {
            codeHash: hashParentInviteCode(normalizedCode),
            isActive: true,
            redeemedAt: null,
          },
          select: {
            id: true,
            expiresAt: true,
            schoolId: true,
            student: {
              select: {
                id: true,
                name: true,
                role: true,
                schoolId: true,
              },
            },
          },
        });
        if (!parentInvite || isParentInviteExpired(parentInvite.expiresAt)) {
          return null;
        }
        if (
          parentInvite.student.role !== ROLES.STUDENT ||
          !parentInvite.schoolId ||
          parentInvite.student.schoolId !== parentInvite.schoolId
        ) {
          return null;
        }

        const user = await tx.user.create({
          data: {
            name: "",
            role: ROLES.PARENT,
            roleSelectedAt: new Date(),
            email: identifier,
            schoolId: parentInvite.schoolId,
          },
          select: {
            id: true,
            name: true,
            role: true,
            onboardingCompletedAt: true,
            schoolId: true,
          },
        });

        await tx.authCredential.create({
          data: {
            userId: user.id,
            identifier,
            passwordHash: passwordResult.passwordHash,
            passwordSalt: passwordResult.passwordSalt,
          },
        });

        await tx.parentProfile.create({
          data: {
            userId: user.id,
          },
        });

        await tx.parentStudent.create({
          data: {
            parentId: user.id,
            studentId: parentInvite.student.id,
          },
        });

        await tx.parentInvite.update({
          where: { id: parentInvite.id },
          data: {
            isActive: false,
            redeemedAt: new Date(),
            redeemedByUserId: user.id,
          },
        });

        return user;
      }

      const user = await tx.user.create({
        data: {
          name: "",
          role: ROLES.STUDENT,
          roleSelectedAt: null,
          email: identifier,
          schoolId: null,
        },
        select: {
          id: true,
          name: true,
          role: true,
          onboardingCompletedAt: true,
          schoolId: true,
        },
      });

      await tx.authCredential.create({
        data: {
          userId: user.id,
          identifier,
          passwordHash: passwordResult.passwordHash,
          passwordSalt: passwordResult.passwordSalt,
        },
      });

      return user;
    });
    if (!created) {
      return jsonAuthError(
        request,
        "register",
        "FORBIDDEN",
        "Kode undangan orang tua tidak valid",
        403,
        "parent_invite_invalid_or_expired"
      );
    }

    const onboardingCompleted = Boolean(created.onboardingCompletedAt);
    const roleSelectionRequired =
      created.role !== ROLES.PARENT && !created.onboardingCompletedAt;

    const token = await createSessionToken({
      userId: created.id,
      name: created.name,
      role: created.role,
      canUseDebugPanel: false,
      onboardingCompleted,
      schoolId: created.schoolId ?? null,
      mustChangePassword: false,
    });

    const response = jsonOk(
      {
        user: {
          id: created.id,
          name: created.name,
          role: created.role,
        },
        canUseDebugPanel: false,
        onboardingCompleted,
        roleSelectionRequired,
        mustChangePassword: false,
      },
      { status: 201 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions);
    return response;
  } catch (error) {
    return jsonUnexpectedAuthError(request, "register", error, {
      uniqueConflictMessage: "Email ini sudah terdaftar",
    });
  }
}
