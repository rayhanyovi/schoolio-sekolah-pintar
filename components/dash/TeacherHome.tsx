"use client";

import { POSES } from "@/components/landing/art";
import {
  lessonLine,
  toLessons,
  useNow,
  withoutAttendance,
  type Lesson,
} from "./day";
import { Box, Lessons, Loaded, Tasks, Today, type News } from "./parts";
import { useActiveTasks, useAttendance, useLessonsToday } from "./useHome";

const { teacherSick, teacherProud } = POSES;

export function TeacherHome({
  userId,
  name,
}: {
  userId: string;
  name: string;
}) {
  const now = useNow();
  const schedules = useLessonsToday(userId, now);
  const attendance = useAttendance(userId, now, "today");
  const tasks = useActiveTasks(userId);

  const lessons = toLessons(schedules.data ?? [], now);
  const missing = new Set(
    withoutAttendance(lessons, attendance.data ?? [], now).map(
      (lesson) => lesson.id,
    ),
  );
  const running = (tasks.data ?? [])
    .filter((task) => task.dueDate >= now)
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  const news = (): News | null => {
    if (schedules.isPending || attendance.isPending) return null;
    if (schedules.isError) {
      return { says: "", text: "Sebagian kabar belum bisa dimuat." };
    }
    if (!lessons.length) {
      return {
        says: "Tidak ada jadwal mengajar hari ini.",
        text: running.length
          ? `${running.length} tugas sedang berjalan.`
          : "Selamat beristirahat.",
      };
    }
    const text = lessonLine(lessons, now, true);
    if (!attendance.isError && missing.size) {
      return {
        says: `Absensi ${missing.size} pelajaran belum diisi.`,
        text,
        pose: teacherSick,
        action: { label: "Isi absensi", href: "/dashboard/attendance" },
      };
    }
    const hasStarted = lessons.some(
      (lesson) => lesson.state === "done" || lesson.state === "now",
    );
    return !attendance.isError && hasStarted
      ? { says: "Absensi sudah terisi.", text, pose: teacherProud }
      : { says: `Ada ${lessons.length} pelajaran hari ini.`, text };
  };

  const detail = (lesson: Lesson) =>
    [lesson.className, lesson.room].filter(Boolean).join(", ");

  const tag = (lesson: Lesson) => {
    if (
      attendance.isPending ||
      attendance.isError ||
      lesson.state === "next" ||
      lesson.state === "later"
    ) {
      return null;
    }
    return missing.has(lesson.id) ? (
      <em className="late">Belum diabsen</em>
    ) : (
      <em className="ok">Sudah diabsen</em>
    );
  };

  return (
    <div className="lp today">
      <Today
        who="teacher"
        poses={[teacherSick, teacherProud]}
        name={name}
        news={news()}
      />
      <div className="cols">
        <Box
          title="Mengajar hari ini"
          link={{ label: "Jadwal", href: "/dashboard/schedules" }}
        >
          <Loaded from={[schedules]}>
            {() => <Lessons lessons={lessons} detail={detail} tag={tag} />}
          </Loaded>
        </Box>
        <Box
          title="Tugas berjalan"
          link={{ label: "Semua tugas", href: "/dashboard/assignments" }}
        >
          <Loaded from={[tasks]}>
            {() => (
              <Tasks
                tasks={running}
                now={now}
                none="Tidak ada tugas yang sedang berjalan."
                limit={6}
              />
            )}
          </Loaded>
        </Box>
      </div>
    </div>
  );
}
