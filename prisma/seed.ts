/*
 * Fills the database with a demo school that has been running for about a year,
 * counted back from the day this is run. EMPTIES EVERY SCHOOL TABLE FIRST.
 */
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient, Role, type Prisma } from "@prisma/client";
import { buildAttendanceSessionKey } from "../lib/attendance-session-key";
import { resolveDatabaseUrl } from "../lib/database-url";
import { DEMO_CATALOG } from "../lib/demo-catalog";
import { hashPassword } from "../lib/password";
import { addSampleAnswers } from "./sample-answers";
import { addSampleFiles } from "./sample-files";
import {
  CONTENT,
  FEEDBACK,
  FIRST_NAMES,
  LAST_NAMES,
  PARENT_NAMES,
  STUDENT_NOTES,
  TALKS,
  OWN_NOTES,
  TEACHER_NOTES,
} from "./seed-content";

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: resolveDatabaseUrl(),
    },
  },
});

const DEMO_PASSWORD = DEMO_CATALOG.password;
const DEMO_DOC_PATH = path.resolve(process.cwd(), "docs", "DEMO_CREDENTIALS.md");

const SCHOOL = DEMO_CATALOG.templateSchool;

const MAJORS = [
  {
    code: "MIPA",
    name: "Matematika dan Ilmu Pengetahuan Alam",
    description: "Program peminatan sains untuk jenjang SMA.",
  },
  {
    code: "IPS",
    name: "Ilmu Pengetahuan Sosial",
    description: "Program peminatan sosial dan humaniora untuk jenjang SMA.",
  },
];

const SCHEDULE_TEMPLATES = [
  { name: "Jam 1", startTime: "07:00", endTime: "07:45", duration: 45, isBreak: false, position: 1 },
  { name: "Jam 2", startTime: "07:45", endTime: "08:30", duration: 45, isBreak: false, position: 2 },
  { name: "Jam 3", startTime: "08:30", endTime: "09:15", duration: 45, isBreak: false, position: 3 },
  { name: "Jam 4", startTime: "09:15", endTime: "10:00", duration: 45, isBreak: false, position: 4 },
  { name: "Istirahat 1", startTime: "10:00", endTime: "10:20", duration: 20, isBreak: true, position: 5 },
  { name: "Jam 5", startTime: "10:20", endTime: "11:05", duration: 45, isBreak: false, position: 6 },
  { name: "Jam 6", startTime: "11:05", endTime: "11:50", duration: 45, isBreak: false, position: 7 },
  { name: "Istirahat 2", startTime: "11:50", endTime: "12:30", duration: 40, isBreak: true, position: 8 },
  { name: "Jam 7", startTime: "12:30", endTime: "13:15", duration: 45, isBreak: false, position: 9 },
  { name: "Jam 8", startTime: "13:15", endTime: "14:00", duration: 45, isBreak: false, position: 10 },
];

const STAFF = [
  {
    identifier: "admin.sekolah",
    email: "nur.aisyah@alhikmahnusantara.sch.id",
    name: "Nur Aisyah Rahma",
    role: Role.ADMIN,
    phone: "0812-7000-1001",
    address: "Sleman, DI Yogyakarta",
    bio: "Kepala sekolah yang memimpin operasional akademik dan implementasi Schoolio.",
  },
  {
    identifier: "admin.kurikulum",
    email: "hendra.prasetyo@alhikmahnusantara.sch.id",
    name: "Hendra Prasetyo",
    role: Role.ADMIN,
    phone: "0812-7000-1002",
    address: "Mlati, DI Yogyakarta",
    bio: "Wakil kepala sekolah bidang kurikulum dan penjadwalan akademik.",
  },
  {
    identifier: "guru.siska",
    email: "siska.maharani@alhikmahnusantara.sch.id",
    name: "Siska Maharani",
    role: Role.TEACHER,
    phone: "0812-7100-2001",
    address: "Depok, DI Yogyakarta",
    bio: "Guru Bahasa Indonesia dan pembina literasi sekolah.",
    title: "S.Pd.",
  },
  {
    identifier: "guru.yoga",
    email: "yoga.pratama@alhikmahnusantara.sch.id",
    name: "Yoga Pratama",
    role: Role.TEACHER,
    phone: "0812-7100-2002",
    address: "Ngaglik, DI Yogyakarta",
    bio: "Guru Bahasa Inggris dan koordinator English Club.",
    title: "S.Pd.",
  },
  {
    identifier: "guru.ahmad",
    email: "ahmad.fauzan@alhikmahnusantara.sch.id",
    name: "Ahmad Fauzan",
    role: Role.TEACHER,
    phone: "0812-7100-2003",
    address: "Gamping, DI Yogyakarta",
    bio: "Guru Matematika wajib dan pembina olimpiade sains.",
    title: "S.Si.",
  },
  {
    identifier: "guru.hana",
    email: "hana.rosyidah@alhikmahnusantara.sch.id",
    name: "Hana Rosyidah",
    role: Role.TEACHER,
    phone: "0812-7100-2004",
    address: "Kalasan, DI Yogyakarta",
    bio: "Guru Informatika dan pengampu laboratorium komputer.",
    title: "M.Kom.",
  },
  {
    identifier: "guru.deni",
    email: "deni.kurniawan@alhikmahnusantara.sch.id",
    name: "Deni Kurniawan",
    role: Role.TEACHER,
    phone: "0812-7100-2005",
    address: "Seyegan, DI Yogyakarta",
    bio: "Guru Fisika dan wali kelas XI MIPA 1.",
    title: "S.Pd.",
  },
  {
    identifier: "guru.ratih",
    email: "ratih.permatasari@alhikmahnusantara.sch.id",
    name: "Ratih Permatasari",
    role: Role.TEACHER,
    phone: "0812-7100-2006",
    address: "Prambanan, DI Yogyakarta",
    bio: "Guru Biologi dan wali kelas X MIPA 1.",
    title: "S.Pd.",
  },
  {
    identifier: "guru.nanda",
    email: "nanda.putra@alhikmahnusantara.sch.id",
    name: "Nanda Putra",
    role: Role.TEACHER,
    phone: "0812-7100-2007",
    address: "Berbah, DI Yogyakarta",
    bio: "Guru Kimia dan koordinator praktikum MIPA.",
    title: "S.Si.",
  },
  {
    identifier: "guru.rina",
    email: "rina.kartikasari@alhikmahnusantara.sch.id",
    name: "Rina Kartikasari",
    role: Role.TEACHER,
    phone: "0812-7100-2008",
    address: "Kotagede, DI Yogyakarta",
    bio: "Guru Sejarah Indonesia dan wali kelas X IPS 1.",
    title: "S.Pd.",
  },
  {
    identifier: "guru.fitri",
    email: "fitri.amelia@alhikmahnusantara.sch.id",
    name: "Fitri Amelia",
    role: Role.TEACHER,
    phone: "0812-7100-2009",
    address: "Bantul, DI Yogyakarta",
    bio: "Guru Ekonomi dan pembina kewirausahaan siswa.",
    title: "S.E.",
  },
  {
    identifier: "guru.bagas",
    email: "bagas.satya@alhikmahnusantara.sch.id",
    name: "Bagas Satya",
    role: Role.TEACHER,
    phone: "0812-7100-2010",
    address: "Kasihan, DI Yogyakarta",
    bio: "Guru Geografi dan wali kelas XI IPS 1.",
    title: "S.Pd.",
  },
  {
    identifier: "guru.mira",
    email: "mira.lestari@alhikmahnusantara.sch.id",
    name: "Mira Lestari",
    role: Role.TEACHER,
    phone: "0812-7100-2011",
    address: "Piyungan, DI Yogyakarta",
    bio: "Guru Sosiologi dan pembina OSIS bidang advokasi.",
    title: "S.Pd.",
  },
  {
    identifier: "guru.bima",
    email: "bima.ardian@alhikmahnusantara.sch.id",
    name: "Bima Ardian",
    role: Role.TEACHER,
    phone: "0812-7100-2012",
    address: "Ngemplak, DI Yogyakarta",
    bio: "Guru Pendidikan Pancasila dan koordinator projek profil pelajar Pancasila.",
    title: "M.Pd.",
  },
] as const;

type DemoSubject = {
  code: string;
  name: string;
  category: "LANGUAGE" | "SCIENCE" | "SOCIAL";
  color: string;
  appliesToAllMajors: boolean;
  teacherIdentifiers: readonly string[];
  majorCodes?: readonly ("MIPA" | "IPS")[];
};

