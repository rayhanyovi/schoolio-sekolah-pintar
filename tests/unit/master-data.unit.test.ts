import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES, type Role } from "@/lib/constants";

vi.mock("@/lib/prisma", async () => {
  const { fakePrisma } = await import("./helpers/fake-prisma");
  return { prisma: fakePrisma };
});

import * as years from "@/app/api/academic-years/route";
import * as year from "@/app/api/academic-years/[id]/route";
import * as assignmentQuestions from "@/app/api/assignments/[id]/questions/route";
import * as major from "@/app/api/majors/[id]/route";
import * as schedules from "@/app/api/schedules/route";
import * as templates from "@/app/api/schedule-templates/route";
import * as user from "@/app/api/users/[id]/route";
import * as profile from "@/app/api/users/[id]/profile/route";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import { db } from "./helpers/fake-prisma";
import { requestAs, seedTwoSchools } from "./helpers/two-schools";

const send = async (
  handler: unknown,
  method: string,
  body: Record<string, unknown>,
  id = "",
  role: Role = ROLES.ADMIN
) => {
  const response = await (
    handler as (request: unknown, context: unknown) => Promise<Response>
  )(await requestAs(role, method as never, "/x", body), {
    params: Promise.resolve({ id }),
  });
  return { status: response.status, body: await response.json() };
};
const row = (model: string, id: string) =>
  db.rows(model).find((item) => item.id === id)!;

beforeEach(() => {
  resetRateLimitForTests();
  seedTwoSchools();
});

describe("tahun ajaran", () => {
  const next = {
    year: "2031/2032",
    semester: "ODD",
    startDate: "2031-07-01",
    endDate: "2031-12-31",
  };

  it("bisa ditambah sekali, tidak dua kali", async () => {
    expect((await send(years.POST, "POST", next)).status).toBe(201);
    expect((await send(years.POST, "POST", next)).status).toBe(409);
  });

  it.each([
    [{ year: "2031" }],
    [{ year: "2031/2033" }],
    [{ endDate: "2031-06-30" }],
    [{ startDate: "bukan tanggal" }],
  ])("menolak %j", async (change) => {
    expect((await send(years.POST, "POST", { ...next, ...change })).status).toBe(400);
  });

  it("bisa diubah tanpa bentrok dengan dirinya sendiri", async () => {
    const created = await send(years.POST, "POST", next);
    const id = created.body.data.id;
    const result = await send(year.PATCH, "PATCH", { ...next, endDate: "2031-12-20" }, id);
    expect(result.status).toBe(200);
    expect((row("AcademicYear", id).endDate as Date).toISOString()).toContain("2031-12-20");
  });
});

describe("jam pelajaran", () => {
  const slot = { name: "Jam ke-1", startTime: "07:00", endTime: "07:45", isBreak: false };
  const own = () => db.rows("ScheduleTemplate").filter((item) => item.schoolId === "a-school");

  it("menyimpan daftar lengkap: menambah, mengubah, dan menghapus", async () => {
    const other = db.rows("ScheduleTemplate").filter((item) => item.schoolId !== "a-school").length;
    await send(templates.PATCH, "PATCH", {
      templates: [slot, { ...slot, name: "Jam ke-2", startTime: "07:45", endTime: "08:30" }],
    });
    expect(own().map((item) => item.name)).toEqual(["Jam ke-1", "Jam ke-2"]);
    const kept = own()[1];
    await send(templates.PATCH, "PATCH", { templates: [{ ...slot, id: kept.id, name: "Satu" }] });
    expect(own()).toHaveLength(1);
    expect(own()[0]).toMatchObject({ id: kept.id, name: "Satu", duration: 45 });
    expect(
      db.rows("ScheduleTemplate").filter((item) => item.schoolId !== "a-school")
    ).toHaveLength(other);
  });

  it("menolak jam yang selesai sebelum mulai tanpa mengubah apa pun", async () => {
    const before = db.snapshot();
    const result = await send(templates.PATCH, "PATCH", {
      templates: [{ ...slot, endTime: "06:00" }],
    });
    expect(result.status).toBe(400);
    expect(db.snapshot()).toEqual(before);
  });
});

