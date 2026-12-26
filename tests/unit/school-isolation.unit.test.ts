/**
 * Pengguna sekolah A tidak boleh membaca atau mengubah data sekolah B.
 *
 * Handler API yang asli dijalankan di atas database tiruan yang berisi dua
 * sekolah lengkap. Setiap kasus lintas sekolah punya pasangan "data sendiri"
 * supaya penolakan tidak lolos hanya karena route-nya rusak.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { ROLES, Role } from "@/lib/constants";

vi.mock("@/lib/prisma", async () => {
  const { fakePrisma } = await import("./helpers/fake-prisma");
  return { prisma: fakePrisma };
});

import * as assignments from "@/app/api/assignments/route";
import * as assignment from "@/app/api/assignments/[id]/route";
import * as assignmentClasses from "@/app/api/assignments/[id]/classes/route";
import * as assignmentQuestions from "@/app/api/assignments/[id]/questions/route";
import * as assignmentSubmissions from "@/app/api/assignments/[id]/submissions/route";
import * as attendanceRecords from "@/app/api/attendance/records/route";
import * as attendanceRecord from "@/app/api/attendance/records/[id]/route";
import * as attendanceSessions from "@/app/api/attendance/sessions/route";
import * as attendanceSession from "@/app/api/attendance/sessions/[id]/route";
import * as attendanceSessionRecords from "@/app/api/attendance/sessions/[id]/records/route";
import * as attendanceSeed from "@/app/api/attendance/sessions/seed/route";
import * as events from "@/app/api/calendar/events/route";
import * as event from "@/app/api/calendar/events/[id]/route";
import * as eventClasses from "@/app/api/calendar/events/[id]/classes/route";
import * as reply from "@/app/api/forum/replies/[id]/route";
import * as replyUpvote from "@/app/api/forum/replies/[id]/upvote/route";
import * as threads from "@/app/api/forum/threads/route";
import * as thread from "@/app/api/forum/threads/[id]/route";
import * as threadLock from "@/app/api/forum/threads/[id]/lock/route";
import * as threadPin from "@/app/api/forum/threads/[id]/pin/route";
import * as threadReplies from "@/app/api/forum/threads/[id]/replies/route";
import * as threadUpvote from "@/app/api/forum/threads/[id]/upvote/route";
import * as grades from "@/app/api/grades/route";
import * as gradeSummary from "@/app/api/grades/summary/route";
import * as gradeWeights from "@/app/api/grades/weights/route";
import * as materials from "@/app/api/materials/route";
import * as material from "@/app/api/materials/[id]/route";
import * as materialAttachments from "@/app/api/materials/[id]/attachments/route";
import * as materialAttachment from "@/app/api/materials/[id]/attachments/[attachmentId]/route";
import * as notes from "@/app/api/notes/route";
import * as note from "@/app/api/notes/[id]/route";
import * as notePin from "@/app/api/notes/[id]/pin/route";
import * as packages from "@/app/api/question-packages/route";
import * as questionPackage from "@/app/api/question-packages/[id]/route";
import * as packageQuestions from "@/app/api/question-packages/[id]/questions/route";
import * as questions from "@/app/api/questions/route";
import * as question from "@/app/api/questions/[id]/route";
import * as schedules from "@/app/api/schedules/route";
import * as schedule from "@/app/api/schedules/[id]/route";
import * as submission from "@/app/api/submissions/[id]/route";
import * as teacherAttendance from "@/app/api/teacher-attendance/route";
import * as uploadIntents from "@/app/api/uploads/intents/route";
import * as uploadConfirm from "@/app/api/uploads/intents/[id]/confirm/route";
import { db } from "./helpers/fake-prisma";
import {
  ALL_ROLES,
  MONDAY,
  STAFF,
  SchoolKey,
  mentionsSchoolA,
  mentionsSchoolB,
  requestAs,
  seedTwoSchools,
} from "./helpers/two-schools";

type Body = Record<string, unknown>;
type RouteParams = Record<string, string>;
type Handler = (
  request: NextRequest,
  context: { params: Promise<never> }
) => Promise<Response>;

const { ADMIN, TEACHER, STUDENT } = ROLES;
const MEMBERS: Role[] = [ADMIN, TEACHER, STUDENT];

const call = async (
  handler: unknown,
  role: Role,
  method: string,
  path: string,
  options: { params?: RouteParams; body?: Body; school?: SchoolKey | null } = {}
) => {
  const request = await requestAs(role, method, path, options.body, options.school);
  const response = await (handler as Handler)(request, {
    params: Promise.resolve(options.params ?? {}) as Promise<never>,
  });
  const text = await response.text();
  return { status: response.status, text, data: JSON.parse(text).data };
};

beforeEach(() => {
  seedTwoSchools();
});

const LISTS: Array<{ path: string; handler: unknown; roles: Role[] }> = [
  { path: "/api/assignments", handler: assignments.GET, roles: ALL_ROLES },
  { path: "/api/attendance/records", handler: attendanceRecords.GET, roles: ALL_ROLES },
  { path: "/api/attendance/sessions", handler: attendanceSessions.GET, roles: ALL_ROLES },
  { path: "/api/calendar/events", handler: events.GET, roles: ALL_ROLES },
  { path: "/api/forum/threads", handler: threads.GET, roles: MEMBERS },
  { path: "/api/grades", handler: grades.GET, roles: ALL_ROLES },
  { path: "/api/grades/summary", handler: gradeSummary.GET, roles: STAFF },
  { path: "/api/grades/weights", handler: gradeWeights.GET, roles: STAFF },
  { path: "/api/materials", handler: materials.GET, roles: ALL_ROLES },
  { path: "/api/notes", handler: notes.GET, roles: MEMBERS },
  { path: "/api/question-packages", handler: packages.GET, roles: STAFF },
  { path: "/api/questions", handler: questions.GET, roles: STAFF },
  { path: "/api/schedules", handler: schedules.GET, roles: ALL_ROLES },
  { path: "/api/teacher-attendance", handler: teacherAttendance.GET, roles: STAFF },
];

const FOREIGN_FILTERS = [
  "includeAllAcademicYears=true",
  "academicYearId=b-year",
  "includeAllAcademicYears=true&classId=b-class",
  "includeAllAcademicYears=true&subjectId=b-subject",
  "includeAllAcademicYears=true&teacherId=b-teacher",
  "includeAllAcademicYears=true&studentId=b-student",
  "subject=Matematika%20(b)",
  "q=(b)",
];

describe("daftar data hanya berisi sekolah sendiri", () => {
  for (const { path, handler, roles } of LISTS) {
    for (const role of roles) {
      it(`GET ${path} sebagai ${role}`, async () => {
        const own = await call(handler, role, "GET", path);
        expect(own.status).toBe(200);
        expect(mentionsSchoolA(own.text)).toBe(true);
        expect(own.text).not.toSatisfy(mentionsSchoolB);

        for (const filter of FOREIGN_FILTERS) {
          const result = await call(handler, role, "GET", `${path}?${filter}`);
          expect(mentionsSchoolB(result.text), `bocor lewat ?${filter}`).toBe(false);
        }
      });
    }

    it(`GET ${path} menolak akun yang belum punya sekolah`, async () => {
      const result = await call(handler, ADMIN, "GET", path, { school: null });
      expect(result.status).toBe(403);
    });
  }
});

type Endpoint = {
  method: string;
  path: string;
  handler: unknown;
  roles?: Role[];
  /** Objek yang dituju lewat URL. */
  params?: (key: SchoolKey) => RouteParams;
  body?: Body | ((key: SchoolKey) => Body);
  /** Isi body yang menunjuk data sekolah lain, dan harus ditolak. */
  foreign?: Array<{ body: Body; roles?: Role[] }>;
};

