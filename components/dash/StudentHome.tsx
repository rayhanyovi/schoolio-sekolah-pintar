"use client";

import { POSES } from "@/components/landing/art";
import {
  dueLabel,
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
  Coming,
  First,
  Hello,
  Lessons,
  Loaded,
  Marks,
  Tasks,
  Week,
  type News,
} from "./parts";
import {
  useActiveTasks,
  useAttendance,
  useDayOff,
  useLessonsToday,
  useSubmissions,
} from "./useHome";

const { studentSigh, studentHandin, studentCool } = POSES;
const work = (task: { id: string }) => `/dashboard/assignments/${task.id}/work`;

export function StudentHome({
  userId,
  name,
}: {
  userId: string;
  name: string;
}) {
  const now = useNow();
  const schedules = useLessonsToday(userId, now);
  const dayOff = useDayOff(userId, now);
  const tasks = useActiveTasks(userId);
  const submissions = useSubmissions(userId);
  const attendance = useAttendance(userId, now, "week");

  const lessons = toLessons(schedules.data ?? [], now);
  const open = openTasks(tasks.data ?? [], submissions.data ?? [], now);

  const news = (): News | null => {
    if (tasks.isPending || submissions.isPending) return null;
    if (tasks.isError || submissions.isError) {
      return {
        says: "Tugas belum bisa dimuat.",
        text: "Coba buka lagi sebentar lagi.",
      };
    }
    const [task] = open;
    if (task) {
      const late = isLate(task.dueDate, now);
      return {
        why: late ? "Lewat tenggat, masih diterima" : "Tenggat paling dekat",
        says: task.title,
        text: `${task.subjectName}. ${dueLabel(task.dueDate, now)}.`,
        pose: late ? studentSigh : studentHandin,
        action: { label: "Kerjakan", href: work(task) },
      };
    }
    return tasks.data.length
      ? {
          says: "Semua tugas sudah dikumpulkan.",
          text: "Tinggal menunggu nilainya.",
          pose: studentCool,
        }
      : { says: "Belum ada tugas.", text: "Tugas baru akan muncul di sini." };
  };

  const detail = (lesson: Lesson) =>
    [lesson.teacherName, lesson.room].filter(Boolean).join(", ") ||
    "Guru belum ditentukan";

  return (
    <div className="lp today">
      <Hello
        name={name}
        text={
          schedules.data
            ? dayOff || lessonLine(lessons, now)
            : "Jadwal hari ini sedang dimuat."
        }
      />
      <div className="main">
        <First
          who="student"
          poses={[studentSigh, studentHandin, studentCool]}
          news={news()}
        />
        <Box
          title="Pelajaran hari ini"
          link={{ label: "Jadwal seminggu", href: "/dashboard/schedules" }}
        >
          <Loaded from={[schedules]}>
            {() => <Lessons lessons={lessons} detail={detail} dayOff={dayOff} />}
          </Loaded>
        </Box>
        {/* The first one is already on top. */}
        {open.length > 1 && (
          <Box
            title="Tugas lainnya"
            link={{ label: "Semua tugas", href: "/dashboard/assignments" }}
          >
            <Tasks tasks={open.slice(1)} now={now} none="" href={work} />
          </Box>
        )}
      </div>
      <aside className="side">
        <Box
          title="Kehadiran minggu ini"
          link={{ label: "Riwayat", href: "/dashboard/attendance" }}
        >
          <Loaded from={[attendance]}>
            {() => <Week records={attendance.data ?? []} now={now} />}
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
        <Coming userId={userId} now={now} />
      </aside>
    </div>
  );
}