const SUBJECTS: readonly DemoSubject[] = [
  {
    code: "BIND",
    name: "Bahasa Indonesia",
    category: "LANGUAGE" as const,
    color: "bg-rose-500",
    appliesToAllMajors: true,
    teacherIdentifiers: ["guru.siska"],
  },
  {
    code: "BING",
    name: "Bahasa Inggris",
    category: "LANGUAGE" as const,
    color: "bg-sky-500",
    appliesToAllMajors: true,
    teacherIdentifiers: ["guru.yoga"],
  },
  {
    code: "MTKW",
    name: "Matematika",
    category: "SCIENCE" as const,
    color: "bg-emerald-500",
    appliesToAllMajors: true,
    teacherIdentifiers: ["guru.ahmad"],
  },
  {
    code: "INFO",
    name: "Informatika",
    category: "SCIENCE" as const,
    color: "bg-indigo-500",
    appliesToAllMajors: true,
    teacherIdentifiers: ["guru.hana"],
  },
  {
    code: "PPKN",
    name: "Pendidikan Pancasila",
    category: "SOCIAL" as const,
    color: "bg-amber-500",
    appliesToAllMajors: true,
    teacherIdentifiers: ["guru.bima"],
  },
  {
    code: "FIS",
    name: "Fisika",
    category: "SCIENCE" as const,
    color: "bg-cyan-600",
    appliesToAllMajors: false,
    majorCodes: ["MIPA"],
    teacherIdentifiers: ["guru.deni"],
  },
  {
    code: "BIO",
    name: "Biologi",
    category: "SCIENCE" as const,
    color: "bg-lime-600",
    appliesToAllMajors: false,
    majorCodes: ["MIPA"],
    teacherIdentifiers: ["guru.ratih"],
  },
  {
    code: "KIM",
    name: "Kimia",
    category: "SCIENCE" as const,
    color: "bg-violet-600",
    appliesToAllMajors: false,
    majorCodes: ["MIPA"],
    teacherIdentifiers: ["guru.nanda"],
  },
  {
    code: "SEJ",
    name: "Sejarah Indonesia",
    category: "SOCIAL" as const,
    color: "bg-orange-600",
    appliesToAllMajors: false,
    majorCodes: ["IPS"],
    teacherIdentifiers: ["guru.rina"],
  },
  {
    code: "EKO",
    name: "Ekonomi",
    category: "SOCIAL" as const,
    color: "bg-yellow-600",
    appliesToAllMajors: false,
    majorCodes: ["IPS"],
    teacherIdentifiers: ["guru.fitri"],
  },
  {
    code: "GEO",
    name: "Geografi",
    category: "SOCIAL" as const,
    color: "bg-teal-600",
    appliesToAllMajors: false,
    majorCodes: ["IPS"],
    teacherIdentifiers: ["guru.bagas"],
  },
  {
    code: "SOS",
    name: "Sosiologi",
    category: "SOCIAL" as const,
    color: "bg-fuchsia-600",
    appliesToAllMajors: false,
    majorCodes: ["IPS"],
    teacherIdentifiers: ["guru.mira"],
  },
] as const;

type Major = "MIPA" | "IPS";
type Grade = 10 | 11 | 12;

const CLASSES: readonly {
  key: string;
  name: string;
  grade: Grade;
  major: Major;
  room: string;
  homeroom: string;
}[] = [
  { key: "xmipa1", name: "X MIPA 1", grade: 10, major: "MIPA", room: "Gedung A - 201", homeroom: "guru.ratih" },
  { key: "xips1", name: "X IPS 1", grade: 10, major: "IPS", room: "Gedung A - 205", homeroom: "guru.rina" },
  { key: "ximipa1", name: "XI MIPA 1", grade: 11, major: "MIPA", room: "Gedung B - 302", homeroom: "guru.deni" },
  { key: "xiips1", name: "XI IPS 1", grade: 11, major: "IPS", room: "Gedung B - 306", homeroom: "guru.bagas" },
  { key: "xiimipa1", name: "XII MIPA 1", grade: 12, major: "MIPA", room: "Gedung C - 401", homeroom: "guru.nanda" },
  { key: "xiiips1", name: "XII IPS 1", grade: 12, major: "IPS", room: "Gedung C - 405", homeroom: "guru.mira" },
];

const CLASS_SIZE = 12;

type Gender = "FEMALE" | "MALE";
/** The students the demo accounts and its documentation mention by name. */
const NAMED_STUDENTS: Record<string, readonly [string, string, Gender][]> = {
  xmipa1: [
    ["Alya Safitri", "Budi Safitri", "FEMALE"],
    ["Fikri Maulana", "Rina Maulana", "MALE"],
    ["Nadira Putri", "Dedi Putra", "FEMALE"],
    ["Rafi Hidayat", "Maya Hidayat", "MALE"],
    ["Salma Khairunnisa", "Rizal Khairuddin", "FEMALE"],
    ["Tegar Ramadhan", "Santi Ramadhan", "MALE"],
  ],
  xips1: [
    ["Citra Lestari", "Joko Lestari", "FEMALE"],
    ["Dava Prakoso", "Murni Prakoso", "MALE"],
    ["Intan Permata", "Heri Permata", "FEMALE"],
    ["Kevin Saputra", "Lina Saputra", "MALE"],
    ["Nabila Zahra", "Arif Zahra", "FEMALE"],
    ["Reza Firmansyah", "Tuti Firmansyah", "MALE"],
  ],
  ximipa1: [
    ["Anindya Larasati", "Rudy Larasati", "FEMALE"],
    ["Farrel Akbar", "Nina Akbar", "MALE"],
    ["Ghea Maharani", "Agus Maharana", "FEMALE"],
    ["Mikail Fadhil", "Dewi Fadhilah", "MALE"],
    ["Putri Azzahra", "Slamet Azzam", "FEMALE"],
    ["Zidan Pratama", "Meli Pratama", "MALE"],
  ],
  xiips1: [
    ["Bintang Salsabila", "Hari Salsabila", "FEMALE"],
    ["Dinda Amalia", "Roni Amalia", "FEMALE"],
    ["Luthfi Alfarizi", "Indah Alfarizi", "MALE"],
    ["Rara Puspaningrum", "Yanto Puspa", "FEMALE"],
    ["Syifa Aulia", "Nur Auliawan", "FEMALE"],
    ["Vino Pranata", "Rika Pranata", "MALE"],
  ],
};

/** Double lessons a week. A class has 22: four a day, three on Friday and Saturday. */
const LESSONS_A_WEEK: Record<string, number> = {
  BIND: 3, BING: 3, MTKW: 3, INFO: 2, PPKN: 2,
  FIS: 3, BIO: 3, KIM: 3,
  SEJ: 2, EKO: 3, GEO: 2, SOS: 2,
};
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const BLOCKS = [
  { startTime: "07:00", endTime: "08:30" },
  { startTime: "08:30", endTime: "10:00" },
  { startTime: "10:20", endTime: "11:50" },
  { startTime: "12:30", endTime: "14:00" },
] as const;
const SLOTS = DAYS.flatMap((_, day) =>
  BLOCKS.slice(0, day < 4 ? 4 : 3).map((__, block) => ({ day, block })),
);

/* ---- chance, the same on every run ---- */

const seededRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const random = seededRandom(20260713);
const chance = (part: number) => random() < part;
const between = (low: number, high: number) =>
  low + Math.floor(random() * (high - low + 1));
const pick = <T>(items: readonly T[]): T =>
  items[Math.floor(random() * items.length)];
const newId = () => `c${randomUUID().replace(/-/g, "").slice(0, 24)}`;

/* ---- dates ----
   A day is stored as midnight UTC, the way the attendance page saves it.
   Everything is counted from today, so the school is always mid-semester. */

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date();
const TODAY = new Date(
  `${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(NOW)}T00:00:00.000Z`,
);
const plus = (day: Date, days: number) => new Date(day.getTime() + days * DAY);
/** A time on that day in Jakarta. */
const at = (day: Date, time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(day.getTime() + ((hours - 7) * 60 + minutes) * 60_000);
};
const key = (day: Date) => day.toISOString().slice(0, 10);
const daysAgo = (days: number, time = "09:00") => at(plus(TODAY, -days), time);
/** Nothing in the past may be dated after this moment. */
const past = (date: Date) =>
  date > NOW ? new Date(NOW.getTime() - 5 * 60_000) : date;

