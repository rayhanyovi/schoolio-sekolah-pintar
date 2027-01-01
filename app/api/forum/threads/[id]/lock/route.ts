import { jsonError, jsonOk, parseJsonRecordBodyAllowEmpty } from "@/lib/api";
import { openForum, threadNotFound } from "@/lib/forum-access";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  const existing = await prisma.forumThread.findFirst({
    where: { id, ...forum.visible },
    select: { status: true, replies: { where: { isAcceptedAnswer: true } } },
  });
  if (!existing) return threadNotFound();
  if (!forum.isModerator) {
    return jsonError("FORBIDDEN", "Hanya guru yang bisa mengunci diskusi", 403);
  }
  const body = await parseJsonRecordBodyAllowEmpty(request);
  if (body instanceof Response) return body;
  const lock =
    typeof body?.value === "boolean" ? body.value : existing.status !== "LOCKED";

  return jsonOk(
    await prisma.forumThread.update({
      where: { id },
      data: {
        status: lock ? "LOCKED" : existing.replies.length ? "RESOLVED" : "OPEN",
      },
    })
  );
}
