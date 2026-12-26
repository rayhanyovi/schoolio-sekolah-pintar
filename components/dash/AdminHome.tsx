"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { POSES } from "@/components/landing/art";
import { getAnalyticsOverview } from "@/lib/handlers/analytics";
import { listSchedules } from "@/lib/handlers/schedules";
import { getSchoolProfile } from "@/lib/handlers/settings";
import {
  clock,
  dateKey,
  statusOn,
  STATUS_WORDS,
  toLessons,
  useNow,
  withoutAttendance,
  type Lesson,
  type Status,
} from "./day";
import { ClassMark } from "./marks";
import { Box, Coming, First, Hello, Loaded, type News } from "./parts";
import { useAttendance, useDayOff, useLessonsToday } from "./useHome";

const { adminClash, adminReport, adminSaved, adminCalendar } = POSES;
const ATTENDANCE = { label: "Buka absensi", href: "/dashboard/attendance" };
const STATUSES = Object.keys(STATUS_WORDS) as Status[];

export function AdminHome({ userId, name }: { userId: string; name: string }) {
  const now = useNow();
  const overview = useQuery({
    queryKey: ["home", userId, "overview"],
    queryFn: getAnalyticsOverview,
    staleTime: 0,
  });
  const today = useLessonsToday(userId, now);
  const dayOff = useDayOff(userId, now);
  // An empty day can mean a free day or a school without a schedule yet.
  const anyLesson = useQuery({
    queryKey: ["home", userId, "any-lesson"],
    queryFn: () => listSchedules().then((rows) => rows.length > 0),
    enabled: today.data?.length === 0,
    staleTime: 0,
  });
  const attendance = useAttendance(userId, now, "today");

  const lessons = toLessons(today.data ?? [], now);
  const records = (attendance.data ?? []).filter(
    (record) => dateKey(record.date) === dateKey(now),
  );
  const missing = withoutAttendance(lessons, records, now);

  const totals = overview.data;
  const hasSchedule = lessons.length > 0 || anyLesson.data === true;
  const isChecking =
    overview.isPending ||
    today.isPending ||
    (today.data?.length === 0 && anyLesson.isPending);
  const isUnsure = overview.isError || today.isError || anyLesson.isError;
  const setup =
    totals && !isChecking && !isUnsure
      ? [
          {
            done: totals.totalClasses > 0,
            label: "Tambah kelas",
            href: "/dashboard/classes",
          },
          {
            done: totals.totalTeachers > 0,
            label: "Tambah guru",
            href: "/dashboard/users",
          },
          {
            done: totals.totalStudents > 0,
            label: "Tambah siswa",
            href: "/dashboard/users",
          },
          {
            done: hasSchedule,
            label: "Susun jadwal",
            href: "/dashboard/schedules",
          },
        ]
      : [];
  const todo = setup.filter((step) => !step.done);
  const school = useQuery({
    queryKey: ["home", userId, "school"],
    queryFn: getSchoolProfile,
    enabled: todo.length > 0,
  });

  const news = (): News | null => {
    if (isChecking || attendance.isPending) return null;
    if (todo.length) {
      return {
        why: `Tinggal ${todo.length} langkah lagi`,
        says: "Lengkapi data sekolah.",
        text: "Setelah ini guru dan siswa bisa mulai memakai jadwal dan absensi.",
        action: todo[0],
      };
    }
    if (today.isError) {
      return {
        says: "Jadwal belum bisa dimuat.",
        text: "Coba buka lagi sebentar lagi.",
      };
    }
    if (!lessons.length) {
      return {
        says: dayOff || "Tidak ada pelajaran hari ini.",
        text: "Waktu yang pas untuk merapikan jadwal.",
        pose: adminCalendar,
        action: { label: "Buka jadwal", href: "/dashboard/schedules" },
      };
    }
    const started = lessons.filter(
      (lesson) => lesson.state === "done" || lesson.state === "now",
    ).length;
    const text = `${started} dari ${lessons.length} pelajaran hari ini sudah mulai.`;
    if (attendance.isError || !started) {
      return { says: `Ada ${lessons.length} pelajaran hari ini.`, text };
    }
    if (missing.length) {
      return {
        says: `Absensi ${missing.length} pelajaran belum diisi.`,
        text,
        pose: adminClash,
        action: ATTENDANCE,
      };
    }
    const absent = new Set(
      records
        .filter((record) => record.status === "ABSENT")
        .map((record) => record.studentId),
    ).size;
    return absent
      ? {
          says: `${absent} siswa alpa hari ini.`,
          text,
          pose: adminReport,
          action: ATTENDANCE,
        }
      : { says: "Absensi sudah terisi semua.", text, pose: adminSaved };
  };

  // A student has one record per lesson; here each student counts once.
  const byStudent = new Map<string, typeof records>();
  for (const record of records) {
    const own = byStudent.get(record.studentId);
    if (own) own.push(record);
    else byStudent.set(record.studentId, [record]);
  }
  const statuses = [...byStudent.values()].map((own) => statusOn(own, now));
  const count = (status: Status) =>
    statuses.filter((item) => item === status).length;

  // For every class the lesson going on, or else the next or the last one.
  const isMissing = new Set(missing.map((lesson) => lesson.id));
  const byClass = new Map<string, Lesson[]>();
  for (const lesson of lessons) {
    byClass.set(lesson.classId, [
      ...(byClass.get(lesson.classId) ?? []),
      lesson,
    ]);
  }
  const classes = [...byClass.values()]
    .map((own) => ({
      lesson:
        own.find((lesson) => lesson.state === "now") ??
        own.find((lesson) => lesson.state === "next") ??
        own[own.length - 1],
      unfilled: own.filter((lesson) => isMissing.has(lesson.id)).length,
    }))
    .sort((a, b) =>
      a.lesson.className.localeCompare(b.lesson.className, "id", {
        numeric: true,
      }),
    );
  const moment = (lesson: Lesson) =>
    lesson.state === "now"
      ? `Sampai ${clock(lesson.endTime)}`
      : lesson.state === "done"
        ? "Sudah selesai"
        : `Mulai ${clock(lesson.startTime)}`;

  const total = (value: number | undefined, word: string) =>
    `${value?.toLocaleString("id-ID") ?? 0} ${word}`;

  return (
    <div className="lp today">
      <Hello
        name={name}
        text={
          totals
            ? `${total(totals.totalClasses, "kelas")}, ${total(totals.totalStudents, "siswa")}, dan ${total(totals.totalTeachers, "guru")} semester ini.`
            : "Kabar sekolah hari ini."
        }
      />
      <div className="main">
        <First
          who="admin"
          poses={[adminClash, adminReport, adminSaved, adminCalendar]}
          news={news()}
        />

        {todo.length > 0 && (
          <Box title="Yang perlu disiapkan">
            <ul className="rows">
              {setup.map((step) => (
                <li key={step.label}>
                  <div>
                    <b>
                      {step.done ? (
                        step.label
                      ) : (
                        <Link href={step.href}>{step.label}</Link>
                      )}
                    </b>
                  </div>
                  {step.done && (
                    <em>
                      <Check aria-hidden="true" /> Selesai
                    </em>
                  )}
                </li>
              ))}
            </ul>
            {school.data?.schoolCode && (
              <p className="sum">
                Guru dan siswa juga bisa mendaftar sendiri dengan kode sekolah{" "}
                <b>{school.data.schoolCode}</b>.
              </p>
            )}
          </Box>
        )}

        <Box
          title="Kelas saat ini"
          link={{ label: "Jadwal", href: "/dashboard/schedules" }}
        >
          <Loaded from={[today, attendance]}>
            {() =>
              classes.length ? (
                <ul className="rows classes">
                  {classes.map(({ lesson, unfilled }) => (
                    <li key={lesson.classId} className={lesson.state}>
                      <ClassMark name={lesson.className} />
                      <div>
                        <b>{lesson.className}</b>
                        <span>
                          {lesson.subjectName},{" "}
                          {lesson.teacherName || "guru belum ditentukan"}
                        </span>
                      </div>
                      <div>
                        <span>{moment(lesson)}</span>
                        {unfilled > 0 && (
                          <em className="late">{unfilled} belum diabsen</em>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="none">
                  {dayOff || "Tidak ada pelajaran hari ini."}
                </p>
              )
            }
          </Loaded>
        </Box>
      </div>

      <aside className="side">
        <Box
          title="Kehadiran hari ini"
          link={{ label: "Laporan", href: "/dashboard/analytics" }}
        >
          <Loaded from={[attendance]}>
            {() =>
              statuses.length ? (
                <div className="share">
                  <p>
                    <strong>
                      {Math.round((count("PRESENT") / statuses.length) * 100)}%
                    </strong>{" "}
                    dari {statuses.length.toLocaleString("id-ID")} siswa yang
                    sudah diabsen hadir penuh.
                  </p>
                  <div className="shares" aria-hidden="true">
                    {STATUSES.filter(count).map((status) => (
                      <i
                        key={status}
                        className={status.toLowerCase()}
                        style={{ flexGrow: count(status) }}
                      />
                    ))}
                  </div>
                  <dl>
                    {STATUSES.filter((status) => status !== "PRESENT").map(
                      (status) => (
                        <div key={status} className={status.toLowerCase()}>
                          <dt>{STATUS_WORDS[status]}</dt>
                          <dd>{count(status).toLocaleString("id-ID")}</dd>
                        </div>
                      ),
                    )}
                  </dl>
                </div>
              ) : (
                <p className="none">Belum ada absensi hari ini.</p>
              )
            }
          </Loaded>
        </Box>
        <Coming userId={userId} now={now} />
      </aside>
    </div>
  );
}
