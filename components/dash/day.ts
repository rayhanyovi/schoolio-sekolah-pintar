import { useEffect, useState } from "react";
import {
  addDays,
  differenceInCalendarDays,
  format,
  startOfWeek,
} from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { canSubmitAssignmentAt } from "@/lib/assignment-policy";
import type {
  AssignmentSummary,
  AttendanceRecordSummary,
  GradeSummary,
  ScheduleSummary,
} from "@/lib/schemas";

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;

export const dayOf = (date: Date) => DAYS[date.getDay()];
export const dateKey = (date: Date) => format(date, "yyyy-MM-dd");

/** The current time, refreshed every minute so "now" and "next" stay right. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/* ---- lessons ---- */

export type Lesson = ScheduleSummary & {
  state: "done" | "now" | "next" | "later";
};

export const clock = (time: string) => time.replace(":", ".");

/** Today's lessons in order, each marked as over, going on, or coming up. */
export const toLessons = (rows: ScheduleSummary[], now: Date): Lesson[] => {
  const time = format(now, "HH:mm");
  const sorted = [...rows].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  );
  const nextStart = sorted.find((row) => row.startTime > time)?.startTime;
  return sorted.map((row) => ({
    ...row,
    state:
      row.endTime <= time
        ? "done"
        : row.startTime <= time
          ? "now"
          : row.startTime === nextStart
            ? "next"
            : "later",
  }));
};

/** One sentence about the lesson that matters right now. */
export const lessonLine = (lessons: Lesson[], now: Date, withClass = false) => {
  if (!lessons.length) {
    return now.getDay() === 0
      ? "Hari ini Minggu, tidak ada pelajaran."
      : "Tidak ada pelajaran hari ini.";
  }
  const name = (lesson: Lesson) =>
    withClass
      ? `${lesson.subjectName} di ${lesson.className}`
      : lesson.subjectName;
  const current = lessons.find((lesson) => lesson.state === "now");
  if (current)
    return `Sekarang ${name(current)}, sampai ${clock(current.endTime)}.`;
  const next = lessons.find((lesson) => lesson.state === "next");
  if (next) return `Berikutnya ${name(next)}, jam ${clock(next.startTime)}.`;
  return "Pelajaran hari ini sudah selesai.";
};

/* ---- attendance ---- */

/** Attendance can be stored a few hours off a date, so ask for a day extra. */
export const attendanceWindow = (from: Date, to: Date) => ({
  dateFrom: dateKey(addDays(from, -1)),
  dateTo: dateKey(addDays(to, 1)),
});

export const weekOf = (now: Date) => {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  return Array.from({ length: 6 }, (_, i) => addDays(monday, i));
};

export type Status = "PRESENT" | "PERMIT" | "SICK" | "ABSENT";
export const STATUS_WORDS: Record<Status, string> = {
  PRESENT: "Hadir",
  PERMIT: "Izin",
  SICK: "Sakit",
  ABSENT: "Alpa",
};
const BY_WEIGHT: Status[] = ["ABSENT", "SICK", "PERMIT", "PRESENT"];

/** One status for the whole day: a missed lesson counts over the attended ones. */
export const statusOn = (
  records: AttendanceRecordSummary[],
  day: Date,
): Status | null => {
  const key = dateKey(day);
  const found = new Set(
    records
      .filter((record) => dateKey(record.date) === key)
      .map((record) => record.status),
  );
  return BY_WEIGHT.find((status) => found.has(status)) ?? null;
};

/**
 * Lessons that have started but have no attendance yet. A class can have the
 * same subject twice in a day, so sessions are counted off one by one.
 */
export const withoutAttendance = (
  lessons: Lesson[],
  records: AttendanceRecordSummary[],
  now: Date,
) => {
  const key = dateKey(now);
  const taken = new Map<string, Set<string>>();
  for (const record of records) {
    if (dateKey(record.date) !== key) continue;
    const id = `${record.classId} ${record.subjectId}`;
    taken.set(id, (taken.get(id) ?? new Set()).add(record.sessionId));
  }
  const left = new Map([...taken].map(([id, sessions]) => [id, sessions.size]));
  return lessons.filter((lesson) => {
    if (lesson.state !== "done" && lesson.state !== "now") return false;
    const id = `${lesson.classId} ${lesson.subjectId}`;
    const count = left.get(id) ?? 0;
    if (count) left.set(id, count - 1);
    return !count;
  });
};

/* ---- assignments ---- */

/** Assignments this student can and still has to hand in, soonest first. */
export const openTasks = (
  tasks: AssignmentSummary[],
  submissions: GradeSummary[],
  now: Date,
  studentId?: string,
) => {
  const handedIn = new Set(
    submissions
      .filter(
        (item) =>
          item.status !== "PENDING" &&
          (!studentId || item.studentId === studentId),
      )
      .map((item) => item.assignmentId),
  );
  return tasks
    .filter(
      (task) =>
        !handedIn.has(task.id) &&
        canSubmitAssignmentAt(
          { ...task, lateUntil: task.lateUntil ?? null },
          now,
        ).allowed,
    )
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
};

export const isLate = (due: Date, now: Date) => due < now;

export const dueLabel = (due: Date, now: Date) => {
  const days = differenceInCalendarDays(due, now);
  if (isLate(due, now))
    return days === 0 ? "Lewat hari ini" : `Lewat ${-days} hari`;
  if (days === 0) return `Hari ini, ${format(due, "HH.mm")}`;
  if (days === 1) return `Besok, ${format(due, "HH.mm")}`;
  return format(due, days < 7 ? "EEEE" : "d MMM", { locale: indonesian });
};

/** Newest marks first. */
export const recentGrades = (submissions: GradeSummary[], studentId?: string) =>
  submissions
    .filter(
      (item) =>
        typeof item.grade === "number" &&
        (!studentId || item.studentId === studentId),
    )
    .sort(
      (a, b) =>
        (b.submittedAt ?? b.createdAt).getTime() -
        (a.submittedAt ?? a.createdAt).getTime(),
    );

/* ---- people ---- */

/** "Dr. Hj. Nur Aisyah" is greeted as "Nur". */
export const firstName = (name = "") => {
  const words = name.trim().split(/\s+/);
  return words.find((word) => !word.endsWith(".")) ?? words[0] ?? "";
};

/* ---- the calendar ---- */

/** "4 Jan" for one day, "4–9 Jan" or "28 Des–2 Jan" for several. */
export const dayRange = (from: Date, to?: Date | null) => {
  const day = (date: Date, shape: string) =>
    format(date, shape, { locale: indonesian });
  if (!to || dateKey(from) === dateKey(to)) return day(from, "d MMM");
  return from.getMonth() === to.getMonth()
    ? `${day(from, "d")}–${day(to, "d MMM")}`
    : `${day(from, "d MMM")}–${day(to, "d MMM")}`;
};