const MONDAY = plus(TODAY, -((TODAY.getUTCDay() + 6) % 7));

const semesterName = (start: Date) => {
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  return month >= 5 && month <= 10
    ? { year: `${year}/${year + 1}`, semester: "ODD" as const }
    : month === 11
      ? { year: `${year}/${year + 1}`, semester: "EVEN" as const }
      : { year: `${year - 1}/${year}`, semester: "EVEN" as const };
};
const CURRENT = {
  start: plus(MONDAY, -23 * 7),
  end: plus(MONDAY, 3 * 7 + 5),
  midterm: 10,
  isActive: true,
};
const PREVIOUS = {
  start: plus(CURRENT.start, -27 * 7),
  end: plus(CURRENT.start, -23),
  midterm: 9,
  isActive: false,
};

const HOLIDAYS: Record<string, string> = {
  "2026-01-01": "Tahun Baru 2026",
  "2026-01-16": "Isra Mikraj",
  "2026-02-17": "Tahun Baru Imlek",
  "2026-03-19": "Hari Suci Nyepi",
  "2026-04-03": "Wafat Yesus Kristus",
  "2026-05-01": "Hari Buruh",
  "2026-05-14": "Kenaikan Yesus Kristus",
  "2026-05-27": "Idul Adha",
  "2026-06-01": "Hari Lahir Pancasila",
  "2026-06-16": "Tahun Baru Islam",
  "2026-08-17": "Hari Kemerdekaan",
  "2026-08-25": "Maulid Nabi Muhammad",
  "2026-12-25": "Hari Raya Natal",
  "2027-01-01": "Tahun Baru 2027",
};
const EID_BREAK = { from: "2026-03-20", to: "2026-03-28" };
const isSchoolDay = (day: Date) =>
  day.getUTCDay() !== 0 &&
  !HOLIDAYS[key(day)] &&
  !(key(day) >= EID_BREAK.from && key(day) <= EID_BREAK.to);
const nextSchoolDay = (day: Date) => {
  while (!isSchoolDay(day)) day = plus(day, 1);
  return day;
};

/* ---- the timetable ---- */

const subjectsOf = (major: Major) =>
  SUBJECTS.filter(
    (subject) => subject.appliesToAllMajors || subject.majorCodes?.includes(major),
  );

/**
 * Fills each class's week so that no teacher is in two rooms at once and no
 * class has a subject twice in a day. Starts at random and keeps swapping.
 */
const buildTimetable = () => {
  const weeks = CLASSES.map((classroom) =>
    subjectsOf(classroom.major)
      .flatMap((subject) => Array<string>(LESSONS_A_WEEK[subject.code]).fill(subject.code))
      .sort(() => random() - 0.5),
  );
  const cost = () => {
    let total = 0;
    SLOTS.forEach((_, slot) => {
      const taught = weeks.map((week) => week[slot]);
      total += 10 * (taught.length - new Set(taught).size);
    });
    for (const week of weeks) {
      DAYS.forEach((_, day) => {
        const taught = week.filter((__, slot) => SLOTS[slot].day === day);
        total += 3 * (taught.length - new Set(taught).size);
      });
    }
    // The teacher in the public demo should have something to show every day.
    DAYS.forEach((_, day) => {
      const teaches = weeks.some((week) =>
        week.some((code, slot) => code === "FIS" && SLOTS[slot].day === day),
      );
      if (!teaches) total += 5;
    });
    return total;
  };

  let current = cost();
  for (let heat = 6; current > 0 && heat > 0.02; heat *= 0.9999) {
    const week = pick(weeks);
    const a = between(0, SLOTS.length - 1);
    const b = between(0, SLOTS.length - 1);
    [week[a], week[b]] = [week[b], week[a]];
    const next = cost();
    if (next <= current || random() < Math.exp((current - next) / heat)) {
      current = next;
    } else {
      [week[a], week[b]] = [week[b], week[a]];
    }
  }
  if (current > 0) throw new Error("Jadwal bentrok, coba angka acak lain.");
  return weeks;
};

/* ---- database ---- */

const truncateTables = async () => {
  const tables = [
    "AttendanceRecord", "TeacherAttendance", "AttendanceSession",
    "AssignmentSubmission", "AssignmentQuestion", "AssignmentClass", "Assignment",
    "MaterialAttachment", "UploadScanJob", "UploadIntent", "Material",
    "ForumReply", "ForumThread", "Note", "CalendarEventClass", "CalendarEvent",
    "ClassSchedule", "GradeWeight", "SubjectTeacher", "SubjectClass",
    "SubjectMajor", "Subject", "StudentClassEnrollment", "StudentProfile",
    "TeacherProfile", "ParentProfile", "ParentStudent", "Class",
    "ReportCardSnapshot", "AcademicYear", "MajorTeacher", "Major",
    "ScheduleTemplate", "Notification", "NotificationPreference", "ParentInvite",
    "QuestionPackageItem", "QuestionPackage", "Question", "PasswordResetToken",
    "AuthCredential", "AuditLog", "SystemHeartbeat", "DemoInstance", "User",
    "SchoolProfile",
  ];
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tables.map((table) => `"${table}"`).join(", ")} CASCADE;`,
  );
};

const inBatches = async <T>(rows: T[], write: (batch: T[]) => Promise<unknown>) => {
  for (let start = 0; start < rows.length; start += 1000) {
    await write(rows.slice(start, start + 1000));
  }
};

/* ---- people ---- */

type Account = {
  id: string;
  identifier: string;
  email: string;
  name: string;
  role: Role;
  createdAt: Date;
  gender?: Gender;
  phone?: string;
  address?: string;
  bio?: string;
  title?: string;
};
type Student = Account & {
  parent: Account;
  /** Which class they are in now; null once they have graduated. */
  classKey: string | null;
  /** How well they do, around which their marks fall. */
  level: number;
  /** How often they are in class. */
  presence: number;
};

const firstNames = {
  FEMALE: [...FIRST_NAMES.FEMALE],
  MALE: [...FIRST_NAMES.MALE],
};

const makeStudents = (
  group: string,
  classKey: string | null,
  createdAt: Date,
): Student[] =>
  Array.from({ length: CLASS_SIZE }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    const known = NAMED_STUDENTS[group]?.[index];
    const gender: Gender = known?.[2] ?? (index % 2 ? "MALE" : "FEMALE");
    const lastName = pick(LAST_NAMES);
    const name = known?.[0] ?? `${firstNames[gender].shift()} ${lastName}`;
    const isPublicStudent = group === "xmipa1" && index === 0;
    const account = (prefix: string, role: Role, who: string): Account => ({
      id: newId(),
      identifier: `${prefix}.${group}.${number}`,
      email: `${prefix}.${group}.${number}@demo.schoolio.id`,
      name: who,
      role,
      createdAt: new Date(createdAt.getTime() + index * 60_000),
      address: pick(["Depok", "Mlati", "Gamping", "Ngaglik", "Kalasan", "Godean", "Kasihan"]) + ", DI Yogyakarta",
    });
    return {
      ...account("siswa", Role.STUDENT, name),
      gender,
      parent: {
        ...account("ortu", Role.PARENT, known?.[1] ?? `${pick(PARENT_NAMES)} ${lastName}`),
        phone: `0813-${between(1000, 9999)}-${between(1000, 9999)}`,
      },
      classKey,
      level: isPublicStudent ? 86 : between(70, 93),
      presence: isPublicStudent ? 0.985 : 0.93 + random() * 0.06,
    };
  });

const createAccounts = async (accounts: Account[], schoolId: string) => {
  await prisma.user.createMany({
    data: accounts.map((account) => {
      const [firstName, ...rest] = account.name.split(" ");
      return {
        id: account.id,
        schoolId,
        email: account.email,
        name: account.name,
        firstName,
        lastName: rest.join(" ") || null,
        role: account.role,
        phone: account.phone ?? null,
        address: account.address ?? null,
        bio: account.bio ?? null,
        createdAt: account.createdAt,
        onboardingCompletedAt: account.createdAt,
        roleSelectedAt: account.createdAt,
      };
    }),
  });
  await prisma.authCredential.createMany({
    data: await Promise.all(
      accounts.map(async (account) => ({
        userId: account.id,
        identifier: account.identifier,
        ...(await hashPassword(DEMO_PASSWORD)),
        createdAt: account.createdAt,
      })),
    ),
  });
  await prisma.notificationPreference.createMany({
    data: accounts.map((account) => ({ userId: account.id })),
  });
};

/* ---- the printed list of accounts ---- */

const buildDemoCredentialsMarkdown = (
  staff: Account[],
  students: Student[],
  semester: string,
) => {
  const row = (...cells: string[]) => `| ${cells.join(" | ")} |`;
  const code = (value: string) => `\`${value}\``;
  const table = (heads: string[], rows: string[]) => [
    row(...heads),
    `|${heads.map(() => "---").join("|")}|`,
    ...rows,
    "",
  ];
  const people = (accounts: Account[]) =>
    table(
      ["Nama", "Identifier", "Email", "Password"],
      accounts.map((account) =>
        row(account.name, code(account.identifier), account.email, code(DEMO_PASSWORD)),
      ),
    );
  const families = (group: Student[]) =>
    table(
      ["Siswa", "Identifier Siswa", "Orang Tua", "Identifier Ortu", "Password"],
      group.map((student) =>
        row(student.name, code(student.identifier), student.parent.name, code(student.parent.identifier), code(DEMO_PASSWORD)),
      ),
    );

  return [
    "# Demo Credentials",
    "",
    `Dokumen ini dibuat untuk dataset seed demo **${SCHOOL.name}**.`,
    "",
    "## Ringkasan",
    "",
    `- Sekolah: **${SCHOOL.name}**`,
    `- Kode sekolah: ${code(SCHOOL.schoolCode)}`,
    `- Semester aktif: **${semester}**`,
    `- Password semua akun demo: ${code(DEMO_PASSWORD)}`,
    "- Semua identifier login menggunakan huruf kecil.",
    "",
    "## Peran Demo Publik",
    "",
    ...table(
      ["Peran", "Nama", "Identifier", "Email", "Password"],
      DEMO_CATALOG.publicRoles.map((account) =>
        row(account.label, account.name, code(account.identifier), account.email, code(DEMO_PASSWORD)),
      ),
    ),
    "## Admin",
    "",
    ...people(staff.filter((account) => account.role === Role.ADMIN)),
    "## Guru",
    "",
    ...people(staff.filter((account) => account.role === Role.TEACHER)),
    "## Siswa dan Orang Tua",
    "",
    ...CLASSES.flatMap((classroom) => [
      `### ${classroom.name}`,
      "",
      ...families(students.filter((student) => student.classKey === classroom.key)),
    ]),
    "### Lulus tahun lalu",
    "",
    ...families(students.filter((student) => !student.classKey)),
    "## Catatan Demo",
    "",
    "- Akun siswa dan orang tua sudah saling terhubung.",
    "- Semua akun sudah melewati onboarding dan siap login.",
    "- Isinya sekitar satu tahun kegiatan sekolah, dihitung mundur dari hari seed dijalankan.",
    "",
  ].join("\n");
};

