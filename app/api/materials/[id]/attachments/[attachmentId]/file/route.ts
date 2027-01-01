import { NextRequest } from "next/server";
import {
  jsonError,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { canReadMaterial } from "@/lib/authz";
import { ROLES } from "@/lib/constants";
import { sendStoredFile } from "@/lib/file-response";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string; attachmentId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { id, attachmentId } = await params;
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

  const attachment = await prisma.materialAttachment.findFirst({
    where: {
      id: attachmentId,
      materialId: id,
      material: { subject: { schoolId } },
    },
    include: {
      material: { select: { teacherId: true, classId: true } },
      // Kunci berkas diambil dari unggahannya. `storageKey` milik lampiran
      // bisa diisi lewat body saat materi dibuat, jadi tidak dipercaya.
      uploadIntent: { select: { storageKey: true, materialId: true } },
    },
  });
  if (!attachment) {
    return jsonError("NOT_FOUND", "Lampiran tidak ditemukan", 404);
  }
  if (!(await canReadMaterial(auth, attachment.material))) {
    return jsonError("FORBIDDEN", "Kamu tidak memiliki akses ke materi ini", 403);
  }
  if (attachment.scanStatus === "INFECTED") {
    return jsonError("CONFLICT", "Berkas ini ditandai berbahaya", 409);
  }

  return sendStoredFile({
    storageKey:
      attachment.uploadIntent?.materialId === id
        ? attachment.uploadIntent.storageKey
        : null,
    fileName: attachment.fileName,
    fileType: attachment.fileType,
  });
}
