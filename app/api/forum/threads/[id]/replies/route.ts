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
import { mockReplies } from "@/lib/mockData";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  if (auth.role === ROLES.PARENT) {
    return jsonError("FORBIDDEN", "Parent tidak memiliki akses ke forum", 403);
  }
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  if (isMockEnabled()) {
    const data = mockReplies.filter((row) => row.threadId === routeParams.id);
    return jsonOk(data);
  }

  const rows = await prisma.forumReply.findMany({
    where: { threadId: routeParams.id, thread: { subject: { schoolId } } },
    include: { author: true },
    orderBy: { createdAt: "asc" },
  });

  const data = rows.map((row) => ({
    id: row.id,
    threadId: row.threadId,
    content: row.content,
    authorId: row.authorId,
    authorName: row.author.name,
    authorRole: row.authorRole,
    isAcceptedAnswer: row.isAcceptedAnswer,
    upvotes: row.upvotes,
    createdAt: row.createdAt,
  }));

  return jsonOk(data);
}

export async function POST(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;

  if (auth.role === ROLES.PARENT) {
    return jsonError("FORBIDDEN", "Parent tidak memiliki akses ke forum", 403);
  }
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const thread = await prisma.forumThread.findFirst({
    where: { id: routeParams.id, subject: { schoolId } },
    select: { status: true },
  });
  if (!thread) return jsonError("NOT_FOUND", "Thread not found", 404);

  const isModerator = auth.role === ROLES.ADMIN || auth.role === ROLES.TEACHER;
  if (thread.status === "LOCKED" && !isModerator) {
    return jsonError("FORBIDDEN", "Thread ini sedang dikunci", 403);
  }

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  if (!body?.content || typeof body.content !== "string") {
    return jsonError("VALIDATION_ERROR", "content is required");
  }

  const row = await prisma.forumReply.create({
    data: {
      threadId: routeParams.id,
      content: body.content,
      authorId: auth.userId,
      authorRole: auth.role,
      isAcceptedAnswer: Boolean(body.isAcceptedAnswer),
      upvotes: body.upvotes ?? 0,
    },
  });

  await prisma.forumThread.update({
    where: { id: routeParams.id },
    data: { replyCount: { increment: 1 } },
  });

  return jsonOk(row, { status: 201 });
}