/* ---- the school ---- */

async function main() {
  await truncateTables();

  const school = await prisma.schoolProfile.create({
    data: { ...SCHOOL, createdAt: plus(PREVIOUS.start, -21) },
  });

  const semesters = [
    { ...PREVIOUS, ...semesterName(PREVIOUS.start), id: newId() },
    { ...CURRENT, ...semesterName(CURRENT.start), id: newId() },
  ];
  const [previous, current] = semesters;
  await prisma.academicYear.createMany({
    data: semesters.map((item) => ({
      id: item.id,
      schoolId: school.id,
      year: item.year,
      semester: item.semester,
      startDate: item.start,
      endDate: item.end,
      isActive: item.isActive,
      createdAt: plus(item.start, -14),
    })),
  });
  await prisma.scheduleTemplate.createMany({
    data: SCHEDULE_TEMPLATES.map((slot) => ({ schoolId: school.id, ...slot })),
  });

  const majors = MAJORS.map((major) => ({ ...major, id: newId(), schoolId: school.id }));
  await prisma.major.createMany({ data: majors });
  const majorId = (code: string) => majors.find((major) => major.code === code)!.id;

  /* people */
  const staff: Account[] = STAFF.map((person, index) => ({
    ...person,
    id: newId(),
    createdAt: at(plus(PREVIOUS.start, -14), `09:${String(index).padStart(2, "0")}`),
  }));
  const staffId = (identifier: string) =>
    staff.find((person) => person.identifier === identifier)!.id;
  const teachers = staff.filter((person) => person.role === Role.TEACHER);
  const adminId = staffId("admin.kurikulum");
  const teacherOf = new Map(
    SUBJECTS.map((subject) => [subject.code, staffId(subject.teacherIdentifiers[0])]),
  );

  const joinedLastYear = at(plus(PREVIOUS.start, -7), "10:00");
  const joinedThisYear = at(plus(CURRENT.start, -10), "10:00");
  const students = [
    ...CLASSES.flatMap((classroom) =>
      makeStudents(
        classroom.key,
        classroom.key,
        classroom.grade === 10 ? joinedThisYear : joinedLastYear,
      ),
    ),
    ...makeStudents("alumnimipa", null, joinedLastYear),
    ...makeStudents("alumniips", null, joinedLastYear),
  ];
  await createAccounts(
    [...staff, ...students, ...students.map((student) => student.parent)],
    school.id,
  );
  await prisma.teacherProfile.createMany({
    data: teachers.map((teacher) => ({ userId: teacher.id, title: teacher.title })),
  });
  await prisma.parentProfile.createMany({
    data: students.map((student) => ({ userId: student.parent.id })),
  });
  await prisma.parentStudent.createMany({
    data: students.map((student) => ({ parentId: student.parent.id, studentId: student.id })),
  });

  /* classes: this year's, and last year's with everyone one grade lower */
  const rosterNow = (classKey: string) =>
    students.filter((student) => student.classKey === classKey);
  const oneGradeUp = (grade: Grade, major: Major) =>
    grade === 12
      ? students.filter((student) =>
          student.identifier.includes(major === "MIPA" ? ".alumnimipa." : ".alumniips."),
        )
      : rosterNow(
          CLASSES.find((item) => item.grade === grade + 1 && item.major === major)!.key,
        );
  const classes = semesters.flatMap((semester) =>
    CLASSES.map((classroom) => ({
      ...classroom,
      id: newId(),
      semester,
      roster: semester.isActive
        ? rosterNow(classroom.key)
        : oneGradeUp(classroom.grade, classroom.major),
    })),
  );
  await prisma.class.createMany({
    data: classes.map(({ id, name, grade, major, homeroom, semester, roster }) => {
      const maleCount = roster.filter((student) => student.gender === "MALE").length;
      return {
        id, name, grade, major,
        schoolId: school.id,
        section: "1",
        academicYearId: semester.id,
        homeroomTeacherId: staffId(homeroom),
        studentCount: roster.length,
        maleCount,
        femaleCount: roster.length - maleCount,
        createdAt: plus(semester.start, -12),
      };
    }),
  });
  await prisma.studentProfile.createMany({
    data: students.map((student) => ({
      userId: student.id,
      gender: student.gender,
      classId: student.classKey
        ? classes.find((item) => item.semester === current && item.key === student.classKey)!.id
        : null,
      status: student.classKey ? ("ACTIVE" as const) : ("GRADUATED" as const),
      createdAt: student.createdAt,
    })),
  });
  await prisma.studentClassEnrollment.createMany({
    data: classes.flatMap(({ id, semester, roster }) =>
      roster.map((student) => ({
        studentId: student.id,
        classId: id,
        academicYearId: semester.id,
        startedAt: semester.start,
        endedAt: semester.isActive ? null : semester.end,
      })),
    ),
  });

  /* subjects and the question bank */
  const subjects = SUBJECTS.map((subject) => ({
    ...subject,
    id: newId(),
    packageId: newId(),
    questions: {
      MCQ: CONTENT[subject.code].mcq.map(() => newId()),
      ESSAY: [newId()],
      FILE: [] as string[],
    },
  }));
  const subjectOf = (code: string) => subjects.find((subject) => subject.code === code)!;
  await prisma.subject.createMany({
    data: subjects.map((subject) => ({
      id: subject.id,
      schoolId: school.id,
      name: subject.name,
      code: subject.code,
      category: subject.category,
      description: `${CONTENT[subject.code].topics[10][0]} sampai ${CONTENT[subject.code].topics[12][7]}.`,
      color: subject.color,
      hoursPerWeek: LESSONS_A_WEEK[subject.code] * 2,
      appliesToAllMajors: subject.appliesToAllMajors,
    })),
  });
  await prisma.subjectTeacher.createMany({
    data: subjects.map((subject) => ({ subjectId: subject.id, teacherId: teacherOf.get(subject.code)! })),
  });
  const majorLinks = subjects.flatMap((subject) =>
    (subject.majorCodes ?? []).map((code) => ({ subject, majorId: majorId(code) })),
  );
  await prisma.subjectMajor.createMany({
    data: majorLinks.map((link) => ({ subjectId: link.subject.id, majorId: link.majorId })),
  });
  await prisma.majorTeacher.createMany({
    data: majorLinks.map((link) => ({ majorId: link.majorId, teacherId: teacherOf.get(link.subject.code)! })),
  });
  const taught = classes.flatMap((classroom) =>
    subjectsOf(classroom.major).map((subject) => ({ classroom, subject: subjectOf(subject.code) })),
  );
  await prisma.subjectClass.createMany({
    data: taught.map(({ classroom, subject }) => ({ classId: classroom.id, subjectId: subject.id })),
  });
  const weightsOf = (category: string) =>
    category === "SCIENCE"
      ? { homeworkWeight: 20, quizWeight: 25, examWeight: 30, practicalWeight: 25 }
      : { homeworkWeight: 30, quizWeight: 25, examWeight: 30, practicalWeight: 15 };
  await prisma.gradeWeight.createMany({
    data: taught.map(({ classroom, subject }) => ({
      classId: classroom.id,
      subjectId: subject.id,
      semester: classroom.semester.semester,
      ...weightsOf(subject.category),
    })),
  });
  await prisma.question.createMany({
    data: subjects.flatMap((subject, order) => {
      const { mcq, essay } = CONTENT[subject.code];
      const createdAt = daysAgo(150 - order * 9);
      return [
        ...mcq.map((question, index) => ({
          id: subject.questions.MCQ[index],
          type: "MCQ" as const,
          subjectId: subject.id,
          topic: question.topic,
          difficulty: index ? ("EASY" as const) : ("MEDIUM" as const),
          text: question.text,
          options: [...question.options],
          correctAnswers: [question.answer],
          points: 10,
          usageCount: between(4, 18),
          createdAt,
        })),
        {
          id: subject.questions.ESSAY[0],
          type: "ESSAY" as const,
          subjectId: subject.id,
          topic: essay.topic,
          difficulty: "MEDIUM" as const,
          text: essay.text,
          rubric: "Ketepatan konsep 50, contoh nyata 30, susunan tulisan 20.",
          points: 20,
          usageCount: between(2, 9),
          createdAt,
        },
      ];
    }),
  });
  await prisma.questionPackage.createMany({
    data: subjects.map((subject, order) => ({
      id: subject.packageId,
      name: `Latihan Dasar ${subject.name}`,
      description: "Dua soal pilihan ganda dan satu esai untuk pemanasan sebelum ulangan.",
      subjectId: subject.id,
      usageCount: between(3, 12),
      lastUsedAt: daysAgo(between(1, 20)),
      createdAt: daysAgo(149 - order * 9),
    })),
  });
  await prisma.questionPackageItem.createMany({
    data: subjects.flatMap((subject) =>
      [...subject.questions.MCQ, ...subject.questions.ESSAY].map((questionId, index) => ({
        packageId: subject.packageId, questionId, position: index + 1,
      })),
    ),
  });

  /* the timetable, the same in both semesters */
  const timetable = buildTimetable();
  const lessons = classes.flatMap((classroom) => {
    const week = timetable[CLASSES.findIndex((item) => item.key === classroom.key)];
    return SLOTS.map(({ day, block }, slot) => ({
      id: newId(),
      classroom,
      subject: subjectOf(week[slot]),
      teacherId: teacherOf.get(week[slot])!,
      day,
      block,
      ...BLOCKS[block],
    }));
  });
  await prisma.classSchedule.createMany({
    data: lessons.map((lesson) => ({
      id: lesson.id,
      classId: lesson.classroom.id,
      subjectId: lesson.subject.id,
      teacherId: lesson.teacherId,
      dayOfWeek: DAYS[lesson.day],
      startTime: lesson.startTime,
      endTime: lesson.endTime,
      room: lesson.classroom.room,
      color: lesson.subject.color,
      createdAt: plus(lesson.classroom.semester.start, -8),
    })),
  });

  /* ---- attendance ----
     Every lesson this semester, the first lesson of the day before that.
     Someone who is ill or has leave misses the whole day. */
  type Status = "PRESENT" | "ABSENT" | "SICK" | "PERMIT";
  const away = new Map<string, { status: Status; note: string }>();
  const awayKey = (student: Student, day: Date) => `${student.id} ${key(day)}`;
  for (const student of students) {
    for (let day = PREVIOUS.start; day <= TODAY; day = plus(day, 1)) {
      if (!isSchoolDay(day) || !chance((1 - student.presence) * 0.55)) continue;
      const isIll = chance(0.62);
      const length = isIll ? between(1, 3) : 1;
      const note = isIll
        ? pick(["Demam, ada surat dokter.", "Sakit perut, kabar dari orang tua.", "Flu berat, istirahat di rumah."])
        : pick(["Acara keluarga, surat sudah diterima.", "Mengikuti lomba tingkat kabupaten.", "Mengurus dokumen kependudukan."]);
      for (let i = 0; i < length; i += 1) {
        away.set(awayKey(student, plus(day, i)), { status: isIll ? "SICK" : "PERMIT", note });
      }
      day = plus(day, length + 6);
    }
  }
  const alya = students[0];
  for (let i = 0; i <= 13; i += 1) away.delete(awayKey(alya, plus(TODAY, -i)));
  away.set(awayKey(alya, plus(MONDAY, 1)), { status: "SICK", note: "Demam, ada surat dokter." });

  const sessions: Prisma.AttendanceSessionCreateManyInput[] = [];
  const records: Prisma.AttendanceRecordCreateManyInput[] = [];
  const teacherDays: Prisma.TeacherAttendanceCreateManyInput[] = [];
  const absences: { student: Student; lesson: (typeof lessons)[number]; sessionId: string; day: Date }[] = [];

  const started = lessons.filter(
    (lesson) =>
      lesson.classroom.semester === current &&
      DAYS[lesson.day] === DAYS[TODAY.getUTCDay() - 1] &&
      at(TODAY, lesson.startTime) <= NOW,
  );
  const lastBlock = Math.max(-1, ...started.map((lesson) => lesson.block));

  for (const semester of semesters) {
    const lastDay = semester.end < TODAY ? semester.end : TODAY;
    for (let day = semester.start; day <= lastDay; day = plus(day, 1)) {
      if (!isSchoolDay(day)) continue;
      const isToday = day.getTime() === TODAY.getTime();
      const today = lessons.filter(
        (lesson) => lesson.classroom.semester === semester && lesson.day === day.getUTCDay() - 1,
      );

      const outToday = new Map<string, Status>();
      for (const teacher of teachers) {
        if (!isToday && today.some((lesson) => lesson.teacherId === teacher.id) && chance(0.018)) {
          outToday.set(teacher.id, chance(0.6) ? "SICK" : "PERMIT");
        }
      }
      const firstSession = new Map<string, string>();

      for (const lesson of today) {
        if (!semester.isActive && lesson.block > 0) continue;
        const isOut = outToday.has(lesson.teacherId);
        const busy = new Set(
          today.filter((other) => other.block === lesson.block).map((other) => other.teacherId),
        );
        const substitutes = teachers.filter(
          (teacher) => !busy.has(teacher.id) && !outToday.has(teacher.id),
        );
        const takenBy = isOut && substitutes.length ? pick(substitutes).id : lesson.teacherId;
        // Today's last lesson is left for whoever tries the demo.
        const isTaken = !isToday || lesson.block < lastBlock;
        const sessionId = newId();
        if (!firstSession.has(takenBy)) firstSession.set(takenBy, sessionId);
        sessions.push({
          id: sessionId,
          sessionKey: buildAttendanceSessionKey({
            classId: lesson.classroom.id,
            subjectId: lesson.subject.id,
            date: day,
            scheduleId: lesson.id,
          }),
          classId: lesson.classroom.id,
          subjectId: lesson.subject.id,
          teacherId: lesson.teacherId,
          takenByTeacherId: takenBy,
          scheduleId: lesson.id,
          date: day,
          startTime: lesson.startTime,
          endTime: lesson.endTime,
          status: isTaken ? "FINALIZED" : "OPEN",
          lockedAt: isTaken ? at(day, lesson.endTime) : null,
          finalizedAt: isTaken ? at(day, lesson.endTime) : null,
          createdAt: past(at(day, lesson.startTime)),
        });
        if (!isTaken) continue;
        for (const student of lesson.classroom.roster) {
          const reason = away.get(awayKey(student, day));
          const skips = !reason && student !== alya && chance((1 - student.presence) * 0.16);
          if (skips) absences.push({ student, lesson, sessionId, day });
          records.push({
            sessionId,
            studentId: student.id,
            status: reason?.status ?? (skips ? "ABSENT" : "PRESENT"),
            note: reason?.note ?? (skips ? "Tanpa keterangan." : null),
            recordedAt: at(day, lesson.startTime),
          });
        }
      }
      if (isToday && lastBlock < 1) continue;
      for (const teacher of teachers) {
        const status = outToday.get(teacher.id);
        const sessionId = firstSession.get(teacher.id);
        if (!status && !sessionId) continue;
        teacherDays.push({
          teacherId: teacher.id,
          sessionId: status ? null : sessionId,
          date: day,
          status: status ?? "PRESENT",
          note: status ? "Kelas diisi guru pengganti." : null,
          isAllDay: Boolean(status),
          createdAt: past(at(day, "07:00")),
        });
      }
    }
  }
  await inBatches(sessions, (data) => prisma.attendanceSession.createMany({ data }));
  await inBatches(records, (data) => prisma.attendanceRecord.createMany({ data }));
  await inBatches(teacherDays, (data) => prisma.teacherAttendance.createMany({ data }));

  /* ---- assignments, marks and materials ---- */
  type Component = "HOMEWORK" | "QUIZ" | "PRACTICAL" | "EXAM";
  type Work = {
    id: string;
    title: string;
    text: string;
    component: Component;
    as: "ESSAY" | "MCQ" | "FILE";
    due: Date;
    given: Date;
    classroom: (typeof classes)[number];
    subject: (typeof subjects)[number];
  };
  const LAB = ["FIS", "BIO", "KIM"];
  const work: Work[] = [];
  const materials: Prisma.MaterialCreateManyInput[] = [];
  const attachments: Prisma.MaterialAttachmentCreateManyInput[] = [];

  taught.forEach(({ classroom, subject }, order) => {
    const { semester } = classroom;
    const all = CONTENT[subject.code].topics[classroom.grade];
    const topics = semester.isActive ? all.slice(0, 5) : all.slice(5);
    const add = (
      week: number,
      item: Pick<Work, "title" | "text" | "component" | "as">,
      days?: number,
    ) => {
      const day = nextSchoolDay(
        days === undefined
          ? plus(semester.start, week * 7 + ((order * 5) % 6))
          : plus(TODAY, days),
      );
      const isTest = item.component === "QUIZ" || item.component === "EXAM";
      work.push({
        ...item,
        id: newId(),
        classroom,
        subject,
        due: at(day, isTest ? "14:00" : "21:00"),
        given: past(at(plus(day, isTest ? -5 : -9), "10:15")),
      });
    };
    const homework = (topic: string) => ({
      title: subject.category === "SCIENCE" ? `Latihan ${topic}` : `Rangkuman ${topic}`,
      text:
        subject.category === "SCIENCE"
          ? `Kerjakan soal latihan ${topic} di modul. Tulis langkahnya, bukan hanya jawabannya.`
          : `Tulis rangkuman ${topic} dengan kata-kata sendiri, sekitar satu halaman.`,
      component: "HOMEWORK" as const,
      as: subject.category === "SCIENCE" ? ("FILE" as const) : ("ESSAY" as const),
    });
    const quiz = (topic: string) => ({
      title: `Kuis ${topic}`,
      text: `Kuis singkat tentang ${topic}. Waktu pengerjaan 30 menit.`,
      component: "QUIZ" as const,
      as: "MCQ" as const,
    });
    const practical = (topic: string) => ({
      title: `${LAB.includes(subject.code) ? "Praktikum" : "Proyek"} ${topic}`,
      text: `Dikerjakan berkelompok, dikumpulkan sendiri-sendiri. Lampirkan foto prosesnya.`,
      component: "PRACTICAL" as const,
      as: "FILE" as const,
    });
    const exam = (name: string) => ({
      title: `${name} ${subject.name}`,
      text: `Mencakup ${topics[0]} sampai ${topics[1]}.`,
      component: "EXAM" as const,
      as: "MCQ" as const,
    });

    if (semester.isActive) {
      add(2, homework(topics[0]));
      add(5, quiz(topics[0]));
      add(8, practical(topics[1]));
      add(semester.midterm, exam("PTS"));
      add(13, homework(topics[2]));
      add(16, quiz(topics[2]));
      add(19, practical(topics[3]));
      add(0, quiz(topics[4]), -(2 + (order % 5)));
      const { running } = CONTENT[subject.code];
      add(0, { title: running.title, text: running.text, as: running.as, component: running.as === "MCQ" ? "QUIZ" : running.as === "FILE" ? "PRACTICAL" : "HOMEWORK" }, 1 + ((order * 4) % 11));
    } else {
      add(3, homework(topics[0]));
      add(6, quiz(topics[0]));
      add(semester.midterm, exam("PTS"));
      add(15, practical(topics[1]));
      add(18, quiz(topics[2]));
      add(22, exam("PAS"));
    }

    topics.forEach((topic, index) => {
      const day = nextSchoolDay(plus(semester.start, 1 + index * (semester.isActive ? 28 : 42) + (order % 5)));
      const createdAt = at(day, "08:10");
      if (createdAt > NOW) return;
      const id = newId();
      materials.push({
        id,
        title: topic,
        description: `Modul ${subject.name} kelas ${classroom.grade}: penjelasan, contoh, dan latihan ${topic}.`,
        subjectId: subject.id,
        classId: classroom.id,
        teacherId: teacherOf.get(subject.code)!,
        createdAt,
        updatedAt: createdAt,
      });
      const fileName = `${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
      attachments.push({
        materialId: id,
        fileName,
        fileType: "application/pdf",
        sizeLabel: `${(between(6, 38) / 10).toFixed(1)} MB`,
        scanStatus: "CLEAN",
        createdAt,
      });
    });
  });

  const isClosed = (item: Work) => item.due < plus(TODAY, -7);
  const allowsLate = (item: Work) => item.component === "HOMEWORK" || item.component === "PRACTICAL";
  await inBatches(work, (batch) =>
    prisma.assignment.createMany({
      data: batch.map((item) => ({
        id: item.id,
        title: item.title,
        description: item.text,
        subjectId: item.subject.id,
        teacherId: teacherOf.get(item.subject.code)!,
        dueDate: item.due,
        allowLateSubmission: allowsLate(item),
        lateUntil: allowsLate(item) ? plus(item.due, 2) : null,
        maxAttempts: item.component === "QUIZ" ? 2 : 1,
        gradingPolicy: item.component === "QUIZ" ? ("HIGHEST" as const) : ("LATEST" as const),
        gradeComponent: item.component,
        kind: item.component === "PRACTICAL" ? ("PROJECT" as const) : item.component,
        deliveryType: item.as,
        status: isClosed(item) ? ("CLOSED" as const) : ("ACTIVE" as const),
        questionPackageId: item.as === "FILE" ? null : item.subject.packageId,
        createdAt: item.given,
        updatedAt: item.given,
      })),
    }),
  );
  await prisma.assignmentClass.createMany({
    data: work.map((item) => ({ assignmentId: item.id, classId: item.classroom.id })),
  });
  await prisma.assignmentQuestion.createMany({
    data: work.flatMap((item) =>
      item.subject.questions[item.as].map((questionId, index) => ({
        assignmentId: item.id, questionId, position: index + 1,
      })),
    ),
  });

  type Mark = { item: Work; student: Student; grade: number | null; id: string; submittedAt: Date; createdAt: Date };
  const marks: Mark[] = [];
  // Each student is a little better at some subjects than at others.
  const leaning = new Map<string, number>();
  for (const item of work) {
    const isRunning = item.due > NOW;
    const isRecent = !isClosed(item);
    for (const student of item.classroom.roster) {
      const missing = isRunning
        ? !chance(0.34)
        : student !== alya && item.component !== "EXAM" && chance((94 - student.level) / 240);
      if (missing) continue;
      const own = `${student.id} ${item.subject.code}`;
      if (!leaning.has(own)) leaning.set(own, between(-6, 6));
      const isLate = !isRunning && allowsLate(item) && chance(0.07);
      const submittedAt = past(
        isRunning
          ? new Date(item.given.getTime() + random() * Math.max(0, NOW.getTime() - item.given.getTime()))
          : new Date(item.due.getTime() + (isLate ? 1 : -1) * between(1, 30) * 60 * 60 * 1000),
      );
      const isGraded = !isRunning && (!isRecent || chance(0.6));
      const grade = Math.min(100, Math.max(48, Math.round(
        student.level + leaning.get(own)! + between(-7, 7) - (item.component === "EXAM" ? 4 : 0) - (isLate ? 5 : 0),
      )));
      marks.push({ id: newId(), item, student, grade: isGraded ? grade : null, submittedAt, createdAt: submittedAt });
    }
  }
  const answerFor = ({ item, student }: Mark) =>
    item.as === "FILE"
      ? { fileName: `${student.name.split(" ")[0].toLowerCase()}-${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`, size: between(180, 2400) * 1024, type: "application/pdf" }
      : { text: item.as === "MCQ" ? "1. B\n2. C\nAlasan sudah saya tulis di lembar kerja." : `${item.title}\n\nMenurut saya bagian yang paling penting adalah contoh yang dekat dengan kehidupan sehari-hari. Penjelasan lengkap ada di paragraf berikutnya.` };
  await inBatches(marks, (batch) =>
    prisma.assignmentSubmission.createMany({
      data: batch.map((mark) => ({
        id: mark.id,
        assignmentId: mark.item.id,
        studentId: mark.student.id,
        status: mark.grade === null ? ("SUBMITTED" as const) : ("GRADED" as const),
        attemptCount: 1,
        submittedAt: mark.submittedAt,
        grade: mark.grade,
        feedback: mark.grade === null ? null : pick(FEEDBACK[mark.grade >= 88 ? "high" : mark.grade >= 72 ? "middle" : "low"]),
        response: answerFor(mark),
        createdAt: mark.createdAt,
        updatedAt: mark.createdAt,
      })),
    }),
  );
  await prisma.material.createMany({ data: materials });
  await prisma.materialAttachment.createMany({ data: attachments });
  await addSampleFiles(prisma, school.id);
  await addSampleAnswers(prisma, school.id);

  /* ---- last semester's report cards, in the shape the app publishes ---- */
  const COMPONENTS = ["HOMEWORK", "QUIZ", "EXAM", "PRACTICAL"] as const;
  await prisma.reportCardSnapshot.createMany({
    data: classes.filter((classroom) => classroom.semester === previous).map((classroom) => {
      const publishedAt = at(plus(previous.end, -1), "13:00");
      const cards = classroom.roster.map((student) => {
        const reports = subjectsOf(classroom.major).map((subject) => {
          const own = marks.filter((mark) => mark.student === student && mark.item.classroom === classroom && mark.item.subject.code === subject.code && mark.grade !== null);
          const share = weightsOf(subject.category);
          const weights = { HOMEWORK: share.homeworkWeight, QUIZ: share.quizWeight, EXAM: share.examWeight, PRACTICAL: share.practicalWeight };
          const averages = COMPONENTS.map((component) => {
            const grades = own.filter((mark) => mark.item.component === component).map((mark) => mark.grade!);
            return grades.length ? grades.reduce((sum, grade) => sum + grade, 0) / grades.length : null;
          });
          const used = COMPONENTS.filter((_, index) => averages[index] !== null);
          const total = used.reduce((sum, component) => sum + weights[component], 0);
          return {
            subjectId: subjectOf(subject.code).id,
            subjectName: subject.name,
            assignments: own.length,
            finalGrade: total ? used.reduce((sum, component) => sum + averages[COMPONENTS.indexOf(component)]! * weights[component], 0) / total : 0,
            componentAverages: Object.fromEntries(COMPONENTS.map((component, index) => [component, averages[index]])),
            weights,
          };
        });
        return {
          studentId: student.id,
          studentName: student.name,
          overallAverage: reports.reduce((sum, item) => sum + item.finalGrade, 0) / reports.length,
          subjects: reports,
        };
      });
      return {
        classId: classroom.id,
        academicYearId: previous.id,
        semester: previous.semester,
        publishedById: adminId,
        publishedAt,
        snapshot: { generatedAt: publishedAt.toISOString(), classId: classroom.id, academicYearId: previous.id, semester: previous.semester, students: cards },
      };
    }),
  });

  /* ---- forum and notes ---- */
  const currentClasses = classes.filter((classroom) => classroom.semester === current);
  for (const talk of TALKS) {
    // One class per topic, the demo student's own class where it takes that subject.
    const classroom = [
      ...currentClasses.filter((item) => item.roster.some((student) => student.id === alya.id)),
      ...currentClasses,
    ].find((item) => subjectsOf(item.major).some((subject) => subject.code === talk.subject));
    if (classroom) {
      const author = (by: "teacher" | number) =>
        by === "teacher"
          ? { authorId: teacherOf.get(talk.subject)!, authorRole: Role.TEACHER }
          : { authorId: classroom.roster[by].id, authorRole: Role.STUDENT };
      const createdAt = daysAgo(talk.daysAgo + classroom.grade - 10, "19:20");
      const replyAt = (index: number) => past(new Date(createdAt.getTime() + (index + 1) * 95 * 60_000));
      const id = newId();
      await prisma.forumThread.create({
        data: {
          id,
          title: talk.title,
          content: talk.text,
          subjectId: subjectOf(talk.subject).id,
          classId: classroom.id,
          ...author(talk.by),
          status: talk.status ?? "OPEN",
          isPinned: talk.pinned ?? false,
          replyCount: talk.replies.length,
          upvotes: talk.upvotes,
          createdAt,
          updatedAt: replyAt(talk.replies.length - 1),
        },
      });
      await prisma.forumReply.createMany({
        data: talk.replies.map((reply, index) => ({
          threadId: id,
          content: reply.text,
          ...author(reply.by),
          isAcceptedAnswer: reply.accepted ?? false,
          upvotes: reply.accepted ? 5 : 1,
          createdAt: replyAt(index),
          updatedAt: replyAt(index),
        })),
      });
    }
  }
  const NOTE_COLORS = ["bg-blue-100 dark:bg-blue-900/30", "bg-green-100 dark:bg-green-900/30", "bg-yellow-100 dark:bg-yellow-900/30"];
  await prisma.note.createMany({
    data: [
      ...currentClasses.flatMap((classroom) =>
        STUDENT_NOTES.filter((note) => subjectsOf(classroom.major).some((subject) => subject.code === note.subject)).map((note, index) => ({
          title: note.title,
          content: note.text,
          subjectId: subjectOf(note.subject).id,
          classId: classroom.id,
          authorId: classroom.roster[index % 2 ? 1 : 0].id,
          visibility: "CLASS" as const,
          isPinned: note.pinned,
          color: NOTE_COLORS[index % 3],
          tags: [...note.tags],
          createdAt: daysAgo(note.daysAgo, "20:10"),
          updatedAt: daysAgo(note.daysAgo, "20:10"),
        })),
      ),
      ...OWN_NOTES.map((note, index) => ({
        title: note.title,
        content: note.text,
        subjectId: note.subject ? subjectOf(note.subject).id : null,
        authorId: alya.id,
        isPinned: note.pinned,
        color: NOTE_COLORS[(index + 1) % 3],
        createdAt: daysAgo(note.daysAgo, "19:40"),
        updatedAt: daysAgo(note.daysAgo, "19:40"),
      })),
      ...TEACHER_NOTES.map((note, index) => ({
        title: note.title,
        content: note.text,
        authorId: staffId("guru.deni"),
        isPinned: note.pinned,
        color: NOTE_COLORS[(index + 2) % 3],
        tags: [...note.tags],
        createdAt: daysAgo(note.daysAgo, "15:30"),
        updatedAt: daysAgo(note.daysAgo, "15:30"),
      })),
    ],
  });

  /* ---- the calendar ---- */
  type Event = [title: string, text: string, type: "ACADEMIC" | "HOLIDAY" | "ACTIVITY" | "DEADLINE", from: Date, to?: Date];
  const week = (semester: { start: Date }, number: number, day = 0) =>
    plus(semester.start, number * 7 + day);
  const inRange = (day: string) => day >= key(PREVIOUS.start) && day <= key(CURRENT.end);
  const eventRows: Event[] = [
    ["Awal Semester", "Hari pertama masuk. Upacara pukul 07.00.", "ACADEMIC", previous.start],
    ["Pentas Seni dan Pameran Karya", "Setiap kelas menampilkan satu karya. Orang tua diundang.", "ACTIVITY", week(previous, 6, 5)],
    ["Penilaian Tengah Semester", "Jadwal per kelas ada di papan pengumuman.", "ACADEMIC", week(previous, 9), week(previous, 9, 5)],
    ["Pesantren Kilat", "Kegiatan setengah hari, pulang pukul 11.00.", "ACTIVITY", week(previous, 8), week(previous, 8, 2)],
    ["Kunjungan ke Museum Sonobudoyo", "Kelas X dan XI. Berangkat pukul 07.30.", "ACTIVITY", week(previous, 16, 3)],
    ["Penilaian Akhir Semester", "Dua mata pelajaran setiap hari.", "ACADEMIC", week(previous, 22), week(previous, 22, 5)],
    ["Pelepasan Kelas XII", "Di aula, mulai pukul 08.00.", "ACTIVITY", plus(previous.end, -3)],
    ["Pembagian Rapor", "Diambil orang tua atau wali di ruang kelas.", "ACADEMIC", previous.end],
    ["Masa Pengenalan Lingkungan Sekolah", "Untuk siswa baru kelas X.", "ACTIVITY", current.start, plus(current.start, 2)],
    ["Lomba Hari Kemerdekaan", "Lomba antarkelas di lapangan.", "ACTIVITY", week(current, 4, 5)],
    ["Rapat Orang Tua Siswa Kelas X", "Di aula, pukul 09.00.", "ACTIVITY", week(current, 6, 5)],
    ["Penilaian Tengah Semester", "Jadwal per kelas ada di papan pengumuman.", "ACADEMIC", week(current, current.midterm), week(current, current.midterm, 5)],
    ["Bulan Bahasa", "Lomba baca puisi, debat, dan mading kelas.", "ACTIVITY", week(current, 14), week(current, 14, 4)],
    ["Kunjungan Industri Kelas XI", "Membawa bekal sendiri. Kembali pukul 16.00.", "ACTIVITY", week(current, 18, 3)],
    ["Batas Pengumpulan Nilai", "Guru melengkapi nilai harian sebelum pekan penilaian.", "DEADLINE", week(current, 24, 3)],
    ["Penilaian Akhir Semester", "Dua mata pelajaran setiap hari.", "ACADEMIC", week(current, 25), week(current, 25, 5)],
    ["Class Meeting", "Pertandingan futsal, voli, dan catur antarkelas.", "ACTIVITY", week(current, 26), week(current, 26, 3)],
    ["Pembagian Rapor", "Diambil orang tua atau wali di ruang kelas.", "ACADEMIC", current.end],
    ...Object.entries(HOLIDAYS).filter(([day]) => inRange(day)).map(([day, name]): Event => [name, "Libur nasional.", "HOLIDAY", new Date(`${day}T00:00:00.000Z`)]),
    ...(inRange(EID_BREAK.from) ? [["Libur Idul Fitri", "Masuk kembali hari Senin.", "HOLIDAY", new Date(`${EID_BREAK.from}T00:00:00.000Z`), new Date(`${EID_BREAK.to}T00:00:00.000Z`)] as Event] : []),
  ];
  await prisma.calendarEvent.createMany({
    data: eventRows.map(([title, description, type, date, endDate]) => ({
      title, description, type, date,
      endDate: endDate ?? null,
      createdById: adminId,
      createdAt: past(plus(date, -30)),
    })),
  });

  /* ---- notifications: the newest few are unread ---- */
  const notifications: Prisma.NotificationCreateManyInput[] = [];
  const notify = (
    recipientId: string,
    createdAt: Date,
    rest: Pick<Prisma.NotificationCreateManyInput, "type" | "title" | "message" | "data" | "triggeredById">,
  ) => {
    const isRead = createdAt < plus(NOW, -2);
    notifications.push({ recipientId, ...rest, createdAt: past(createdAt), isRead, readAt: isRead ? plus(createdAt, 0.2) : null });
  };
  const longDate = (day: Date) =>
    new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(day);
  for (const item of work) {
    if (item.classroom.semester !== current || item.given < plus(TODAY, -45)) continue;
    for (const student of item.classroom.roster) {
      notify(student.id, item.given, {
        type: "ASSIGNMENT_NEW",
        title: `Tugas baru: ${item.title}`,
        message: `Dikumpulkan paling lambat ${longDate(item.due)}.`,
        data: { assignmentId: item.id, subjectId: item.subject.id, dueDate: item.due.toISOString() },
        triggeredById: teacherOf.get(item.subject.code)!,
      });
    }
  }
  for (const mark of marks) {
    if (mark.grade === null || mark.item.due < plus(TODAY, -21)) continue;
    for (const recipientId of [mark.student.id, mark.student.parent.id]) {
      notify(recipientId, past(plus(mark.item.due, 1)), {
        type: "GRADE_PUBLISHED",
        title: "Nilai baru keluar",
        message:
          recipientId === mark.student.id
            ? `${mark.item.title}: ${mark.grade}.`
            : `${mark.student.name} mendapat ${mark.grade} untuk ${mark.item.title}.`,
        data: { assignmentId: mark.item.id, submissionId: mark.id, studentId: mark.student.id, grade: mark.grade },
        triggeredById: teacherOf.get(mark.item.subject.code)!,
      });
    }
  }
  for (const { student, lesson, sessionId, day } of absences) {
    if (day < plus(TODAY, -45)) continue;
    for (const recipientId of [student.id, student.parent.id]) {
      notify(recipientId, at(day, lesson.endTime), {
        type: "ATTENDANCE_ALERT",
        title: "Peringatan Kehadiran",
        message: "Terdapat catatan ketidakhadiran (alpha) pada sesi terbaru.",
        data: { sessionId, classId: lesson.classroom.id, subjectId: lesson.subject.id, date: day.toISOString() },
        triggeredById: lesson.teacherId,
      });
    }
  }
  const finals = week(current, 25);
  for (const person of [...staff, ...students.filter((student) => student.classKey).flatMap((student) => [student, student.parent])]) {
    notify(person.id, daysAgo(1, "16:00"), {
      type: "SYSTEM",
      title: "Jadwal Penilaian Akhir Semester",
      message: `Penilaian dimulai ${longDate(finals)}. Rinciannya ada di Kalender.`,
      triggeredById: adminId,
    });
  }
  await inBatches(notifications, (data) => prisma.notification.createMany({ data }));

  await prisma.auditLog.createMany({
    data: [
      { actorId: staffId("admin.sekolah"), action: "SCHOOL_PROFILE_UPDATED", entityType: "SchoolProfile", entityId: school.id, createdAt: plus(PREVIOUS.start, -14) },
      { actorId: adminId, action: "REPORT_CARD_SNAPSHOT_PUBLISHED", entityType: "ReportCardSnapshot", createdAt: at(plus(previous.end, -1), "13:00") },
      { actorId: adminId, action: "ACADEMIC_YEAR_ROLLOVER", entityType: "AcademicYear", entityId: current.id, createdAt: plus(current.start, -12) },
    ].map((row) => ({ ...row, actorRole: Role.ADMIN })),
  });

  const activeName = `${current.year} - ${current.semester === "ODD" ? "Ganjil" : "Genap"}`;
  writeFileSync(DEMO_DOC_PATH, buildDemoCredentialsMarkdown(staff, students, activeName), "utf8");

  console.log(`Seed demo selesai untuk ${SCHOOL.name}, semester ${activeName}.`);
  console.log(
    `${students.length} siswa, ${work.length} tugas, ${marks.length} pengumpulan, ${sessions.length} sesi absensi, ${records.length} catatan hadir, ${notifications.length} notifikasi.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