const byId = (name: string) => (key: SchoolKey) => ({ id: `${key}-${name}` });
const inOneDay = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const OVERRIDE = { overrideReason: "Koreksi data" };

const ENDPOINTS: Endpoint[] = [
  // Kalender
  {
    method: "POST",
    path: "/api/calendar/events",
    handler: events.POST,
    body: { title: "Rapat", date: MONDAY, classIds: ["a-class"] },
    foreign: [{ body: { classIds: ["b-class"] } }, { body: { classIds: ["a-class", "b-class"] } }],
  },
  {
    method: "GET",
    path: "/api/calendar/events/[id]",
    handler: event.GET,
    roles: ALL_ROLES,
    params: byId("event"),
  },
  {
    method: "GET",
    path: "/api/calendar/events/[id] (pembuat sudah dihapus)",
    handler: event.GET,
    params: byId("event-orphan"),
  },
  {
    method: "PATCH",
    path: "/api/calendar/events/[id]",
    handler: event.PATCH,
    params: byId("event-class"),
    body: { title: "Baru", classIds: ["a-class"] },
    foreign: [{ body: { classIds: ["b-class"] } }],
  },
  {
    method: "DELETE",
    path: "/api/calendar/events/[id]",
    handler: event.DELETE,
    params: byId("event-class"),
  },
  {
    method: "PUT",
    path: "/api/calendar/events/[id]/classes",
    handler: eventClasses.PUT,
    params: byId("event-class"),
    body: { classIds: ["a-class"] },
    foreign: [{ body: { classIds: ["b-class"] } }],
  },

  // Nilai
  {
    method: "PATCH",
    path: "/api/grades/weights",
    handler: gradeWeights.PATCH,
    roles: [ADMIN],
    body: {
      subjectId: "a-subject",
      classId: "a-class",
      semester: "ODD",
      homeworkWeight: 10,
      quizWeight: 20,
      examWeight: 30,
      practicalWeight: 40,
    },
    foreign: [
      { body: { subjectId: "b-subject" } },
      { body: { classId: "b-class" } },
      { body: { subjectId: "b-subject", classId: "b-class" } },
    ],
  },

  // Catatan
  {
    method: "POST",
    path: "/api/notes",
    handler: notes.POST,
    roles: MEMBERS,
    body: { title: "Baru", content: "Isi", subjectId: "a-subject", classId: "a-class" },
    foreign: [{ body: { subjectId: "b-subject" } }, { body: { classId: "b-class" } }],
  },
  {
    method: "GET",
    path: "/api/notes/[id]",
    handler: note.GET,
    roles: MEMBERS,
    params: byId("note"),
  },
  {
    method: "PATCH",
    path: "/api/notes/[id]",
    handler: note.PATCH,
    params: byId("note"),
    body: { title: "Baru" },
    foreign: [{ body: { subjectId: "b-subject" } }, { body: { classId: "b-class" } }],
  },
  { method: "DELETE", path: "/api/notes/[id]", handler: note.DELETE, params: byId("note") },
  { method: "POST", path: "/api/notes/[id]/pin", handler: notePin.POST, params: byId("note") },

  // Absensi guru
  {
    method: "POST",
    path: "/api/teacher-attendance",
    handler: teacherAttendance.POST,
    body: { teacherId: "a-teacher", status: "SICK", date: MONDAY, sessionId: "a-session" },
    foreign: [
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
      { body: { sessionId: "b-session" } },
    ],
  },

  // Materi dan unggahan
  {
    method: "POST",
    path: "/api/materials",
    handler: materials.POST,
    body: { title: "Baru", subjectId: "a-subject", classId: "a-class", teacherId: "a-teacher" },
    foreign: [
      { body: { subjectId: "b-subject" } },
      { body: { classId: "b-class" } },
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
    ],
  },
  {
    method: "GET",
    path: "/api/materials/[id]",
    handler: material.GET,
    roles: ALL_ROLES,
    params: byId("material-all"),
  },
  {
    method: "PATCH",
    path: "/api/materials/[id]",
    handler: material.PATCH,
    params: byId("material"),
    body: { title: "Baru" },
    foreign: [
      { body: { subjectId: "b-subject" } },
      { body: { classId: "b-class" } },
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
    ],
  },
  {
    method: "DELETE",
    path: "/api/materials/[id]",
    handler: material.DELETE,
    params: byId("material"),
  },
  {
    method: "POST",
    path: "/api/materials/[id]/attachments",
    handler: materialAttachments.POST,
    params: byId("material"),
    body: (key) => ({ uploadIntentId: `${key}-intent-done` }),
  },
  {
    method: "DELETE",
    path: "/api/materials/[id]/attachments/[attachmentId]",
    handler: materialAttachment.DELETE,
    params: (key) => ({ id: `${key}-material`, attachmentId: `${key}-attachment` }),
  },
  {
    method: "POST",
    path: "/api/uploads/intents",
    handler: uploadIntents.POST,
    body: {
      materialId: "a-material",
      fileName: "berkas.pdf",
      fileType: "application/pdf",
      sizeBytes: 10,
      checksumSha256: "a".repeat(64),
    },
    foreign: [{ body: { materialId: "b-material" } }],
  },
  {
    method: "POST",
    path: "/api/uploads/intents/[id]/confirm",
    handler: uploadConfirm.POST,
    params: byId("intent"),
  },

  // Tugas
  {
    method: "POST",
    path: "/api/assignments",
    handler: assignments.POST,
    body: {
      title: "Baru",
      subjectId: "a-subject",
      teacherId: "a-teacher",
      classIds: ["a-class"],
      dueDate: inOneDay(),
    },
    foreign: [
      { body: { subjectId: "b-subject" } },
      { body: { subjectId: "b-subject", classIds: ["b-class"] } },
      { body: { classIds: ["b-class"] } },
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
    ],
  },
  {
    method: "GET",
    path: "/api/assignments/[id]",
    handler: assignment.GET,
    roles: ALL_ROLES,
    params: byId("assignment"),
  },
  {
    method: "PATCH",
    path: "/api/assignments/[id]",
    handler: assignment.PATCH,
    params: byId("assignment"),
    body: { title: "Baru" },
    foreign: [
      { body: { subjectId: "b-subject" } },
      { body: { classIds: ["b-class"] } },
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
    ],
  },
  {
    method: "DELETE",
    path: "/api/assignments/[id]",
    handler: assignment.DELETE,
    params: byId("assignment"),
  },
  {
    method: "PUT",
    path: "/api/assignments/[id]/classes",
    handler: assignmentClasses.PUT,
    params: byId("assignment"),
    body: { classIds: ["a-class"] },
    foreign: [{ body: { classIds: ["b-class"] } }],
  },
  {
    method: "PUT",
    path: "/api/assignments/[id]/questions",
    handler: assignmentQuestions.PUT,
    params: byId("assignment"),
    body: { questionIds: ["a-question"], questionPackageId: "a-package" },
    foreign: [
      { body: { questionIds: ["b-question"] } },
      { body: { questionPackageId: "b-package" } },
      { body: { questionIds: undefined, questionPackageId: "b-package" } },
    ],
  },
  {
    method: "GET",
    path: "/api/assignments/[id]/submissions",
    handler: assignmentSubmissions.GET,
    roles: ALL_ROLES,
    params: byId("assignment"),
  },
  {
    method: "POST",
    path: "/api/assignments/[id]/submissions",
    handler: assignmentSubmissions.POST,
    roles: [STUDENT],
    params: byId("assignment"),
    body: { response: { text: "Jawaban" } },
  },
  {
    method: "PATCH",
    path: "/api/submissions/[id]",
    handler: submission.PATCH,
    params: byId("submission"),
    body: { grade: 90, status: "GRADED" },
  },

  // Bank soal
  {
    method: "POST",
    path: "/api/questions",
    handler: questions.POST,
    body: {
      type: "ESSAY",
      topic: "Baru",
      difficulty: "EASY",
      text: "Soal baru",
      subjectId: "a-subject",
    },
    foreign: [{ body: { subjectId: "b-subject" } }],
  },
  {
    method: "GET",
    path: "/api/questions/[id]",
    handler: question.GET,
    params: byId("question"),
  },
  {
    method: "PATCH",
    path: "/api/questions/[id]",
    handler: question.PATCH,
    params: byId("question"),
    body: { topic: "Baru", subjectId: "a-subject" },
    foreign: [{ body: { subjectId: "b-subject" } }],
  },
  {
    method: "DELETE",
    path: "/api/questions/[id]",
    handler: question.DELETE,
    params: byId("question"),
  },
  {
    method: "POST",
    path: "/api/question-packages",
    handler: packages.POST,
    body: { name: "Baru", subjectId: "a-subject", questionIds: ["a-question"] },
    foreign: [
      { body: { subjectId: "b-subject" } },
      { body: { questionIds: ["a-question", "b-question"] } },
    ],
  },
  {
    method: "GET",
    path: "/api/question-packages/[id]",
    handler: questionPackage.GET,
    params: byId("package"),
  },
  {
    method: "PATCH",
    path: "/api/question-packages/[id]",
    handler: questionPackage.PATCH,
    params: byId("package"),
    body: { name: "Baru", subjectId: "a-subject" },
    foreign: [
      { body: { subjectId: "b-subject" } },
      { body: { questionIds: ["b-question"] } },
    ],
  },
  {
    method: "DELETE",
    path: "/api/question-packages/[id]",
    handler: questionPackage.DELETE,
    params: byId("package"),
  },
  {
    method: "PUT",
    path: "/api/question-packages/[id]/questions",
    handler: packageQuestions.PUT,
    params: byId("package"),
    body: { questionIds: ["a-question"] },
    foreign: [{ body: { questionIds: ["b-question"] } }],
  },

  // Forum
  {
    method: "POST",
    path: "/api/forum/threads",
    handler: threads.POST,
    roles: MEMBERS,
    body: { title: "Baru", content: "Isi", subjectId: "a-subject", classId: "a-class" },
    foreign: [{ body: { subjectId: "b-subject" } }, { body: { classId: "b-class" } }],
  },
  {
    method: "GET",
    path: "/api/forum/threads/[id]",
    handler: thread.GET,
    roles: MEMBERS,
    params: byId("thread"),
  },
  {
    method: "PATCH",
    path: "/api/forum/threads/[id]",
    handler: thread.PATCH,
    roles: [ROLES.STUDENT],
    params: byId("thread"),
    body: { title: "Baru" },
  },
  {
    method: "DELETE",
    path: "/api/forum/threads/[id]",
    handler: thread.DELETE,
    roles: MEMBERS,
    params: byId("thread"),
  },
  {
    method: "POST",
    path: "/api/forum/threads/[id]/pin",
    handler: threadPin.POST,
    params: byId("thread"),
  },
  {
    method: "POST",
    path: "/api/forum/threads/[id]/lock",
    handler: threadLock.POST,
    params: byId("thread"),
  },
  {
    method: "POST",
    path: "/api/forum/threads/[id]/upvote",
    handler: threadUpvote.POST,
    roles: MEMBERS,
    params: byId("thread"),
  },
  {
    method: "GET",
    path: "/api/forum/threads/[id]/replies",
    handler: threadReplies.GET,
    roles: MEMBERS,
    params: byId("thread"),
  },
  {
    method: "POST",
    path: "/api/forum/threads/[id]/replies",
    handler: threadReplies.POST,
    roles: MEMBERS,
    params: byId("thread"),
    body: { content: "Balasan baru" },
  },
  {
    method: "PATCH",
    path: "/api/forum/replies/[id]",
    handler: reply.PATCH,
    roles: [ROLES.STUDENT],
    params: byId("reply"),
    body: { content: "Diubah" },
  },
  {
    method: "POST",
    path: "/api/forum/replies/[id]/upvote",
    handler: replyUpvote.POST,
    roles: MEMBERS,
    params: byId("reply"),
  },

  // Absensi siswa
  {
    method: "PATCH",
    path: "/api/attendance/records/[id]",
    handler: attendanceRecord.PATCH,
    params: byId("record"),
    body: { status: "ABSENT", ...OVERRIDE },
  },
  {
    method: "POST",
    path: "/api/attendance/sessions",
    handler: attendanceSessions.POST,
    body: {
      classId: "a-class",
      subjectId: "a-subject",
      teacherId: "a-teacher",
      takenByTeacherId: "a-teacher",
      scheduleId: "a-schedule",
      date: MONDAY,
    },
    foreign: [
      { body: { classId: "b-class" } },
      { body: { subjectId: "b-subject" } },
      { body: { scheduleId: "b-schedule" } },
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
      { body: { takenByTeacherId: "b-teacher" }, roles: [ADMIN] },
    ],
  },
  {
    method: "GET",
    path: "/api/attendance/sessions/[id]",
    handler: attendanceSession.GET,
    params: byId("session"),
  },
  {
    method: "PATCH",
    path: "/api/attendance/sessions/[id]",
    handler: attendanceSession.PATCH,
    params: byId("session"),
    body: { startTime: "07:00", ...OVERRIDE },
    foreign: [
      { body: { classId: "b-class" } },
      { body: { subjectId: "b-subject" } },
      { body: { scheduleId: "b-schedule" } },
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
      { body: { takenByTeacherId: "b-teacher" }, roles: [ADMIN] },
    ],
  },
  {
    method: "DELETE",
    path: "/api/attendance/sessions/[id]",
    handler: attendanceSession.DELETE,
    params: byId("session"),
  },
  {
    method: "POST",
    path: "/api/attendance/sessions/[id]/records",
    handler: attendanceSessionRecords.POST,
    params: byId("session"),
    body: { records: [{ studentId: "a-student", status: "ABSENT" }], ...OVERRIDE },
    foreign: [{ body: { records: [{ studentId: "b-student", status: "ABSENT" }] } }],
  },

  // Jadwal
  {
    method: "POST",
    path: "/api/schedules",
    handler: schedules.POST,
    body: {
      classId: "a-class",
      subjectId: "a-subject",
      teacherId: "a-teacher",
      dayOfWeek: "TUE",
      startTime: "09:00",
      endTime: "10:00",
    },
    foreign: [
      { body: { classId: "b-class" } },
      { body: { subjectId: "b-subject" } },
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
    ],
  },
  {
    method: "GET",
    path: "/api/schedules/[id]",
    handler: schedule.GET,
    roles: ALL_ROLES,
    params: byId("schedule"),
  },
  {
    method: "PATCH",
    path: "/api/schedules/[id]",
    handler: schedule.PATCH,
    params: byId("schedule"),
    body: { room: "R1" },
    foreign: [
      { body: { classId: "b-class" } },
      { body: { subjectId: "b-subject" } },
      { body: { teacherId: "b-teacher" }, roles: [ADMIN] },
    ],
  },
  {
    method: "DELETE",
    path: "/api/schedules/[id]",
    handler: schedule.DELETE,
    params: byId("schedule"),
  },
];

