import { useQuery } from "@tanstack/react-query";
import { listAssignments } from "@/lib/handlers/assignments";
import {
  listAttendanceRecords,
  listAttendanceSessions,
} from "@/lib/handlers/attendance";
import { listClasses } from "@/lib/handlers/classes";
import { listEvents } from "@/lib/handlers/calendar";
import { getDayOff } from "@/lib/handlers/day-off";
import { listGrades } from "@/lib/handlers/grades";
import { listSchedules } from "@/lib/handlers/schedules";
import { addDays } from "date-fns";
import { attendanceWindow, dateKey, dayOf, weekOf } from "./day";

/* What the home pages load. The server already limits every list to what the
   signed-in person may see. */

const fresh = { staleTime: 0 };

export function useLessonsToday(userId: string, now: Date) {
  const day = dayOf(now);
  return useQuery({
    ...fresh,
    queryKey: ["home", userId, "lessons", dateKey(now)],
    // Schedules run Monday to Saturday, and not on holidays.
    queryFn: async () =>
      day === "SUN" || (await getDayOff(now))
        ? []
        : listSchedules({ dayOfWeek: day }),
  });
}

/**
 * What a teacher teaches today: the lessons in the schedule, without the ones
 * another teacher takes over, and with the ones this teacher takes over.
 */
export function useTeachingToday(userId: string, now: Date) {
  const lessons = useLessonsToday(userId, now);
  const sessions = useQuery({
    ...fresh,
    queryKey: ["home", userId, "sessions", dateKey(now)],
    queryFn: () => listAttendanceSessions({ date: dateKey(now) }),
  });
  const taken = sessions.data ?? [];
  const isElsewhere = (lesson: { id: string }) =>
    taken.some(
      (session) =>
        session.scheduleId === lesson.id &&
        session.takenByTeacherId &&
        session.takenByTeacherId !== userId,
    );
  const known = new Set(lessons.data?.map((lesson) => lesson.id));
  const extra = taken
    .filter(
      (session) =>
        session.takenByTeacherId === userId &&
        session.teacherId !== userId &&
        !known.has(session.scheduleId ?? ""),
    )
    .map((session) => ({
      ...session,
      subjectCode: "",
      dayOfWeek: dayOf(now),
      room: `menggantikan ${session.teacherName || "guru lain"}`,
      color: "",
    }));
  return {
    ...lessons,
    data:
      lessons.data &&
      [...lessons.data.filter((lesson) => !isElsewhere(lesson)), ...extra],
  };
}

/** Why there is no school today, or empty on an ordinary day. */
export function useDayOff(userId: string, now: Date) {
  const { data = "" } = useQuery({
    ...fresh,
    queryKey: ["home", userId, "day-off", dateKey(now)],
    queryFn: () => getDayOff(now),
  });
  return data;
}

export function useActiveTasks(userId: string) {
  return useQuery({
    ...fresh,
    queryKey: ["home", userId, "tasks"],
    queryFn: () => listAssignments({ status: "ACTIVE" }),
  });
}

export function useSubmissions(userId: string) {
  return useQuery({
    ...fresh,
    queryKey: ["home", userId, "submissions"],
    queryFn: () => listGrades(),
  });
}

export function useAttendance(
  userId: string,
  now: Date,
  range: "today" | "week",
) {
  const week = weekOf(now);
  return useQuery({
    ...fresh,
    queryKey: ["home", userId, "attendance", range, dateKey(now)],
    queryFn: () =>
      listAttendanceRecords(
        range === "week"
          ? attendanceWindow(week[0], week[5])
          : attendanceWindow(now, now),
      ),
  });
}

/** Names of the classes of this semester, by id. */
export function useClassNames(userId: string) {
  return useQuery({
    queryKey: ["home", userId, "class-names"],
    queryFn: async () =>
      new Map((await listClasses()).map((item) => [item.id, item.name])),
  });
}

/** The teacher's own assignments, with the ones that wait for a mark. */
export function useToMark(userId: string) {
  return useQuery({
    ...fresh,
    queryKey: ["home", userId, "to-mark"],
    queryFn: async () => {
      const own = (await listAssignments()).filter(
        (task) => task.teacherId === userId,
      );
      const subjects = [...new Set(own.map((task) => task.subjectId))];
      const answers = (
        await Promise.all(
          subjects.map((subjectId) => listGrades({ subjectId })),
        )
      ).flat();
      return own
        .map((task) => ({
          ...task,
          count: answers.filter(
            (item) =>
              item.assignmentId === task.id && item.status === "SUBMITTED",
          ).length,
        }))
        .filter((task) => task.count)
        .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
    },
  });
}

/** What the school calendar has for the coming month. */
export function useEvents(userId: string, now: Date) {
  return useQuery({
    ...fresh,
    queryKey: ["home", userId, "events", dateKey(now)],
    // Sehari lebih awal, lalu disaring menurut jam di sini.
    queryFn: async () =>
      (
        await listEvents({
          dateFrom: dateKey(addDays(now, -1)),
          dateTo: dateKey(addDays(now, 30)),
        })
      ).filter((event) => dateKey(event.endDate ?? event.date) >= dateKey(now)),
  });
}
