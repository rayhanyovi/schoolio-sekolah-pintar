import { NextRequest } from "next/server";
import { ROLES, Role } from "@/lib/constants";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/server-auth";
import { db } from "./fake-prisma";

export type SchoolKey = "a" | "b";

const DAY_MS = 24 * 60 * 60 * 1000;
const CHECKSUM = "a".repeat(64);

/** Senin yang sama untuk kedua sekolah, dipakai jadwal dan seeding absensi. */
export const MONDAY = "2026-03-02";

/**
 * Isi satu sekolah lengkap. Semua id diawali `a-` atau `b-` dan semua teks
 * bebas memuat `(a)` atau `(b)`, jadi kebocoran gampang dicari di respons.
 */
const seedSchool = (key: SchoolKey) => {
  const id = (name: string) => `${key}-${name}`;
  const text = (value: string) => `${value} (${key})`;
  const now = Date.now();
  const add = (model: string, row: Record<string, unknown>) => db.insert(model, row);

  const schoolId = id("school");
  add("SchoolProfile", {
    id: schoolId,
    schoolCode: id("code"),
    name: text("Sekolah"),
    address: text("Alamat"),
    phone: "",
    email: "",
    website: "",
    principalName: text("Kepala"),
  });
  for (const role of ["ADMIN", "TEACHER", "STUDENT", "PARENT"] as const) {
    add("User", {
      id: id(role.toLowerCase()),
      name: text(role),
      email: `${id(role.toLowerCase())}@example.test`,
      role,
      schoolId,
      onboardingCompletedAt: new Date(now),
    });
  }
  // Tahun ajaran sekolah B lebih baru, jadi pencarian tanpa sekolah pasti salah pilih.
  add("AcademicYear", {
    id: id("year"),
    schoolId,
    year: "2025/2026",
    semester: key === "a" ? "ODD" : "EVEN",
    startDate: new Date(now - 200 * DAY_MS),
    endDate: new Date(now + 200 * DAY_MS),
    isActive: true,
    updatedAt: new Date(now + (key === "b" ? DAY_MS : 0)),
  });
  add("Class", {
    id: id("class"),
    schoolId,
    name: text("X"),
    grade: 10,
    section: "1",
    academicYearId: id("year"),
  });
  add("Subject", {
    id: id("subject"),
    schoolId,
    name: text("Matematika"),
    code: "MTK",
    category: "SCIENCE",
    hoursPerWeek: 4,
  });
  add("SubjectTeacher", { subjectId: id("subject"), teacherId: id("teacher") });
  add("SubjectClass", { subjectId: id("subject"), classId: id("class") });
  add("StudentProfile", { id: id("profile"), userId: id("student"), classId: id("class") });
  add("ParentStudent", { parentId: id("parent"), studentId: id("student") });

  add("ClassSchedule", {
    id: id("schedule"),
    classId: id("class"),
    subjectId: id("subject"),
    teacherId: id("teacher"),
    dayOfWeek: "MON",
    startTime: "07:00",
    endTime: "08:00",
  });
  add("AttendanceSession", {
    id: id("session"),
    sessionKey: id("session-key"),
    classId: id("class"),
    subjectId: id("subject"),
    teacherId: id("teacher"),
    takenByTeacherId: id("teacher"),
    date: new Date(now),
  });
  add("AttendanceRecord", {
    id: id("record"),
    sessionId: id("session"),
    studentId: id("student"),
    status: "PRESENT",
    note: text("Catatan absen"),
  });
  add("TeacherAttendance", {
    id: id("teacher-attendance"),
    teacherId: id("teacher"),
    date: new Date(now),
    status: "PRESENT",
    note: text("Hadir"),
  });

  add("Question", {
    id: id("question"),
    type: "ESSAY",
    subjectId: id("subject"),
    topic: text("Topik"),
    difficulty: "EASY",
    text: text("Soal"),
    points: 10,
  });
  add("QuestionPackage", {
    id: id("package"),
    name: text("Paket"),
    subjectId: id("subject"),
  });
  add("QuestionPackageItem", {
    packageId: id("package"),
    questionId: id("question"),
    position: 1,
  });
  add("Assignment", {
    id: id("assignment"),
    title: text("Tugas"),
    subjectId: id("subject"),
    teacherId: id("teacher"),
    dueDate: new Date(now + 10 * DAY_MS),
  });
  add("AssignmentClass", { assignmentId: id("assignment"), classId: id("class") });
  add("AssignmentSubmission", {
    id: id("submission"),
    assignmentId: id("assignment"),
    studentId: id("student"),
    status: "GRADED",
    grade: 80,
    feedback: text("Bagus"),
    submittedAt: new Date(now),
  });
  add("GradeWeight", {
    id: id("weight"),
    subjectId: id("subject"),
    classId: id("class"),
    semester: "ODD",
    homeworkWeight: 40,
    quizWeight: 20,
    examWeight: 20,
    practicalWeight: 20,
  });

  add("Material", {
    id: id("material"),
    title: text("Materi"),
    subjectId: id("subject"),
    classId: id("class"),
    teacherId: id("teacher"),
  });
  add("Material", {
    id: id("material-all"),
    title: text("Materi semua kelas"),
    subjectId: id("subject"),
    teacherId: id("teacher"),
  });
  add("UploadIntent", {
    id: id("intent"),
    materialId: id("material"),
    uploadedById: id("teacher"),
    fileName: "berkas.pdf",
    fileType: "application/pdf",
    sizeBytes: 10,
    checksumSha256: CHECKSUM,
    uploadedSizeBytes: 10,
    uploadedChecksumSha256: CHECKSUM,
    storageKey: id("storage-key"),
    uploadTokenHash: "hash",
    status: "UPLOADED",
    expiresAt: new Date(now + DAY_MS),
  });
  add("UploadIntent", {
    id: id("intent-done"),
    materialId: id("material"),
    uploadedById: id("teacher"),
    fileName: "berkas.pdf",
    fileType: "application/pdf",
    sizeBytes: 10,
    checksumSha256: CHECKSUM,
    storageKey: id("storage-key-done"),
    uploadTokenHash: "hash",
    status: "CONFIRMED",
    expiresAt: new Date(now + DAY_MS),
  });
  add("MaterialAttachment", {
    id: id("attachment"),
    materialId: id("material"),
    fileName: text("berkas"),
    fileType: "application/pdf",
    storageKey: id("storage-key-done"),
    uploadIntentId: id("intent-done"),
  });

  add("ForumThread", {
    id: id("thread"),
    title: text("Diskusi"),
    content: text("Isi"),
    subjectId: id("subject"),
    authorId: id("student"),
    authorRole: "STUDENT",
  });
  add("ForumReply", {
    id: id("reply"),
    threadId: id("thread"),
    content: text("Balasan"),
    authorId: id("student"),
    authorRole: "STUDENT",
  });
  add("Note", {
    id: id("note"),
    title: text("Catatan kelas"),
    content: text("Isi"),
    subjectId: id("subject"),
    classId: id("class"),
    authorId: id("teacher"),
    visibility: "CLASS",
  });
  add("Note", {
    id: id("note-private"),
    title: text("Catatan pribadi"),
    content: text("Isi"),
    authorId: id("teacher"),
  });

  // Tiga bentuk event: satu sekolah, per kelas, dan per kelas yang pembuatnya sudah dihapus.
  add("CalendarEvent", {
    id: id("event"),
    title: text("Upacara"),
    date: new Date(now),
    type: "ACTIVITY",
    createdById: id("admin"),
  });
  add("CalendarEvent", {
    id: id("event-class"),
    title: text("Kegiatan kelas"),
    date: new Date(now),
    type: "ACTIVITY",
    createdById: id("teacher"),
  });
  add("CalendarEventClass", { eventId: id("event-class"), classId: id("class") });
  add("CalendarEvent", {
    id: id("event-orphan"),
    title: text("Kegiatan lama"),
    date: new Date(now),
    type: "ACTIVITY",
  });
  add("CalendarEventClass", { eventId: id("event-orphan"), classId: id("class") });
};

export const seedTwoSchools = () => {
  db.reset();
  seedSchool("a");
  seedSchool("b");
};

export const requestAs = async (
  role: Role,
  method: string,
  path: string,
  body?: unknown,
  school: SchoolKey | null = "a"
) => {
  const token = await createSessionToken({
    userId: `${school ?? "none"}-${role.toLowerCase()}`,
    name: role,
    role,
    canUseDebugPanel: false,
    onboardingCompleted: true,
    schoolId: school ? `${school}-school` : null,
  });
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: {
      cookie: `${SESSION_COOKIE_NAME}=${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
};

/** Ada data milik sekolah B di respons, dari id (`b-...`) atau teks (`(b)`). */
export const mentionsSchoolB = (payload: string) => /"b-|\(b\)/.test(payload);
export const mentionsSchoolA = (payload: string) => /"a-|\(a\)/.test(payload);

export const ALL_ROLES: Role[] = [
  ROLES.ADMIN,
  ROLES.TEACHER,
  ROLES.STUDENT,
  ROLES.PARENT,
];
export const STAFF: Role[] = [ROLES.ADMIN, ROLES.TEACHER];
