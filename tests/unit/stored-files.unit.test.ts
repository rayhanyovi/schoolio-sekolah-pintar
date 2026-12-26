import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ROLES, Role } from "@/lib/constants";

vi.mock("@/lib/prisma", async () => {
  const { fakePrisma } = await import("./helpers/fake-prisma");
  return { prisma: fakePrisma };
});

import * as attachmentFile from "@/app/api/materials/[id]/attachments/[attachmentId]/file/route";
import * as attachment from "@/app/api/materials/[id]/attachments/[attachmentId]/route";
import * as material from "@/app/api/materials/[id]/route";
import * as submissionFile from "@/app/api/submissions/[id]/file/route";
import * as submission from "@/app/api/submissions/[id]/route";
import * as submissions from "@/app/api/assignments/[id]/submissions/route";
import * as grades from "@/app/api/grades/route";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import { cleanFileName } from "@/lib/submission-file";
import { MAX_UPLOAD_SIZE_BYTES } from "@/lib/upload-rules";
import { db } from "./helpers/fake-prisma";
import { ALL_ROLES, requestAs, SchoolKey, seedTwoSchools } from "./helpers/two-schools";

const { ADMIN, TEACHER, STUDENT, PARENT } = ROLES;
type Handler = (request: NextRequest, context: { params: Promise<never> }) => Promise<Response>;

const send = (handler: unknown, request: NextRequest, params: Record<string, string>) =>
  (handler as Handler)(request, { params: Promise.resolve(params) as Promise<never> });

const setRow = (model: string, id: string, data: Record<string, unknown>) =>
  Object.assign(db.rows(model).find((row) => row.id === id)!, data);

const storedKeys = () => db.rows("StoredFile").map((row) => row.storageKey);

const pdf = (text = "%PDF isi asli", name = "tugas alya.pdf") => new File([text], name);

/** Kirim berkas tugas sebagai siswa sekolah A. */
const submitFile = async (file: File, assignmentId = "a-assignment", school: SchoolKey = "a") => {
  const base = await requestAs(STUDENT, "POST", "/x", undefined, school);
  const body = new FormData();
  body.set("file", file);
  const request = new NextRequest("http://localhost/x", {
    method: "POST",
    headers: { cookie: base.headers.get("cookie")! },
    body,
  });
  return send(submissions.POST, request, { id: assignmentId });
};

const downloadSubmission = async (role: Role, id = "a-submission", school: SchoolKey = "a") =>
  send(submissionFile.GET, await requestAs(role, "GET", "/x", undefined, school), { id });

const downloadAttachment = async (role: Role, key: SchoolKey = "a", school: SchoolKey = "a") =>
  send(attachmentFile.GET, await requestAs(role, "GET", "/x", undefined, school), {
    id: `${key}-material`,
    attachmentId: `${key}-attachment`,
  });

beforeEach(() => {
  resetRateLimitForTests();
  seedTwoSchools();
  for (const key of ["a", "b"] as const) {
    setRow("Assignment", `${key}-assignment`, { deliveryType: "FILE" });
    db.insert("StoredFile", {
      storageKey: `${key}-storage-key-done`,
      schoolId: `${key}-school`,
      data: Buffer.from(`materi ${key}`),
    });
  }
});