const isDenied = (result: { status: number; data: unknown }) =>
  [403, 404].includes(result.status) ||
  (result.status === 200 && Array.isArray(result.data) && result.data.length === 0);

describe("satu data milik sekolah lain", () => {
  for (const endpoint of ENDPOINTS) {
    const { method, path, handler, body, params, roles = STAFF, foreign = [] } = endpoint;
    const send = (role: Role, key: SchoolKey, extraBody?: Body) => {
      const base = typeof body === "function" ? body(key) : body;
      return call(handler, role, method, path, {
        params: params?.(key),
        body: base && { ...base, ...extraBody },
      });
    };

    for (const role of roles) {
      it(`${method} ${path} sebagai ${role}: data sendiri tetap bisa`, async () => {
        // soal tidak bisa diganti lagi begitu ada yang menjawab
        if (handler === assignmentQuestions.PUT) db.rows("AssignmentSubmission").length = 0;
        const result = await send(role, "a");
        expect(result.status, result.text).toBeGreaterThanOrEqual(200);
        expect(result.status, result.text).toBeLessThan(300);
        expect(isDenied(result)).toBe(false);
        expect(result.text).not.toSatisfy(mentionsSchoolB);
      });

      if (params) {
        it(`${method} ${path} sebagai ${role}: milik sekolah lain ditolak`, async () => {
          const before = db.snapshot();
          const result = await send(role, "b");
          expect(isDenied(result), `${result.status} ${result.text}`).toBe(true);
          expect(result.text).not.toSatisfy(mentionsSchoolB);
          expect(db.snapshot()).toEqual(before);
        });
      }

      for (const item of foreign) {
        if (item.roles && !item.roles.includes(role)) continue;
        it(`${method} ${path} sebagai ${role}: body ${JSON.stringify(item.body)} ditolak`, async () => {
          const before = db.snapshot();
          const result = await send(role, "a", item.body);
          expect([403, 404], `${result.status} ${result.text}`).toContain(result.status);
          expect(db.snapshot()).toEqual(before);
        });
      }
    }
  }
});