it("singkatan jurusan yang diganti ikut berganti di kelasnya", async () => {
  const code = "LAMA";
  db.insert("Major", { id: "a-major", schoolId: "a-school", code, name: "Lama" });
  row("Class", "a-class").major = code;
  row("Class", "b-class").major = code;
  const result = await send(major.PATCH, "PATCH", { code: "baru" }, "a-major");
  expect(result.status).toBe(200);
  expect(row("Class", "a-class").major).toBe("BARU");
  expect(row("Class", "b-class").major).toBe(code);
});

describe("akun", () => {
  const login = () =>
    db.rows("AuthCredential").find((item) => item.userId === "a-student")?.identifier;
  beforeEach(() => {
    db.insert("AuthCredential", {
      id: "cred",
      userId: "a-student",
      identifier: "lama@a.test",
      passwordHash: "x",
      passwordSalt: "x",
    });
  });

  it("email baru dipakai untuk masuk", async () => {
    await send(user.PATCH, "PATCH", { email: " Baru@A.test " }, "a-student");
    expect(login()).toBe("baru@a.test");
    await send(profile.PATCH, "PATCH", { email: "lagi@a.test" }, "a-student", ROLES.STUDENT);
    expect(login()).toBe("lagi@a.test");
    await send(profile.PATCH, "PATCH", { phone: "08" }, "a-student", ROLES.STUDENT);
    expect(login()).toBe("lagi@a.test");
  });

  it("siswa tidak bisa mengganti kelas atau statusnya sendiri", async () => {
    const own = () =>
      db.rows("StudentProfile").find((item) => item.userId === "a-student")!;
    const before = { ...own() };
    await send(
      profile.PATCH,
      "PATCH",
      { studentProfile: { classId: null, status: "GRADUATED" } },
      "a-student",
      ROLES.STUDENT
    );
    expect(own()).toMatchObject({ classId: before.classId, status: before.status });
  });

  it("mengganti kelas tidak menghapus jenis kelamin", async () => {
    const own = db.rows("StudentProfile").find((item) => item.userId === "a-student")!;
    own.gender = "FEMALE";
    await send(profile.PATCH, "PATCH", { studentProfile: { classId: null } }, "a-student");
    expect(
      db.rows("StudentProfile").find((item) => item.userId === "a-student")
    ).toMatchObject({ classId: null, gender: "FEMALE" });
  });
});

it("soal tugas tidak bisa diganti setelah ada yang menjawab", async () => {
  const before = db.snapshot();
  const result = await send(
    assignmentQuestions.PUT,
    "PUT",
    { questionIds: ["a-question"] },
    "a-assignment"
  );
  expect(result.status).toBe(409);
  expect(db.snapshot()).toEqual(before);
});

describe("jadwal", () => {
  const lesson = (change: Record<string, unknown> = {}) => ({
    classId: "a-class",
    subjectId: "a-subject",
    teacherId: "a-teacher",
    dayOfWeek: "SAT",
    startTime: "13:00",
    endTime: "14:00",
    ...change,
  });
  const classIn = (id: string, academicYearId: string) => {
    db.insert("Class", { ...row("Class", "a-class"), id, name: id, academicYearId });
    db.insert("ClassSchedule", { ...lesson({ classId: id }), id: `lesson-${id}` });
  };

  it("jadwal semester lalu tidak menghalangi jadwal baru", async () => {
    db.insert("AcademicYear", { ...row("AcademicYear", "a-year"), id: "old", isActive: false });
    classIn("kelas-lama", "old");
    expect((await send(schedules.POST, "POST", lesson())).status).toBe(201);
  });

  it("guru tidak bisa di dua kelas sekaligus, dan alasannya menyebut kelasnya", async () => {
    classIn("kelas-sebelah", "a-year");
    const result = await send(schedules.POST, "POST", lesson());
    expect(result.status).toBe(409);
    expect(result.body.error.message).toContain("kelas-sebelah");
  });
});
