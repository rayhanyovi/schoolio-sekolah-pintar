import { NextRequest } from "next/server";
import { jsonError, jsonOk, parseJsonRecordBody } from "@/lib/api";
import { cleanText, MAX_CONTENT, openForum } from "@/lib/forum-access";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

const findReply = async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;
  const reply = await prisma.forumReply.findFirst({
    where: { id, thread: forum.visible },
    include: { thread: { select: { id: true, status: true, authorId: true } } },
  });
  if (!reply) return jsonError("NOT_FOUND", "Balasan tidak ditemukan", 404);
  if (reply.thread.status === "LOCKED" && !forum.isModerator) {
    return jsonError("FORBIDDEN", "Diskusi ini sedang dikunci", 403);
  }
  return { forum, reply, isOwn: reply.authorId === forum.userId };
};

/**
 * Tulisan diubah oleh penulisnya. Jawaban terbaik dipilih oleh yang bertanya
 * atau guru; satu diskusi hanya punya satu.
 */
export async function PATCH(request: NextRequest, context: Params) {
  const found = await findReply(request, context);
  if (found instanceof Response) return found;
  const { forum, reply, isOwn } = found;

  const body = await parseJsonRecordBody(request);
  if (body instanceof Response) return body;

  if (typeof body.isAcceptedAnswer === "boolean") {
    if (!forum.isModerator && reply.thread.authorId !== forum.userId) {
      return jsonError(
        "FORBIDDEN",
        "Hanya yang bertanya atau guru yang bisa memilih jawaban terbaik",
        403
      );
    }
    const accepted = body.isAcceptedAnswer;
    return jsonOk(
      await prisma.$transaction(async (tx) => {
        await tx.forumReply.updateMany({
          where: { threadId: reply.threadId, isAcceptedAnswer: true },
          data: { isAcceptedAnswer: false },
        });
        if (reply.thread.status !== "LOCKED") {
          await tx.forumThread.update({
            where: { id: reply.threadId },
            data: { status: accepted ? "RESOLVED" : "OPEN" },
          });
        }
        return tx.forumReply.update({
          where: { id: reply.id },
          data: { isAcceptedAnswer: accepted },
        });
      })
    );
  }

  if (!isOwn) {
    return jsonError("FORBIDDEN", "Hanya penulisnya yang bisa mengubah balasan ini", 403);
  }
  const content = cleanText(body.content, MAX_CONTENT);
  if (!content) {
    return jsonError("VALIDATION_ERROR", "Balasan kosong atau terlalu panjang");
  }
  return jsonOk(
    await prisma.forumReply.update({ where: { id: reply.id }, data: { content } })
  );
}

export async function DELETE(request: NextRequest, context: Params) {
  const found = await findReply(request, context);
  if (found instanceof Response) return found;
  const { forum, reply, isOwn } = found;
  if (!isOwn && !forum.isModerator) {
    return jsonError("FORBIDDEN", "Anda tidak bisa menghapus balasan ini", 403);
  }

  await prisma.$transaction(async (tx) => {
    await tx.forumReply.delete({ where: { id: reply.id } });
    await tx.forumThread.update({
      where: { id: reply.threadId },
      data: {
        replyCount: { increment: -1 },
        ...(reply.isAcceptedAnswer && reply.thread.status === "RESOLVED"
          ? { status: "OPEN" as const }
          : {}),
      },
    });
  });
  return jsonOk({ id: reply.id });
}