describe("pembuatan sesi absensi massal", () => {
  const seed = (body: Body = {}) =>
    call(attendanceSeed.POST, ADMIN, "POST", "/api/attendance/sessions/seed", {
      body: { dateFrom: MONDAY, dateTo: MONDAY, ...body },
    });
  const schoolBSessions = () =>
    db.rows("AttendanceSession").filter((row) => row.classId === "b-class").length;

  it("memakai tahun ajaran aktif dan jadwal sekolah sendiri", async () => {
    const result = await seed();
    expect(result.data).toMatchObject({ academicYearId: "a-year", createdSessions: 1 });
    expect(schoolBSessions()).toBe(1);
  });

  it("menolak tahun ajaran sekolah lain", async () => {
    const result = await seed({ academicYearId: "b-year" });
    expect(result.status).toBe(404);
    expect(schoolBSessions()).toBe(1);
  });

  it("tidak membuat sesi untuk kelas sekolah lain", async () => {
    const result = await seed({ classId: "b-class" });
    expect(result.data).toMatchObject({ candidateSlots: 0, createdSessions: 0 });
    expect(schoolBSessions()).toBe(1);
  });

  it("libur sekolah lain tidak meliburkan sekolah ini", async () => {
    const holiday = { title: "Libur", date: new Date(MONDAY), type: "HOLIDAY" };
    db.insert("CalendarEvent", { ...holiday, createdById: "b-admin" });
    expect((await seed()).data).toMatchObject({ createdSessions: 1, skippedByPolicy: 0 });
  });

  it("libur sekolah sendiri tetap berlaku", async () => {
    const holiday = { title: "Libur", date: new Date(MONDAY), type: "HOLIDAY" };
    db.insert("CalendarEvent", { ...holiday, createdById: "a-admin" });
    expect((await seed()).data).toMatchObject({ createdSessions: 0, skippedByPolicy: 1 });
  });
});

