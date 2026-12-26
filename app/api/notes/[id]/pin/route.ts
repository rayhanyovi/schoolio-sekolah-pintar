import { mayManageNote } from "@/lib/note-policy";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBodyAllowEmpty,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedRequestBody = await parseJsonRecordBodyAllowEmpty(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const existing = await prisma.note.findFirst({
    where: { id: routeParams.id, author: { schoolId } },
    select: { isPinned: true, authorId: true, visibility: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Catatan tidak ditemukan", 404);
  if (!mayManageNote(auth, existing)) {
    return jsonError("FORBIDDEN", "Anda tidak bisa pin catatan ini", 403);
  }
  const next =
    typeof body?.value === "boolean"
      ? body.value
      : !(existing?.isPinned ?? false);

  const row = await prisma.note.update({
    where: { id: routeParams.id },
    data: { isPinned: next },
  });

  return jsonOk(row);
}
