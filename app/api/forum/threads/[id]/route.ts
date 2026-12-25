import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  isMockEnabled,
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { mockThreads } from "@/lib/mockData";

type Params = { params: Promise<{ id: string }> };

const guardForumAccess = async (request: NextRequest) => {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  if (auth.role === ROLES.PARENT) {
    return jsonError("FORBIDDEN", "Parent tidak memiliki akses ke forum", 403);
  }
  return requireSchoolContext(auth);
};

export async function GET(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const schoolId = await guardForumAccess(request);
  if (schoolId instanceof Response) return schoolId;

  if (isMockEnabled()) {
    const item = mockThreads.find((row) => row.id === routeParams.id);
    if (!item) return jsonError("NOT_FOUND", "Thread not found", 404);
    return jsonOk(item);
  }

  const row = await prisma.forumThread.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    include: { subject: true, author: true, class: true },
  });
  if (!row) return jsonError("NOT_FOUND", "Thread not found", 404);

  const data = {
    id: row.id,
    title: row.title,
    content: row.content,
    subjectId: row.subjectId,
    subjectName: row.subject.name,
    classId: row.classId ?? undefined,
    authorId: row.authorId,
    authorName: row.author.name,
    authorRole: row.authorRole,
    status: row.status,
    isPinned: row.isPinned,
    replyCount: row.replyCount,
    upvotes: row.upvotes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };

  return jsonOk(data);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const schoolId = await guardForumAccess(request);
  if (schoolId instanceof Response) return schoolId;

  const existing = await prisma.forumThread.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { id: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Thread not found", 404);

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const row = await prisma.forumThread.update({
    where: { id: routeParams.id },
    data: {
      title: body.title,
      content: body.content,
      status: body.status,
      isPinned: body.isPinned,
      upvotes: body.upvotes,
    },
  });
  return jsonOk(row);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const schoolId = await guardForumAccess(request);
  if (schoolId instanceof Response) return schoolId;

  const existing = await prisma.forumThread.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { id: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Thread not found", 404);

  await prisma.forumThread.delete({ where: { id: routeParams.id } });
  return jsonOk({ id: routeParams.id });
}