describe("data lama yang sudah telanjur tercampur", () => {
  it("event sendiri tidak menampilkan kelas sekolah lain", async () => {
    db.insert("CalendarEventClass", { eventId: "a-event-class", classId: "b-class" });
    const list = await call(events.GET, ADMIN, "GET", "/api/calendar/events");
    const detail = await call(event.GET, ADMIN, "GET", "/api/calendar/events/x", {
      params: { id: "a-event-class" },
    });
    expect(list.text).not.toSatisfy(mentionsSchoolB);
    expect(detail.data.classIds).toEqual(["a-class"]);
  });

  it("paket soal sendiri tidak membawa soal sekolah lain", async () => {
    db.insert("QuestionPackageItem", { packageId: "a-package", questionId: "b-question" });
    db.rows("AssignmentSubmission").length = 0;
    const list = await call(packages.GET, TEACHER, "GET", "/api/question-packages");
    const detail = await call(questionPackage.GET, TEACHER, "GET", "/api/question-packages/x", {
      params: { id: "a-package" },
    });
    await call(assignmentQuestions.PUT, TEACHER, "PUT", "/api/assignments/x/questions", {
      params: { id: "a-assignment" },
      body: { questionPackageId: "a-package" },
    });
    expect(list.data[0].questionIds).toEqual(["a-question"]);
    expect(detail.data.questionIds).toEqual(["a-question"]);
    expect(db.rows("AssignmentQuestion").map((row) => row.questionId)).toEqual(["a-question"]);
  });
});

