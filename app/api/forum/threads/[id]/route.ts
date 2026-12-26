import { NextRequest } from "next/server";
import { isMockEnabled, jsonError, jsonOk, parseJsonRecordBody } from "@/lib/api";
import {
  cleanText,
  MAX_CONTENT,
  MAX_TITLE,
  openForum,
  threadNotFound,
} from "@/lib/forum-access";
import { mockThreads } from "@/lib/mockData";
import { prisma } from "@/lib/prisma";
import { removeThread } from "@/lib/removal";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  if (isMockEnabled()) {
    const item = mockThreads.find((row) => row.id === id);
    return item ? jsonOk(item) : threadNotFound();
  }

  const found = await prisma.forumThread.findFirst({
    where: { id, ...forum.visible },
    include: {
      subject: true,
      author: true,
      class: true,
      votes: { where: { userId: forum.userId } },
    },
  });
  if (!found) return threadNotFound();
  const { subject, author, class: group, votes, ...row } = found;
  return jsonOk({
    ...row,
    subjectName: subject.name,
    className: group?.name,
    authorName: author.name,
    upvoted: votes.length > 0,
  });
}

/** Hanya penulisnya yang bisa mengubah tulisannya. */
export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  const existing = await prisma.forumThread.findFirst({
    where: { id, ...forum.visible },
    select: { authorId: true, status: true },
  });
  if (!existing) return threadNotFound();
  if (existing.authorId !== forum.userId) {
    return jsonError("FORBIDDEN", "Hanya penulisnya yang bisa mengubah diskusi ini", 403);
  }
  if (existing.status === "LOCKED" && !forum.isModerator) {
    return jsonError("FORBIDDEN", "Diskusi ini sedang dikunci", 403);
  }

  const body = await parseJsonRecordBody(request);
  if (body instanceof Response) return body;
  const title = body.title === undefined ? undefined : cleanText(body.title, MAX_TITLE);
  const content =
    body.content === undefined ? undefined : cleanText(body.content, MAX_CONTENT);
  if (title === null || content === null || (!title && !content)) {
    return jsonError("VALIDATION_ERROR", "Judul dan isi diskusi tidak boleh kosong");
  }
  return jsonOk(
    await prisma.forumThread.update({ where: { id }, data: { title, content } })
  );
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  const existing = await prisma.forumThread.findFirst({
    where: { id, ...forum.visible },
    select: { authorId: true },
  });
  if (!existing) return threadNotFound();
  if (existing.authorId !== forum.userId && !forum.isModerator) {
    return jsonError("FORBIDDEN", "Anda tidak bisa menghapus diskusi ini", 403);
  }

  const refused = await removeThread(id);
  if (refused) return refused;
  return jsonOk({ id });
}