describe("berkas tugas", () => {
  it("isi yang diunduh sama persis dengan yang dikirim", async () => {
    const bytes = Uint8Array.from({ length: 2048 }, (_, index) => index % 256);
    const sent = await submitFile(new File([bytes], "tugas alya.pdf"));
    expect(sent.status, await sent.clone().text()).toBe(200);

    for (const role of [STUDENT, TEACHER, ADMIN]) {
      const response = await downloadSubmission(role);
      expect(response.status).toBe(200);
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
      expect(response.headers.get("content-type")).toBe("application/pdf");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("content-disposition")).toMatch(
        /^attachment; filename="tugas alya\.pdf"/
      );
    }
  });

  it("orang tua, siswa lain, guru lain, dan sekolah lain ditolak", async () => {
    await submitFile(pdf());
    expect((await downloadSubmission(PARENT)).status).toBe(403);
    for (const role of [ADMIN, TEACHER, STUDENT]) {
      expect((await downloadSubmission(role, "a-submission", "b")).status).toBe(404);
    }
    setRow("Assignment", "a-assignment", { teacherId: "a-teacher-2" });
    setRow("AssignmentSubmission", "a-submission", { studentId: "a-student-2" });
    expect((await downloadSubmission(TEACHER)).status).toBe(403);
    expect((await downloadSubmission(STUDENT)).status).toBe(403);
  });

  it("mengirim ulang mengganti berkas lama", async () => {
    await submitFile(pdf("pertama"));
    await submitFile(pdf("kedua"));
    expect(await (await downloadSubmission(STUDENT)).text()).toBe("kedua");
    expect(storedKeys().filter((key) => String(key).startsWith("submissions/"))).toHaveLength(1);
  });

  it("berkas contoh yang dipakai bersama tidak ikut terhapus", async () => {
    db.insert("StoredFile", { storageKey: "samples/x.pdf", schoolId: "a-school", data: Buffer.from("x") });
    setRow("AssignmentSubmission", "a-submission", { fileKey: "samples/x.pdf" });
    await submitFile(pdf());
    expect(storedKeys()).toContain("samples/x.pdf");
  });

  it.each([
    ["kosong", pdf("")],
    ["jenisnya tidak didukung", pdf("x", "virus.exe")],
    ["terlalu besar", pdf("x".repeat(MAX_UPLOAD_SIZE_BYTES + 1))],
  ])("berkas %s ditolak dan tidak ada yang berubah", async (_, file) => {
    const before = db.snapshot();
    expect([400, 413]).toContain((await submitFile(file)).status);
    expect(db.snapshot()).toEqual(before);
  });

  it("nama berkas saja, tanpa isinya, tidak dianggap terkumpul", async () => {
    const before = db.snapshot();
    const request = await requestAs(STUDENT, "POST", "/x", {
      response: { fileName: "tugas.pdf" },
      fileKey: "b-storage-key-done",
    });
    expect((await send(submissions.POST, request, { id: "a-assignment" })).status).toBe(400);
    expect(db.snapshot()).toEqual(before);
  });

  it("tugas kelas lain dan sekolah lain ditolak", async () => {
    expect((await submitFile(pdf(), "b-assignment")).status).toBe(404);
    setRow("StudentProfile", "a-profile", { classId: "a-class-2" });
    expect((await submitFile(pdf())).status).toBe(403);
    expect(storedKeys().filter((key) => String(key).startsWith("submissions/"))).toEqual([]);
  });

  it("keterangan berkas tidak bisa diganti tanpa mengirim berkas", async () => {
    await submitFile(pdf());
    const request = await requestAs(STUDENT, "PATCH", "/x", { response: { fileName: "lain.html" } });
    expect((await send(submission.PATCH, request, { id: "a-submission" })).status).toBe(409);
  });

  it("daftar nilai menyebut berkas hanya kalau isinya ada", async () => {
    const list = async (role: Role) =>
      (await (await grades.GET(await requestAs(role, "GET", "/api/grades"))).json()).data[0].file;
    setRow("AssignmentSubmission", "a-submission", { response: { fileName: "lama.pdf" } });
    expect(await list(STUDENT)).toBeNull();
    await submitFile(pdf());
    expect(await list(STUDENT)).toMatchObject({ name: "tugas alya.pdf", type: "application/pdf" });
    expect(await list(PARENT)).toBeNull();
  });
});

describe("lampiran materi", () => {
  it.each(ALL_ROLES)("%s bisa mengunduh lampiran sekolah sendiri", async (role) => {
    const response = await downloadAttachment(role);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("materi a");
  });

  it.each(ALL_ROLES)("%s tidak bisa mengunduh milik sekolah lain", async (role) => {
    expect((await downloadAttachment(role, "b")).status).toBe(404);
  });

  it("kelas lain dan guru lain ditolak", async () => {
    setRow("Material", "a-material", { classId: "a-class-2", teacherId: "a-teacher-2" });
    for (const role of [TEACHER, STUDENT, PARENT]) {
      expect((await downloadAttachment(role)).status).toBe(403);
    }
  });

  it("storageKey pada lampiran tidak bisa dipakai membuka berkas lain", async () => {
    setRow("MaterialAttachment", "a-attachment", {
      storageKey: "b-storage-key-done",
      uploadIntentId: null,
    });
    expect((await downloadAttachment(TEACHER)).status).toBe(404);
  });

  it("menghapus lampiran menghapus isinya, tapi tidak milik sekolah lain", async () => {
    const remove = async () =>
      send(attachment.DELETE, await requestAs(TEACHER, "DELETE", "/x"), {
        id: "a-material",
        attachmentId: "a-attachment",
      });
    expect((await remove()).status).toBe(200);
    expect(storedKeys()).toEqual(["b-storage-key-done"]);

    // Salinan demo memakai kunci milik sekolah contohnya.
    seedTwoSchools();
    db.insert("StoredFile", { storageKey: "shared", schoolId: "b-school", data: Buffer.from("x") });
    setRow("UploadIntent", "a-intent-done", { storageKey: "shared" });
    expect((await remove()).status).toBe(200);
    expect(storedKeys()).toEqual(["shared"]);
  });

  it("menghapus materi ikut membersihkan lampiran dan berkasnya", async () => {
    const response = await send(material.DELETE, await requestAs(TEACHER, "DELETE", "/x"), {
      id: "a-material",
    });
    expect(response.status).toBe(200);
    for (const model of ["MaterialAttachment", "UploadIntent"]) {
      expect(db.rows(model).filter((row) => row.materialId === "a-material")).toEqual([]);
    }
    expect(storedKeys()).toEqual(["b-storage-key-done"]);
  });
});

it("nama berkas dibersihkan tanpa kehilangan ekstensinya", () => {
  expect(cleanFileName("C:\\tugas\\Tugas Alya.pdf")).toBe("Tugas Alya.pdf");
  expect(cleanFileName('a"\r\nb.pdf')).toBe('a"b.pdf');
  expect(cleanFileName(`${"x".repeat(300)}.docx`)).toMatch(/^x+\.docx$/);
});