describe("id berbentuk objek", () => {
  // Prisma menjalankan `{ set: "id" }` saat update, jadi tidak boleh lolos pemeriksaan.
  const sneaky = { set: "b-subject" };
  const updates: Array<[string, unknown, string]> = [
    ["assignments", assignment.PATCH, "a-assignment"],
    ["materials", material.PATCH, "a-material"],
    ["notes", note.PATCH, "a-note"],
    ["questions", question.PATCH, "a-question"],
  ];

  it.each(updates)("ditolak di /api/%s/[id]", async (name, handler, id) => {
    const before = db.snapshot();
    const result = await call(handler, ADMIN, "PATCH", `/api/${name}/${id}`, {
      params: { id },
      body: { subjectId: sneaky },
    });
    expect(result.status).toBe(403);
    expect(db.snapshot()).toEqual(before);
  });

  it("diabaikan di jadwal dan sesi absensi", async () => {
    const body = { subjectId: sneaky, classId: { set: "b-class" }, ...OVERRIDE };
    await call(schedule.PATCH, ADMIN, "PATCH", "/x", { params: { id: "a-schedule" }, body });
    await call(attendanceSession.PATCH, ADMIN, "PATCH", "/x", {
      params: { id: "a-session" },
      body,
    });
    for (const model of ["ClassSchedule", "AttendanceSession"]) {
      const row = db.rows(model).find((item) => String(item.id).startsWith("a-"));
      expect(row).toMatchObject({ classId: "a-class", subjectId: "a-subject" });
    }
  });
});

