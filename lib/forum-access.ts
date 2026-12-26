import type { Prisma } from "@prisma/client";
import { jsonError, requireAuth, requireSchoolContext } from "@/lib/api";
import { getStudentClassId } from "@/lib/authz";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const MAX_TITLE = 200;
export const MAX_CONTENT = 10_000;

/** Siapa yang membuka forum, dan diskusi mana yang boleh dilihatnya. */
export const openForum = async (request: Request) => {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  if (auth.role === ROLES.PARENT) {
    return jsonError("FORBIDDEN", "Orang tua tidak memiliki akses ke forum", 403);
  }
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const visible: Prisma.ForumThreadWhereInput = { subject: { schoolId } };
  if (auth.role === ROLES.STUDENT) {
    // Diskusi untuk satu kelas hanya untuk siswa kelas itu.
    const classId = await getStudentClassId(auth.userId);
    visible.AND = [
      { OR: classId ? [{ classId: null }, { classId }] : [{ classId: null }] },
    ];
  }
  return {
    userId: auth.userId,
    role: auth.role,
    schoolId,
    visible,
    isModerator: auth.role === ROLES.ADMIN || auth.role === ROLES.TEACHER,
  };
};

/** Teks yang sudah dirapikan, atau `null` kalau kosong atau terlalu panjang. */
export const cleanText = (value: unknown, max: number) => {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text.length <= max ? text : null;
};

export const threadNotFound = () =>
  jsonError("NOT_FOUND", "Diskusi tidak ditemukan", 404);

/** Suka, atau batal suka kalau sudah. Satu orang satu suka. */
export const toggleVote = (
  userId: string,
  target: { threadId: string } | { replyId: string }
) =>
  prisma.$transaction(async (tx) => {
    const where = { userId, ...target };
    const removed = await tx.forumVote.deleteMany({ where });
    const upvoted = removed.count === 0;
    if (upvoted) await tx.forumVote.create({ data: where });
    const data = { upvotes: { increment: upvoted ? 1 : -1 } };
    const { upvotes } =
      "threadId" in target
        ? await tx.forumThread.update({ where: { id: target.threadId }, data })
        : await tx.forumReply.update({ where: { id: target.replyId }, data });
    return { upvotes, upvoted };
  });
