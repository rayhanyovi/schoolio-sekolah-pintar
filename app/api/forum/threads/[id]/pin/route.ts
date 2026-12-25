import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBodyAllowEmpty,
  requireAuth,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  if (auth.role === ROLES.PARENT) {
    return jsonError("FORBIDDEN", "Parent tidak memiliki akses ke forum", 403);
  }
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedRequestBody = await parseJsonRecordBodyAllowEmpty(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const existing = await prisma.forumThread.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { isPinned: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Thread not found", 404);
  const next =
    typeof body?.value === "boolean"
      ? body.value
      : !existing.isPinned;

  const row = await prisma.forumThread.update({
    where: { id: routeParams.id },
    data: { isPinned: next },
  });

  return jsonOk(row);
}
