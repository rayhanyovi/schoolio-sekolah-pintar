import { useQuery } from "@tanstack/react-query";
import { listAssignments } from "@/lib/handlers/assignments";
import { listAttendanceRecords } from "@/lib/handlers/attendance";
import { listClasses } from "@/lib/handlers/classes";
import { listEvents } from "@/lib/handlers/calendar";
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
    queryKey: ["home", userId, "lessons", day],
    // Schedules run Monday to Saturday.
    queryFn: () => (day === "SUN" ? [] : listSchedules({ dayOfWeek: day })),
  });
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
    queryFn: () =>
      listEvents({ dateFrom: dateKey(now), dateTo: dateKey(addDays(now, 30)) }),
  });
}