describe("pemilik soal tidak hilang", () => {
  const update = (body: Body) =>
    call(question.PATCH, TEACHER, "PATCH", "/api/questions/x", {
      params: { id: "a-question" },
      body,
    });
  const create = (body: Body) =>
    call(questions.POST, TEACHER, "POST", "/api/questions", {
      body: { type: "ESSAY", topic: "T", difficulty: "EASY", text: "S", ...body },
    });

  it("mengubah soal tanpa menyebut mapel tidak melepas mapelnya", async () => {
    expect((await update({ topic: "Baru" })).data.subjectId).toBe("a-subject");
  });

  it("nama mapel dicocokkan dengan mapel sekolah sendiri", async () => {
    db.insert("Subject", { id: "b-kimia", schoolId: "b-school", name: "Kimia" });
    db.insert("Subject", { id: "a-kimia", schoolId: "a-school", name: "Kimia" });
    expect((await create({ subject: "Kimia" })).data.subjectId).toBe("a-kimia");
    expect((await update({ subject: "Kimia" })).data.subjectId).toBe("a-kimia");
  });

  it("soal tanpa mapel yang dikenal ditolak, karena tidak punya pemilik", async () => {
    expect((await create({})).status).toBe(400);
    expect((await create({ subject: "Matematika (b)" })).status).toBe(400);
    expect((await update({ subject: "Matematika (b)" })).status).toBe(400);
  });
});
