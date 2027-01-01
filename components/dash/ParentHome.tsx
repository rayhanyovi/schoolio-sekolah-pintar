"use client";

import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { POSES } from "@/components/landing/art";
import { listParentChildren } from "@/lib/handlers/users";
import {
  dueLabel,
  firstName,
  isLate,
  openTasks,
  recentGrades,
  statusOn,
  useNow,
  type Status,
} from "./day";
import {
  Box,
  Coming,
  First,
  Hello,
  Loaded,
  Marks,
  Tasks,
  Week,
  type News,
} from "./parts";
import { useActiveTasks, useAttendance, useSubmissions } from "./useHome";

const { parentAbsent, parentSick, parentCall } = POSES;
const ATTENDANCE = { label: "Lihat kehadiran", href: "/dashboard/attendance" };

const joined = (names: string[]) => new Intl.ListFormat("id").format(names);

export function ParentHome({ userId, name }: { userId: string; name: string }) {
  const now = useNow();
  const children = useQuery({
    queryKey: ["home", userId, "children"],
    // A child without a class this year is still linked.
    queryFn: () => listParentChildren({ includeAllAcademicYears: true }),
  });
  const attendance = useAttendance(userId, now, "week");
  const tasks = useActiveTasks(userId);
  const submissions = useSubmissions(userId);

  const kids = (children.data ?? []).map((child) => {
    const classId = child.studentProfile?.classId;
    const records = (attendance.data ?? []).filter(
      (record) => record.studentId === child.id,
    );
    return {
      id: child.id,
      name: child.name,
      records,
      today: statusOn(records, now),
      grades: recentGrades(submissions.data ?? [], child.id),
      open: openTasks(
        (tasks.data ?? []).filter(
          (task) => classId && task.classIds.includes(classId),
        ),
        submissions.data ?? [],
        now,
        child.id,
      ),
    };
  });

  const news = (): News | null => {
    if (
      [children, attendance, tasks, submissions].some(
        (query) => query.isPending,
      )
    ) {
      return null;
    }
    if (children.isError) {
      return {
        says: "Kabar anak belum bisa dimuat.",
        text: "Coba buka lagi sebentar lagi.",
      };
    }
    if (!kids.length) {
      return {
        says: "Belum ada anak yang terhubung.",
        text: "Hubungi admin sekolah untuk menghubungkan akun ini.",
      };
    }
    const count = kids.reduce((sum, kid) => sum + kid.open.length, 0);
    const text =
      tasks.isError || submissions.isError
        ? ""
        : count
          ? `Ada ${count} tugas yang belum dikumpulkan.`
          : "Tidak ada tugas yang menunggu.";
    const who = (status: Status) =>
      joined(
        kids
          .filter((kid) => kid.today === status)
          .map((kid) => firstName(kid.name)),
      );
    if (who("ABSENT")) {
      return {
        says: `${who("ABSENT")} tercatat alpa hari ini.`,
        text,
        pose: parentAbsent,
        action: ATTENDANCE,
      };
    }
    if (who("SICK")) {
      return {
        says: `${who("SICK")} tercatat sakit hari ini.`,
        text,
        pose: parentSick,
        action: ATTENDANCE,
      };
    }
    if (who("PERMIT")) {
      return {
        says: `${who("PERMIT")} tercatat izin hari ini.`,
        text,
        action: ATTENDANCE,
      };
    }
    if (who("PRESENT")) {
      return {
        says: `${who("PRESENT")} hadir hari ini.`,
        text,
        pose: parentCall,
      };
    }
    // No attendance yet today, so the nearest assignment is the news.
    const [task] = kids
      .flatMap((kid) => kid.open)
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
    return task
      ? {
          why: isLate(task.dueDate, now)
            ? "Lewat tenggat, masih diterima"
            : "Tenggat paling dekat",
          says: task.title,
          text: `${task.subjectName}. ${dueLabel(task.dueDate, now)}.`,
          action: { label: "Lihat tugas", href: "/dashboard/assignments" },
        }
      : {
          says: "Tidak ada tugas yang menunggu.",
          text: attendance.isError
            ? "Absensi belum bisa dimuat."
            : "Belum ada absensi hari ini.",
        };
  };

  return (
    <div className="lp today">
      <Hello
        name={name}
        text={
          kids.length
            ? `Kabar ${joined(kids.map((kid) => firstName(kid.name)))} di sekolah.`
            : "Kabar anak di sekolah."
        }
      />
      <div className="main">
        <First
          who="parent"
          poses={[parentAbsent, parentSick, parentCall]}
          news={news()}
        />
        {kids.map((kid) => {
          // With one child the name is already in the greeting.
          const of = kids.length > 1 ? ` ${firstName(kid.name)}` : "";
          return (
            <Fragment key={kid.id}>
              <Box
                title={`Kehadiran${of} minggu ini`}
                link={{ label: "Riwayat", href: "/dashboard/attendance" }}
              >
                <Loaded from={[attendance]}>
                  {() => <Week records={kid.records} now={now} />}
                </Loaded>
              </Box>
              <Box
                title={`Tugas${of} yang menunggu`}
                link={{ label: "Semua tugas", href: "/dashboard/assignments" }}
              >
                <Loaded from={[tasks, submissions]}>
                  {() => (
                    <Tasks
                      tasks={kid.open}
                      now={now}
                      none="Tidak ada tugas yang menunggu."
                    />
                  )}
                </Loaded>
              </Box>
            </Fragment>
          );
        })}
      </div>
      <aside className="side">
        {kids.map((kid) => (
          <Box
            key={kid.id}
            title={
              kids.length > 1 ? `Nilai ${firstName(kid.name)}` : "Nilai terbaru"
            }
            link={{ label: "Semua nilai", href: "/dashboard/grades" }}
          >
            <Loaded from={[submissions]}>
              {() => <Marks grades={kid.grades} />}
            </Loaded>
          </Box>
        ))}
        <Coming userId={userId} now={now} />
      </aside>
    </div>
  );
}
