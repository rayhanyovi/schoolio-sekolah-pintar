import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES, type Role } from "@/lib/constants";

vi.mock("@/lib/prisma", async () => {
  const { fakePrisma } = await import("./helpers/fake-prisma");
  return { prisma: fakePrisma };
});

import * as weights from "@/app/api/grades/weights/route";
import * as reports from "@/app/api/grades/report-cards/route";
import * as detail from "@/app/api/grades/report-cards/[classId]/route";
import * as mine from "@/app/api/grades/report-cards/mine/route";
import { EVEN_WEIGHTS, gradeOf } from "@/lib/grading";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import { db } from "./helpers/fake-prisma";
import { requestAs, seedTwoSchools } from "./helpers/two-schools";

const call = async (
  handler: unknown,
  role: Role,
  method: "GET" | "POST" | "PATCH",
  { body, classId = "a-class", query = "" }: {
    body?: Record<string, unknown>;
    classId?: string;
    query?: string;
  } = {}
) => {
  const response = await (
    handler as (request: unknown, context: unknown) => Promise<Response>
  )(await requestAs(role, method, `/x${query}`, body), {
    params: Promise.resolve({ classId }),
  });
  return { status: response.status, body: await response.json() };
};
const row = (model: string, id: string) =>
  db.rows(model).find((item) => item.id === id)!;
const publish = () =>
  call(reports.POST, ROLES.ADMIN, "POST", { body: { classId: "a-class" } });

/** Teman sekelas yang jawabannya juga dinilai. */
const addClassmate = () => {
  db.insert("User", { ...row("User", "a-student"), id: "a-friend", name: "Teman", email: "friend@a.test" });
  db.insert("StudentProfile", { ...row("StudentProfile", "a-profile"), id: "friend-profile", userId: "a-friend" });
  db.insert("AssignmentSubmission", { ...row("AssignmentSubmission", "a-submission"), id: "friend-submission", studentId: "a-friend", grade: 41 });
};

beforeEach(() => {
  resetRateLimitForTests();
  seedTwoSchools();
  Object.assign(row("AssignmentSubmission", "a-submission"), { grade: 90, status: "GRADED" });
});

describe("hitungan nilai akhir", () => {
  it("jenis yang belum ada nilainya tidak menurunkan nilai", () => {
    const { final, averages } = gradeOf(
      [{ component: "HOMEWORK", grade: 80 }, { component: "HOMEWORK", grade: 100 }, { component: "EXAM", grade: 60 }],
      { HOMEWORK: 20, QUIZ: 40, EXAM: 40, PRACTICAL: 0 }
    );
    expect(final).toBe(70);
    expect(averages.QUIZ).toBeNull();
  });
  it("belum ada nilai bukan berarti nol", () => {
    expect(gradeOf([], EVEN_WEIGHTS).final).toBeNull();
  });
});

describe("bobot nilai", () => {
  const body = {
    classId: "a-class", subjectId: "a-subject",
    homeworkWeight: 40, quizWeight: 20, examWeight: 40, practicalWeight: 0,
  };
  it("guru mengubah bobot pelajarannya, siswa melihatnya", async () => {
    expect((await call(weights.PATCH, ROLES.TEACHER, "PATCH", { body })).status).toBe(200);
    const seen = await call(weights.GET, ROLES.STUDENT, "GET");
    expect(seen.body.data[0].homeworkWeight).toBe(40);
  });
  it("guru lain tidak bisa", async () => {
    db.rows("SubjectTeacher").splice(0);
    expect((await call(weights.PATCH, ROLES.TEACHER, "PATCH", { body })).status).toBe(403);
  });
  it("siswa tidak bisa mengubahnya", async () => {
    expect((await call(weights.PATCH, ROLES.STUDENT, "PATCH", { body })).status).toBe(403);
  });
  it("jumlahnya harus 100", async () => {
    expect((await call(weights.PATCH, ROLES.TEACHER, "PATCH", { body: { ...body, examWeight: 30 } })).status).toBe(400);
  });
});

