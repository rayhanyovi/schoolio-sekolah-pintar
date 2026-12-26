import { NextRequest } from "next/server";
import { isMockEnabled, jsonError, jsonOk, parseJsonRecordBody } from "@/lib/api";
import { cleanText, MAX_CONTENT, openForum, threadNotFound } from "@/lib/forum-access";
import { mockReplies } from "@/lib/mockData";
import { createInAppNotifications } from "@/lib/notification-service";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  if (isMockEnabled()) {
    return jsonOk(mockReplies.filter((row) => row.threadId === id));
  }

  const rows = await prisma.forumReply.findMany({
    where: { threadId: id, thread: forum.visible },
    include: { author: true, votes: { where: { userId: forum.userId } } },
    orderBy: { createdAt: "asc" },
  });
  return jsonOk(
    rows.map(({ author, votes, ...row }) => ({
      ...row,
      authorName: author.name,
      upvoted: votes.length > 0,
    }))
  );
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  const thread = await prisma.forumThread.findFirst({
    where: { id, ...forum.visible },
    select: { status: true, title: true, authorId: true },
  });
  if (!thread) return threadNotFound();
  if (thread.status === "LOCKED" && !forum.isModerator) {
    return jsonError("FORBIDDEN", "Diskusi ini sedang dikunci", 403);
  }

  const body = await parseJsonRecordBody(request);
  if (body instanceof Response) return body;
  const content = cleanText(body.content, MAX_CONTENT);
  if (!content) {
    return jsonError("VALIDATION_ERROR", "Balasan kosong atau terlalu panjang");
  }

  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.forumReply.create({
      data: { threadId: id, content, authorId: forum.userId, authorRole: forum.role },
      include: { author: true },
    });
    await tx.forumThread.update({
      where: { id },
      data: { replyCount: { increment: 1 } },
    });
    return created;
  });
  if (thread.authorId !== forum.userId) {
    await createInAppNotifications(prisma, {
      recipientIds: [thread.authorId],
      type: "SYSTEM",
      title: "Diskusimu dibalas",
      message: `${row.author.name} membalas "${thread.title}".`,
      data: { threadId: id },
      triggeredById: forum.userId,
    });
  }

  const { author, ...reply } = row;
  return jsonOk({ ...reply, authorName: author.name }, { status: 201 });
}
