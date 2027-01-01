import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES } from "@/lib/constants";

vi.mock("@/lib/prisma", async () => {
  const { fakePrisma } = await import("./helpers/fake-prisma");
  return { prisma: fakePrisma };
});

import * as year from "@/app/api/academic-years/[id]/route";
import * as assignment from "@/app/api/assignments/[id]/route";
import * as classes from "@/app/api/classes/[id]/route";
import * as question from "@/app/api/questions/[id]/route";
import * as subject from "@/app/api/subjects/[id]/route";
import * as user from "@/app/api/users/[id]/route";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import { db } from "./helpers/fake-prisma";
import { requestAs, seedTwoSchools } from "./helpers/two-schools";

type Route = {
  DELETE: (request: never, context: never) => Promise<Response>;
};
const del = async (route: Route, id: string) =>
  route.DELETE(
    (await requestAs(ROLES.ADMIN, "DELETE", "/x")) as never,
    { params: Promise.resolve({ id }) } as never
  );
const has = (model: string, id: string) =>
  db.rows(model).some((row) => row.id === id);

beforeEach(() => {
  resetRateLimitForTests();
  seedTwoSchools();
});

describe("menghapus data", () => {
  it("tugas dihapus bersama soal, kelas, jawaban, dan berkasnya", async () => {
    db.insert("AssignmentQuestion", {
      assignmentId: "a-assignment",
      questionId: "a-question",
      position: 1,
    });
    expect((await del(assignment, "a-assignment")).status).toBe(200);
    expect(has("Assignment", "a-assignment")).toBe(false);
    expect(
      db.rows("AssignmentSubmission").some((row) => row.assignmentId === "a-assignment")
    ).toBe(false);
    expect(has("Question", "a-question")).toBe(true);
  });

  it.each([
    ["kelas", classes, "Class", "a-class"],
    ["mata pelajaran", subject, "Subject", "a-subject"],
    ["siswa", user, "User", "a-student"],
  ] as const)("%s yang masih dipakai ditolak dengan alasannya", async (_, route, model, id) => {
    const response = await del(route as Route, id);
    expect(response.status).toBe(409);
    expect((await response.json()).error.message).toMatch(/masih punya .*\d/);
    expect(has(model, id)).toBe(true);
  });

  it("kelas dan mata pelajaran yang kosong bisa dihapus beserta kaitannya", async () => {
    db.insert("Class", { id: "kosong", schoolId: "a-school", name: "Kosong", grade: 10, section: "1" });
    db.insert("Subject", {
      id: "mapel-kosong",
      schoolId: "a-school",
      name: "Kosong",
      code: "K",
      category: "WAJIB",
      hoursPerWeek: 1,
    });
    db.insert("SubjectClass", { classId: "kosong", subjectId: "mapel-kosong" });
    db.insert("SubjectTeacher", { teacherId: "a-teacher", subjectId: "mapel-kosong" });
    expect((await del(classes, "kosong")).status).toBe(200);
    expect((await del(subject, "mapel-kosong")).status).toBe(200);
  });

  it("akun baru tanpa riwayat bisa dihapus, akun sendiri tidak", async () => {
    db.insert("User", { id: "salah-ketik", schoolId: "a-school", name: "Salah", role: "PARENT" });
    db.insert("ParentStudent", { parentId: "salah-ketik", studentId: "a-student" });
    expect((await del(user, "salah-ketik")).status).toBe(200);
    expect(has("User", "salah-ketik")).toBe(false);
    expect((await del(user, "a-admin")).status).toBe(409);
  });

  it("soal yang dipakai tugas dan tahun ajaran aktif tidak bisa dihapus", async () => {
    db.insert("AssignmentQuestion", {
      assignmentId: "a-assignment",
      questionId: "a-question",
      position: 1,
    });
    expect((await del(question, "a-question")).status).toBe(409);
    const years = db.rows("AcademicYear").filter((row) => row.schoolId === "a-school");
    years[0].isActive = true;
    expect((await del(year, String(years[0].id))).status).toBe(409);
  });
});
