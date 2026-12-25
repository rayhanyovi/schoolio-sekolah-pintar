"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import { POSES } from "@/components/landing/art";
import { getAnalyticsOverview } from "@/lib/handlers/analytics";
import { listSchedules } from "@/lib/handlers/schedules";
import { getSchoolProfile } from "@/lib/handlers/settings";
import {
  clock,
  dateKey,
  STATUS_WORDS,
  toLessons,
  useNow,
  withoutAttendance,
  type Status,
} from "./day";
import { Box, Loaded, Rest, Today, type News } from "./parts";
import { useAttendance, useLessonsToday } from "./useHome";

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
        says: "Yuk, lengkapi sekolahnya.",
        text: `Tinggal ${todo.length} langkah lagi.`,
        action: todo[0],
      };
    }
    if (today.isError) {
      return { says: "", text: "Sebagian kabar belum bisa dimuat." };
    }
    if (!lessons.length) {
      return {
        says: "Tidak ada pelajaran hari ini.",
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

  const count = (status: Status) =>
    records.filter((record) => record.status === status).length;

  return (
    <div className="lp today">
      <Today
        who="admin"
        poses={[adminClash, adminReport, adminSaved, adminCalendar]}
        name={name}
        news={news()}
      />

      {todo.length > 0 && (
        <Box title="Langkah berikutnya">
          <ul className="setup">
            {setup.map((step) => (
              <li key={step.label}>
                {step.done ? (
                  <span className="done">
                    <Check aria-hidden="true" />
                    {step.label}
                    <span className="vh"> (selesai)</span>
                  </span>
                ) : (
                  <Link href={step.href}>
                    {step.label}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {school.data?.schoolCode && (
            <p className="code">
              Guru dan siswa juga bisa mendaftar sendiri dengan kode sekolah{" "}
              <b>{school.data.schoolCode}</b>.
            </p>
          )}
        </Box>
      )}

      {!overview.isError && (
        <ul className="counts">
          {(
            [
              ["Siswa", totals?.totalStudents, "users", "green"],
              ["Guru", totals?.totalTeachers, "users", "sun"],
              ["Orang tua", totals?.totalParents, "users", "sky"],
              ["Kelas", totals?.totalClasses, "classes", "pink"],
            ] as const
          ).map(([label, value, page, color]) => (
            <li key={label}>
              <Link
                href={`/dashboard/${page}`}
                style={{ background: `var(--${color})` } as CSSProperties}
              >
                <strong>{value?.toLocaleString("id-ID") ?? "–"}</strong>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="cols">
        <Box
          title="Kehadiran hari ini"
          link={{ label: "Laporan", href: "/dashboard/analytics" }}
        >
          <Loaded from={[attendance]}>
            {() =>
              records.length ? (
                <div className="share">
                  <div aria-hidden="true">
                    {STATUSES.map(
                      (status) =>
                        count(status) > 0 && (
                          <i
                            key={status}
                            className={status.toLowerCase()}
                            style={{ flexGrow: count(status) }}
                          />
                        ),
                    )}
                  </div>
                  <dl>
                    {STATUSES.map((status) => (
                      <div key={status} className={status.toLowerCase()}>
                        <dt>{STATUS_WORDS[status]}</dt>
                        <dd>{count(status).toLocaleString("id-ID")}</dd>
                      </div>
                    ))}
                  </dl>
                  <p>
                    Dari {records.length.toLocaleString("id-ID")} catatan. Satu
                    siswa bisa punya beberapa catatan sehari, satu per
                    pelajaran.
                  </p>
                </div>
              ) : (
                <p className="none">Belum ada absensi hari ini.</p>
              )
            }
          </Loaded>
        </Box>
        <Box
          title="Belum diabsen"
          link={{ label: "Absensi", href: "/dashboard/attendance" }}
        >
          <Loaded from={[today, attendance]}>
            {() =>
              missing.length ? (
                <>
                  <ol className="lessons">
                    {missing.slice(0, 5).map((lesson) => (
                      <li key={lesson.id}>
                        <time>{clock(lesson.startTime)}</time>
                        <div>
                          <b>
                            {lesson.className}, {lesson.subjectName}
                          </b>
                          <span>
                            {lesson.teacherName || "Guru belum ditentukan"}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <Rest count={missing.length - 5} />
                </>
              ) : (
                <p className="none">
                  {lessons.length
                    ? "Semua pelajaran yang sudah mulai punya absensi."
                    : "Tidak ada pelajaran hari ini."}
                </p>
              )
            }
          </Loaded>
        </Box>
      </div>
    </div>
  );
}
