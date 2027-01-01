import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES, Role } from "@/lib/constants";

vi.mock("@/lib/prisma", async () => {
  const { fakePrisma } = await import("./helpers/fake-prisma");
  return { prisma: fakePrisma };
});

import * as submission from "@/app/api/submissions/[id]/route";
import * as grades from "@/app/api/grades/route";
import { db } from "./helpers/fake-prisma";
import { requestAs, seedTwoSchools } from "./helpers/two-schools";

const { TEACHER, STUDENT } = ROLES;
const answer = () =>
  db.rows("AssignmentSubmission").find((row) => row.id === "a-submission")!;
const patch = async (role: Role, body: Record<string, unknown>) =>
  submission.PATCH(await requestAs(role, "PATCH", "/x", body), {
    params: Promise.resolve({ id: "a-submission" }),
  });

beforeEach(() => {
  seedTwoSchools();
  Object.assign(answer(), { status: "SUBMITTED", grade: null, feedback: null });
});

describe("menilai jawaban", () => {
  it("nilai dan catatan tersimpan, lalu sampai ke daftar nilai siswa", async () => {
    const response = await patch(TEACHER, { status: "GRADED", grade: 88, feedback: "Rapi" });
    expect(response.status).toBe(200);
    expect(answer()).toMatchObject({ status: "GRADED", grade: 88, feedback: "Rapi" });
    const list = await grades.GET(await requestAs(STUDENT, "GET", "/api/grades"));
    expect((await list.json()).data[0]).toMatchObject({ grade: 88, feedback: "Rapi" });
  });

  it("kabar nilai menyebut judul tugas, bukan id", async () => {
    await patch(TEACHER, { status: "GRADED", grade: 88 });
    const messages = db.rows("Notification").map((row) => String(row.message));
    expect(messages.length).toBeGreaterThan(0);
    for (const message of messages) {
      expect(message).toContain("88");
      expect(message).not.toContain("a-assignment");
      expect(message).not.toContain("undefined");
    }
  });

  it.each([-1, 101, 87.5, "90"])("nilai %s ditolak", async (grade) => {
    expect((await patch(TEACHER, { status: "GRADED", grade })).status).toBe(400);
    expect(answer()).toMatchObject({ status: "SUBMITTED", grade: null });
  });

  it("tidak bisa ditandai dinilai tanpa nilai", async () => {
    expect((await patch(TEACHER, { status: "GRADED" })).status).toBe(400);
    expect((await patch(TEACHER, { status: "GRADED", grade: null })).status).toBe(400);
  });

  it("guru tidak bisa mengubah jawaban, siswa tidak bisa menilai", async () => {
    expect((await patch(TEACHER, { response: { text: "x" } })).status).toBe(403);
    expect((await patch(STUDENT, { grade: 100 })).status).toBe(403);
  });

  it("nilai tertinggi dipakai antarpercobaan, tetapi salah ketik bisa dibetulkan", async () => {
    db.rows("Assignment").find((row) => row.id === "a-assignment")!.gradingPolicy = "HIGHEST";
    Object.assign(answer(), { grade: 80 });
    await patch(TEACHER, { status: "GRADED", grade: 70 });
    expect(answer().grade).toBe(80);
    await patch(TEACHER, { status: "GRADED", grade: 70 });
    expect(answer().grade).toBe(70);
  });
});
