"use client";

import Link from "next/link";
import { POSES } from "@/components/landing/art";
import type { AssignmentSummary } from "@/lib/schemas";
import {
  clock,
  lessonLine,
  toLessons,
  useNow,
  withoutAttendance,
  type Lesson,
} from "./day";
import {
  Box,
  Coming,
  First,
  Hello,
  Lessons,
  Loaded,
  Rest,
  Tasks,
  type News,
} from "./parts";
import { ClassMark, SubjectMark } from "./marks";
import {
  useActiveTasks,
  useAttendance,
  useClassNames,
  useDayOff,
  useTeachingToday,
  useToMark,
} from "./useHome";

const { teacherSick, teacherProud } = POSES;

export function TeacherHome({
  userId,
  name,
}: {
  userId: string;
  name: string;
}) {
  const now = useNow();
  const schedules = useTeachingToday(userId, now);
  const dayOff = useDayOff(userId, now);
  const attendance = useAttendance(userId, now, "today");
  const tasks = useActiveTasks(userId);
  const waiting = useToMark(userId);
  const classNames = useClassNames(userId);

  const lessons = toLessons(schedules.data ?? [], now);
  const missing = new Set(
    withoutAttendance(lessons, attendance.data ?? [], now).map(
      (lesson) => lesson.id,
    ),
  );
  const running = (tasks.data ?? [])
    .filter((task) => task.dueDate >= now)
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  const toMark = waiting.data ?? [];
  const classOf = (task: AssignmentSummary) =>
    task.classIds
      .map((id) => classNames.data?.get(id))
      .filter(Boolean)
      .join(", ") || task.subjectName;

  // Their own subject is the same all day; the class is what differs.
  const markOf = (task: AssignmentSummary) => {
    const className = classNames.data?.get(task.classIds[0] ?? "");
    return className && task.classIds.length === 1 ? (
      <ClassMark name={className} />
    ) : (
      <SubjectMark name={task.subjectName} />
    );
  };

  const news = (): News | null => {
    if (schedules.isPending || attendance.isPending) return null;
    if (schedules.isError) {
      return {
        says: "Jadwal belum bisa dimuat.",
        text: "Coba buka lagi sebentar lagi.",
      };
    }
    const where = (lesson: Lesson) =>
      `${lesson.subjectName}, ${lesson.className}`;
    const when = (lesson: Lesson) =>
      `${clock(lesson.startTime)}–${clock(lesson.endTime)}${lesson.room ? `, ${lesson.room}` : ""}`;
    const first = lessons.find((lesson) => missing.has(lesson.id));
    if (!attendance.isError && first) {
      return {
        why:
          missing.size > 1
            ? `${missing.size} pelajaran belum diabsen`
            : "Belum diabsen",
        says: where(first),
        text: when(first),
        pose: teacherSick,
        action: { label: "Isi absensi", href: "/dashboard/attendance" },
      };
    }
    const next = lessons.find((lesson) => lesson.state === "next");
    if (next) {
      return {
        why: "Mengajar berikutnya",
        says: where(next),
        text: when(next),
      };
    }
    return lessons.length
      ? {
          says: "Absensi hari ini sudah lengkap.",
          text: "Tidak ada pelajaran lagi sesudah ini.",
          pose: teacherProud,
        }
      : {
          says: "Tidak ada jadwal mengajar hari ini.",
          text: toMark.length ? "Bisa dipakai untuk menilai tugas." : "",
        };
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
      <Link href="/dashboard/attendance">Isi absensi</Link>
    ) : (
      <em>Sudah diabsen</em>
    );
  };

  return (
    <div className="lp today">
      <Hello
        name={name}
        text={
          schedules.data
            ? dayOff || lessonLine(lessons, now, true)
            : "Jadwal hari ini sedang dimuat."
        }
      />
      <div className="main">
        <First
          who="teacher"
          poses={[teacherSick, teacherProud]}
          news={news()}
        />
        <Box
          title="Mengajar hari ini"
          link={{ label: "Jadwal seminggu", href: "/dashboard/schedules" }}
        >
          <Loaded from={[schedules]}>
            {() => (
              <Lessons
                lessons={lessons}
                detail={detail}
                tag={tag}
                dayOff={dayOff}
                mark={(lesson) => <ClassMark name={lesson.className} />}
              />
            )}
          </Loaded>
        </Box>
        <Box
          title="Menunggu dinilai"
          link={{ label: "Penilaian", href: "/dashboard/grades" }}
        >
          <Loaded from={[waiting]}>
            {() =>
              toMark.length ? (
                <>
                  <ul className="rows">
                    {toMark.slice(0, 5).map((item) => (
                      <li key={item.id}>
                        {markOf(item)}
                        <div>
                          <b>
                            <Link href={`/dashboard/assignments/${item.id}`}>
                              {item.title}
                            </Link>
                          </b>
                          <span>{classOf(item)}</span>
                        </div>
                        <em>{item.count} jawaban</em>
                      </li>
                    ))}
                  </ul>
                  <Rest count={toMark.length - 5} />
                </>
              ) : (
                <p className="none">Semua jawaban sudah dinilai.</p>
              )
            }
          </Loaded>
        </Box>
      </div>
      <aside className="side">
        <Box
          title="Tugas berjalan"
          link={{ label: "Semua tugas", href: "/dashboard/assignments" }}
        >
          <Loaded from={[tasks]}>
            {() => (
              <Tasks
                tasks={running}
                now={now}
                detail={classOf}
                mark={markOf}
                isNarrow
                href={(task) => `/dashboard/assignments/${task.id}`}
                none="Tidak ada tugas yang sedang berjalan."
              />
            )}
          </Loaded>
        </Box>
        <Coming userId={userId} now={now} />
      </aside>
    </div>
  );
}
