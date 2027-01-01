import { jsonOk } from "@/lib/api";
import { openForum, threadNotFound, toggleVote } from "@/lib/forum-access";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  const existing = await prisma.forumThread.findFirst({
    where: { id, ...forum.visible },
    select: { id: true },
  });
  if (!existing) return threadNotFound();
  return jsonOk({ id, ...(await toggleVote(forum.userId, { threadId: id })) });
}
