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

  const existing = await prisma.forumThread.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { id: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Thread not found", 404);

  const parsedRequestBody = await parseJsonRecordBodyAllowEmpty(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const delta = Number(body?.delta ?? 1);

  const row = await prisma.forumThread.update({
    where: { id: routeParams.id },
    data: { upvotes: { increment: Number.isFinite(delta) ? delta : 1 } },
  });

  return jsonOk(row);
}
