import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES, Role } from "@/lib/constants";
import { isCorrect, readAnswers } from "@/lib/question-answers";

vi.mock("@/lib/prisma", async () => {
  const { fakePrisma } = await import("./helpers/fake-prisma");
  return { prisma: fakePrisma };
});

import * as questions from "@/app/api/assignments/[id]/questions/route";
import * as submissions from "@/app/api/assignments/[id]/submissions/route";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import { db } from "./helpers/fake-prisma";
import { requestAs, SchoolKey, seedTwoSchools } from "./helpers/two-schools";

const { ADMIN, TEACHER, STUDENT, PARENT } = ROLES;
const params = (id = "a-assignment") => ({ params: Promise.resolve({ id }) });
const load = async (role: Role, school: SchoolKey = "a") =>
  questions.GET(await requestAs(role, "GET", "/x", undefined, school), params());
const submit = async (response: unknown) =>
  submissions.POST(await requestAs(STUDENT, "POST", "/x", { response }), params());
const saved = () =>
  db.rows("AssignmentSubmission").find((row) => row.id === "a-submission")!.response;

beforeEach(() => {
  resetRateLimitForTests();
  seedTwoSchools();
  Object.assign(db.rows("Assignment").find((row) => row.id === "a-assignment")!, {
    deliveryType: "MCQ",
  });
  Object.assign(db.rows("Question").find((row) => row.id === "a-question")!, {
    type: "MCQ",
    options: ["go", "went"],
    correctAnswers: [1],
    rubric: "Rubrik rahasia",
  });
  db.insert("AssignmentQuestion", {
    assignmentId: "a-assignment",
    questionId: "a-question",
    position: 1,
  });
});

describe("soal tugas", () => {
  it("siswa menerima soal tanpa kunci dan rubrik", async () => {
    const response = await load(STUDENT);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(JSON.parse(text).data[0]).toMatchObject({ options: ["go", "went"], multiple: false });
    expect(text).not.toContain("correctAnswers");
    expect(text).not.toContain("Rubrik rahasia");
  });

  it.each([ADMIN, TEACHER])("%s menerima kunci dan rubrik", async (role) => {
    expect((await (await load(role)).json()).data[0]).toMatchObject({
      correctAnswers: [1],
      rubric: "Rubrik rahasia",
    });
  });

  it("orang tua, sekolah lain, kelas lain, dan guru lain ditolak", async () => {
    expect((await load(PARENT)).status).toBe(403);
    for (const role of [ADMIN, TEACHER, STUDENT]) {
      expect((await load(role, "b")).status).toBe(404);
    }
    db.rows("StudentProfile").find((row) => row.id === "a-profile")!.classId = "lain";
    db.rows("Assignment").find((row) => row.id === "a-assignment")!.teacherId = "lain";
    expect((await load(STUDENT)).status).toBe(403);
    expect((await load(TEACHER)).status).toBe(403);
  });
});

describe("jawaban per soal", () => {
  it("hanya jawaban yang cocok dengan soalnya yang disimpan", async () => {
    const response = await submit({
      answers: { "a-question": [1, 0, 9], "b-question": [0] },
      grade: 100,
    });
    expect(response.status).toBe(200);
    expect(saved()).toEqual({ answers: { "a-question": [0] } });
  });

  it("ditolak kalau tidak ada soal yang dijawab", async () => {
    expect((await submit({ answers: {} })).status).toBe(400);
    expect((await submit({ answers: { "a-question": [7] } })).status).toBe(400);
  });

  it("membaca bentuk yang aneh tanpa gagal", () => {
    const list = [
      { id: "1", type: "MCQ", options: ["a", "b", "c"], multiple: true },
      { id: "2", type: "ESSAY", options: [], multiple: false },
    ];
    for (const odd of [null, "teks", 3, {}, { answers: null }, { answers: { "1": "a", "2": 4 } }]) {
      expect(readAnswers(list, odd)).toEqual({});
    }
    expect(readAnswers(list, { answers: { "1": [2, 0, 0], "2": " ya " } })).toEqual({
      "1": [0, 2],
      "2": "ya",
    });
  });

  it("benar hanya kalau semua pilihannya tepat", () => {
    expect(isCorrect([0, 2], [2, 0])).toBe(true);
    expect(isCorrect([0], [0, 2])).toBe(false);
    expect(isCorrect(undefined, [])).toBe(false);
  });
});
