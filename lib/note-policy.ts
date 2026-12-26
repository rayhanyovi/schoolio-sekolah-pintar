import { jsonError } from "@/lib/api";
import { NOTE_VISIBILITY, ROLES, type Role } from "@/lib/constants";

/** Catatan kelas harus punya kelas; tanpa itu tidak ada siswa yang melihatnya. */
export const findNoteProblem = (role: Role, body: Record<string, unknown>) => {
  const { visibility } = body;
  if (visibility === undefined) return null;
  if (typeof visibility !== "string" || !(visibility in NOTE_VISIBILITY)) {
    return jsonError("VALIDATION_ERROR", "Pilihan pembaca tidak valid", 400);
  }
  if (visibility !== "CLASS") return null;
  if (role === ROLES.STUDENT) {
    return jsonError("FORBIDDEN", "Catatan kelas hanya bisa dibuat guru", 403);
  }
  return body.classId
    ? null
    : jsonError("VALIDATION_ERROR", "Pilih kelas yang bisa membacanya", 400);
};

/** Catatan pribadi hanya milik penulisnya; admin hanya mengurus catatan kelas. */
export const mayManageNote = (
  user: { userId: string; role: string },
  note: { authorId: string; visibility: string },
) =>
  note.authorId === user.userId ||
  (user.role === ROLES.ADMIN && note.visibility === "CLASS");
