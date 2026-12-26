import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { deleteObjects } from "@/lib/object-storage";

type Params = { params: Promise<{ id: string; attachmentId: string }> };

export async function DELETE(request: Request, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const attachment = await prisma.materialAttachment.findFirst({
    where: {
      id: routeParams.attachmentId,
      material: { subject: { schoolId } },
    },
    include: {
      material: {
        select: { teacherId: true },
      },
      uploadIntent: { select: { storageKey: true } },
    },
  });
  if (!attachment) {
    return jsonError("NOT_FOUND", "Lampiran tidak ditemukan", 404);
  }
  if (attachment.materialId !== routeParams.id) {
    return jsonError("NOT_FOUND", "Lampiran tidak ditemukan", 404);
  }
  if (
    auth.role === ROLES.TEACHER &&
    attachment.material.teacherId !== auth.userId
  ) {
    return jsonError("FORBIDDEN", "Anda tidak bisa mengubah materi ini", 403);
  }

  await prisma.$transaction(async (tx) => {
    await tx.materialAttachment.delete({ where: { id: routeParams.attachmentId } });
    await deleteObjects([attachment.uploadIntent?.storageKey], schoolId, tx);
  });
  return jsonOk({ id: routeParams.attachmentId, materialId: routeParams.id });
}
