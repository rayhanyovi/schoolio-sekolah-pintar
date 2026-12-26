import { jsonError, jsonOk } from "@/lib/api";
import { openForum, toggleVote } from "@/lib/forum-access";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  const existing = await prisma.forumReply.findFirst({
    where: { id, thread: forum.visible },
    select: { id: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Balasan tidak ditemukan", 404);
  return jsonOk({ id, ...(await toggleVote(forum.userId, { replyId: id })) });
}
