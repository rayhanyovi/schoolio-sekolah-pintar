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
import { canAccessOwnUser } from "@/lib/authz";
import { recordAudit } from "@/lib/audit";
import { isEmail } from "@/lib/email";
import { followEmail } from "@/lib/auth-credential";
import { ROLES } from "@/lib/constants";
import { removeUser } from "@/lib/removal";
import { orConflict } from "@/lib/unique";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonOk(null);
  }
  if (!canAccessOwnUser(auth, id)) {
    return jsonError("FORBIDDEN", "Kamu tidak punya akses ke pengguna ini", 403);
  }

  const row = await prisma.user.findFirst({
    where: { id, schoolId },
    include: { studentProfile: true, teacherProfile: true, parentProfile: true },
  });
  return jsonOk(row);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonOk(null);
  }
  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const existing = await prisma.user.findFirst({
    where: { id, schoolId },
  });
  if (!existing) {
    return jsonError("NOT_FOUND", "Pengguna tidak ditemukan", 404);
  }

  const email =
    typeof body.email === "string" ? body.email.trim() || null : body.email;

  if (body.name !== undefined && !String(body.name ?? "").trim()) {
    return jsonError("VALIDATION_ERROR", "Nama wajib diisi", 400);
  }
  // Email lama yang janggal tidak menghalangi perubahan lain.
  if (
    body.email !== undefined &&
    (email ?? null) !== existing.email &&
    !isEmail(String(email ?? ""))
  ) {
    return jsonError("VALIDATION_ERROR", "Alamat emailnya belum benar", 400);
  }
  if (body.role !== undefined && !(body.role in ROLES)) {
    return jsonError("VALIDATION_ERROR", "Peran tidak valid", 400);
  }
  if (body.role && body.role !== existing.role && id === auth.userId) {
    return jsonError("CONFLICT", "Anda tidak bisa mengganti peran sendiri.", 409);
  }

  const row = await orConflict(() => prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: {
        name: body.name,
        email,
        role: body.role,
        phone: body.phone,
        address: body.address,
        bio: body.bio,
        avatarUrl: body.avatarUrl,
        birthDate: body.birthDate ? new Date(body.birthDate) : undefined,
      },
    });
    if (updated.email !== existing.email) {
      await followEmail(tx, id, updated.email);
    }
    const action = existing.role !== updated.role ? "USER_ROLE_CHANGED" : "USER_UPDATED";
    await recordAudit(
      auth,
      {
        action,
        entityType: "User",
        entityId: updated.id,
        beforeData: {
          name: existing.name,
          email: existing.email,
          role: existing.role,
          phone: existing.phone,
          address: existing.address,
          bio: existing.bio,
        },
        afterData: {
          name: updated.name,
          email: updated.email,
          role: updated.role,
          phone: updated.phone,
          address: updated.address,
          bio: updated.bio,
        },
      },
      tx
    );
    return updated;
  }), "Email itu sudah dipakai akun lain.");
  if (row instanceof Response) return row;
  return jsonOk(row);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonOk(null);
  }
  const existing = await prisma.user.findFirst({
    where: { id, schoolId },
  });
  if (!existing) {
    return jsonError("NOT_FOUND", "Pengguna tidak ditemukan", 404);
  }

  if (id === auth.userId) {
    return jsonError("CONFLICT", "Anda tidak bisa menghapus akun sendiri.", 409);
  }

  const refused = await removeUser(id, (tx) =>
    recordAudit(
      auth,
      {
        action: "USER_DELETED",
        entityType: "User",
        entityId: id,
        beforeData: {
          name: existing.name,
          email: existing.email,
          role: existing.role,
        },
        afterData: null,
      },
      tx
    )
  );
  if (refused) return refused;
  return jsonOk({ id });
}
