import { NextRequest } from "next/server";
import { findNoteProblem, mayManageNote } from "@/lib/note-policy";
import { prisma } from "@/lib/prisma";
import {
  isMockEnabled,
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { mockNotes } from "@/lib/mockData";
import { rejectForeignReferences } from "@/lib/school-scope";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  if (isMockEnabled()) {
    const item = mockNotes.find((row) => row.id === routeParams.id);
    if (!item) return jsonError("NOT_FOUND", "Catatan tidak ditemukan", 404);
    return jsonOk(item);
  }

  const row = await prisma.note.findFirst({
    where: { id: routeParams.id, author: { schoolId } },
    include: { subject: true, class: true, author: true },
  });
  if (!row) return jsonError("NOT_FOUND", "Catatan tidak ditemukan", 404);

  const isAuthor = row.authorId === auth.userId;
  if (!isAuthor) {
    if (row.visibility !== "CLASS") {
      return jsonError("FORBIDDEN", "Kamu tidak bisa mengakses catatan ini", 403);
    }
    if (auth.role === ROLES.STUDENT) {
      const profile = await prisma.studentProfile.findUnique({
        where: { userId: auth.userId },
        select: { classId: true },
      });
      if (!profile?.classId || profile.classId !== row.classId) {
        return jsonError("FORBIDDEN", "Kamu tidak bisa mengakses catatan ini", 403);
      }
    }
  }

  const data = {
    id: row.id,
    title: row.title,
    content: row.content,
    subjectId: row.subjectId ?? undefined,
    subjectName: row.subject?.name ?? undefined,
    classId: row.classId ?? undefined,
    className: row.class?.name ?? undefined,
    authorId: row.authorId,
    authorName: row.author.name,
    visibility: row.visibility,
    isPinned: row.isPinned,
    color: row.color ?? "",
    tags: row.tags,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };

  return jsonOk(data);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const existing = await prisma.note.findFirst({
    where: { id: routeParams.id, author: { schoolId } },
    select: { authorId: true, visibility: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Catatan tidak ditemukan", 404);
  if (!mayManageNote(auth, existing)) {
    return jsonError("FORBIDDEN", "Kamu tidak bisa mengubah catatan ini", 403);
  }

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const problem = findNoteProblem(auth.role, body);
  if (problem) return problem;
  const referenceError = await rejectForeignReferences(schoolId, {
    subjectIds: [body.subjectId],
    classIds: [body.classId],
  });
  if (referenceError) return referenceError;

  const row = await prisma.note.update({
    where: { id: routeParams.id },
    data: {
      title: body.title,
      content: body.content,
      subjectId: body.subjectId,
      classId: body.classId,
      visibility: body.visibility,
      isPinned: body.isPinned,
      color: body.color,
      tags: body.tags,
    },
  });
  return jsonOk(row);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const existing = await prisma.note.findFirst({
    where: { id: routeParams.id, author: { schoolId } },
    select: { authorId: true, visibility: true },
  });
  if (!existing) return jsonError("NOT_FOUND", "Catatan tidak ditemukan", 404);
  if (!mayManageNote(auth, existing)) {
    return jsonError("FORBIDDEN", "Kamu tidak bisa menghapus catatan ini", 403);
  }

  await prisma.note.delete({ where: { id: routeParams.id } });
  return jsonOk({ id: routeParams.id });
}
