"use client";

import { differenceInCalendarDays } from "date-fns";
import { POSES } from "@/components/landing/art";
import {
  isLate,
  lessonLine,
  openTasks,
  recentGrades,
  toLessons,
  useNow,
  type Lesson,
} from "./day";
import {
  Box,
  Lessons,
  Loaded,
  Marks,
  Tasks,
  Today,
  Week,
  type News,
} from "./parts";
import {
  useActiveTasks,
  useAttendance,
  useLessonsToday,
  useSubmissions,
} from "./useHome";

const { studentSigh, studentHandin, studentCool } = POSES;
const TASKS = { label: "Buka tugas", href: "/dashboard/assignments" };

export function StudentHome({
  userId,
  name,
}: {
  userId: string;
  name: string;
}) {
  const now = useNow();
  const schedules = useLessonsToday(userId, now);
  const tasks = useActiveTasks(userId);
  const submissions = useSubmissions(userId);
  const attendance = useAttendance(userId, now, "week");

  const lessons = toLessons(schedules.data ?? [], now);
  const open = openTasks(tasks.data ?? [], submissions.data ?? [], now);

  const news = (): News | null => {
    if ([schedules, tasks, submissions].some((query) => query.isPending)) {
      return null;
    }
    const text = schedules.isError ? "" : lessonLine(lessons, now);
    if (tasks.isError || submissions.isError) {
      return { says: "", text: text || "Sebagian kabar belum bisa dimuat." };
    }
    const late = open.filter((task) => isLate(task.dueDate, now)).length;
    if (late) {
      return {
        says: `${late} tugas lewat tenggat.`,
        text: `Masih bisa dikumpulkan. ${text}`,
        pose: studentSigh,
        action: TASKS,
      };
    }
    const dueIn = (days: number) =>
      open.filter(
        (task) => differenceInCalendarDays(task.dueDate, now) === days,
      ).length;
    if (dueIn(0) || dueIn(1)) {
      return {
        says: dueIn(0)
          ? `${dueIn(0)} tugas harus dikumpulkan hari ini.`
          : `${dueIn(1)} tugas harus dikumpulkan besok.`,
        text,
        pose: studentHandin,
        action: TASKS,
      };
    }
    if (open.length) {
      return {
        says: `Ada ${open.length} tugas menunggu.`,
        text,
        action: TASKS,
      };
    }
    return {
      says: tasks.data?.length ? "Semua tugas beres." : "Belum ada tugas.",
      text,
      pose: tasks.data?.length ? studentCool : undefined,
    };
  };

  const detail = (lesson: Lesson) =>
    [lesson.teacherName, lesson.room].filter(Boolean).join(", ") ||
    "Guru belum ditentukan";

  return (
    <div className="lp today">
      <Today
        who="student"
        poses={[studentSigh, studentHandin, studentCool]}
        name={name}
        news={news()}
      />
      <div className="cols">
        <div className="stack">
          <Box
            title="Pelajaran hari ini"
            link={{ label: "Jadwal", href: "/dashboard/schedules" }}
          >
            <Loaded from={[schedules]}>
              {() => <Lessons lessons={lessons} detail={detail} />}
            </Loaded>
          </Box>
          <Box
            title="Kehadiran minggu ini"
            link={{ label: "Riwayat", href: "/dashboard/attendance" }}
          >
            <Loaded from={[attendance]}>
              {() => <Week records={attendance.data ?? []} now={now} />}
            </Loaded>
          </Box>
        </div>
        <div className="stack">
          <Box
            title="Tugas"
            link={{ label: "Semua tugas", href: "/dashboard/assignments" }}
          >
            <Loaded from={[tasks, submissions]}>
              {() => (
                <Tasks
                  tasks={open}
                  now={now}
                  none={
                    tasks.data?.length
                      ? "Tidak ada yang perlu dikumpulkan."
                      : "Belum ada tugas."
                  }
                />
              )}
            </Loaded>
          </Box>
          <Box
            title="Nilai terbaru"
            link={{ label: "Semua nilai", href: "/dashboard/grades" }}
          >
            <Loaded from={[submissions]}>
              {() => <Marks grades={recentGrades(submissions.data ?? [])} />}
            </Loaded>
          </Box>
        </div>
      </div>
    </div>
  );
}
