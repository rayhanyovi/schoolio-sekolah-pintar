import { useQuery } from "@tanstack/react-query";
import { listAssignments } from "@/lib/handlers/assignments";
import { listAttendanceRecords } from "@/lib/handlers/attendance";
import { listGrades } from "@/lib/handlers/grades";
import { listSchedules } from "@/lib/handlers/schedules";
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
