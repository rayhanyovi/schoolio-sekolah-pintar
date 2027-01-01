import { NextRequest } from "next/server";
import type { Prisma, ThreadStatus } from "@prisma/client";
import { isMockEnabled, jsonError, jsonOk, parseJsonRecordBody } from "@/lib/api";
import { getStudentClassId } from "@/lib/authz";
import { ROLES, THREAD_STATUS } from "@/lib/constants";
import { cleanText, MAX_CONTENT, MAX_TITLE, openForum } from "@/lib/forum-access";
import { mockThreads } from "@/lib/mockData";
import { prisma } from "@/lib/prisma";
import { rejectForeignReferences } from "@/lib/school-scope";

export async function GET(request: NextRequest) {
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const status = searchParams.get("status");
  const q = searchParams.get("q")?.toLowerCase() ?? "";

  if (isMockEnabled()) {
    return jsonOk(
      mockThreads.filter(
        (item) =>
          (!subjectId || item.subjectId === subjectId) &&
          (!status || item.status === status) &&
          (!q || `${item.title}\n${item.content}`.toLowerCase().includes(q))
      )
    );
  }

  const where: Prisma.ForumThreadWhereInput = { ...forum.visible };
  if (subjectId) where.subjectId = subjectId;
  if (status && Object.hasOwn(THREAD_STATUS, status)) {
    where.status = status as ThreadStatus;
  }
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { content: { contains: q, mode: "insensitive" } },
    ];
  }

  const rows = await prisma.forumThread.findMany({
    where,
    include: {
      subject: true,
      author: true,
      class: true,
      votes: { where: { userId: forum.userId } },
    },
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
  });

  return jsonOk(
    rows.map(({ subject, author, class: group, votes, ...row }) => ({
      ...row,
      subjectName: subject.name,
      className: group?.name,
      authorName: author.name,
      upvoted: votes.length > 0,
    }))
  );
}

export async function POST(request: NextRequest) {
  const forum = await openForum(request);
  if (forum instanceof Response) return forum;

  const body = await parseJsonRecordBody(request);
  if (body instanceof Response) return body;
  const title = cleanText(body.title, MAX_TITLE);
  const content = cleanText(body.content, MAX_CONTENT);
  if (!title || !content || !body.subjectId) {
    return jsonError("VALIDATION_ERROR", "Isi judul, isi diskusi, dan mata pelajaran");
  }

  const referenceError = await rejectForeignReferences(forum.schoolId, {
    subjectIds: [body.subjectId],
    classIds: [body.classId],
  });
  if (referenceError) return referenceError;
  if (
    forum.role === ROLES.STUDENT &&
    body.classId &&
    body.classId !== (await getStudentClassId(forum.userId))
  ) {
    return jsonError("FORBIDDEN", "Diskusi hanya bisa dibuat untuk kelas sendiri", 403);
  }

  const row = await prisma.forumThread.create({
    data: {
      title,
      content,
      subjectId: body.subjectId,
      classId: body.classId || null,
      authorId: forum.userId,
      authorRole: forum.role,
    },
  });
  return jsonOk(row, { status: 201 });
}
