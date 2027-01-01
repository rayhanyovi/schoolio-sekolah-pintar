import { describe, expect, it } from "vitest";
import { findNoteProblem, mayManageNote } from "@/lib/note-policy";

const status = (role: "ADMIN" | "TEACHER" | "STUDENT", body: Record<string, unknown>) =>
  findNoteProblem(role, body)?.status;

describe("catatan", () => {
  it("catatan kelas wajib punya kelas dan tidak bisa dibuat siswa", () => {
    expect(status("TEACHER", { visibility: "CLASS" })).toBe(400);
    expect(status("TEACHER", { visibility: "CLASS", classId: "a" })).toBeUndefined();
    expect(status("STUDENT", { visibility: "CLASS", classId: "a" })).toBe(403);
    expect(status("STUDENT", { visibility: "PRIVATE" })).toBeUndefined();
    expect(status("TEACHER", { visibility: "NGACO" })).toBe(400);
  });

  it("catatan pribadi hanya diurus penulisnya, admin sekalipun tidak", () => {
    const own = { authorId: "a", visibility: "PRIVATE" };
    const shared = { authorId: "a", visibility: "CLASS" };
    expect(mayManageNote({ userId: "a", role: "TEACHER" }, own)).toBe(true);
    expect(mayManageNote({ userId: "b", role: "ADMIN" }, own)).toBe(false);
    expect(mayManageNote({ userId: "b", role: "ADMIN" }, shared)).toBe(true);
    expect(mayManageNote({ userId: "b", role: "TEACHER" }, shared)).toBe(false);
  });
});