describe("rapor", () => {
  it("siswa dan orang tua baru melihatnya setelah terbit, dan mendapat kabar", async () => {
    for (const role of [ROLES.STUDENT, ROLES.PARENT]) {
      expect((await call(mine.GET, role, "GET")).body.data).toEqual([]);
    }
    const before = db.rows("Notification").length;
    expect((await publish()).status).toBe(201);
    for (const role of [ROLES.STUDENT, ROLES.PARENT]) {
      const seen = await call(mine.GET, role, "GET");
      expect(seen.body.data).toHaveLength(1);
      expect(seen.body.data[0].card.studentId).toBe("a-student");
    }
    const told = db.rows("Notification").slice(before).map((item) => item.recipientId);
    expect(told.sort()).toEqual(["a-parent", "a-student"]);
  });

  it("tidak pernah mengirim nilai teman sekelas", async () => {
    addClassmate();
    await publish();
    for (const role of [ROLES.STUDENT, ROLES.PARENT]) {
      const seen = JSON.stringify((await call(mine.GET, role, "GET")).body);
      expect(seen).toContain("a-student");
      expect(seen).not.toContain("a-friend");
      expect((await call(mine.GET, role, "GET", { query: "?studentId=a-friend" })).status).toBe(403);
      expect((await call(detail.GET, role, "GET")).status).toBe(403);
    }
  });

  it("tugas untuk dua kelas tidak membawa siswa kelas lain", async () => {
    addClassmate();
    db.insert("Class", { ...row("Class", "a-class"), id: "other-class", name: "Lain" });
    Object.assign(row("StudentProfile", "friend-profile"), { classId: "other-class" });
    const draft = await call(detail.GET, ROLES.ADMIN, "GET");
    expect(draft.body.data.cards.map((card: { studentId: string }) => card.studentId)).toEqual(["a-student"]);
  });

  it("yang terbit tidak berubah sampai diperbarui", async () => {
    await publish();
    Object.assign(row("AssignmentSubmission", "a-submission"), { grade: 50 });
    const stale = (await call(detail.GET, ROLES.ADMIN, "GET")).body.data;
    expect([stale.cards[0].overallAverage, stale.isOutdated]).toEqual([90, true]);
    await publish();
    const fresh = (await call(detail.GET, ROLES.ADMIN, "GET")).body.data;
    expect([fresh.cards[0].overallAverage, fresh.isOutdated]).toEqual([50, false]);
    expect((await call(mine.GET, ROLES.STUDENT, "GET")).body.data).toHaveLength(1);
  });

  it("guru hanya membuka kelas yang ia walikan", async () => {
    Object.assign(row("Class", "a-class"), { homeroomTeacherId: "a-teacher" });
    expect((await call(detail.GET, ROLES.TEACHER, "GET")).status).toBe(200);
    Object.assign(row("Class", "a-class"), { homeroomTeacherId: null });
    expect((await call(detail.GET, ROLES.TEACHER, "GET")).status).toBe(403);
    expect((await call(reports.GET, ROLES.TEACHER, "GET")).body.data).toEqual([]);
    expect((await call(reports.POST, ROLES.TEACHER, "POST", { body: { classId: "a-class" } })).status).toBe(403);
  });

  it("rapor sekolah lain tidak bisa dibuka atau diterbitkan", async () => {
    expect((await call(detail.GET, ROLES.ADMIN, "GET", { classId: "b-class" })).status).toBe(404);
    expect((await call(reports.POST, ROLES.ADMIN, "POST", { body: { classId: "b-class" } })).status).toBe(404);
  });

  it("kelas tanpa nilai tidak bisa diterbitkan", async () => {
    Object.assign(row("AssignmentSubmission", "a-submission"), { grade: null, status: "SUBMITTED" });
    expect((await publish()).status).toBe(409);
  });
});
