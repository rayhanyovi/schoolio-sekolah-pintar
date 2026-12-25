"use client";

import { useQuery } from "@tanstack/react-query";
import { POSES } from "@/components/landing/art";
import { listParentChildren } from "@/lib/handlers/users";
import {
  firstName,
  openTasks,
  recentGrades,
  statusOn,
  useNow,
  type Status,
} from "./day";
import { Box, Loaded, Marks, Tasks, Today, Week, type News } from "./parts";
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
      return { says: "", text: "Sebagian kabar belum bisa dimuat." };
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
    return {
      says: attendance.isError ? "" : "Belum ada absensi hari ini.",
      text,
    };
  };

  return (
    <div className="lp today">
      <Today
        who="parent"
        poses={[parentAbsent, parentSick, parentCall]}
        name={name}
        news={news()}
      />
      {(children.isError || children.isPending) && (
        <Box title="Kabar anak">
          <Loaded from={[children]}>{() => null}</Loaded>
        </Box>
      )}
      {kids.map((kid) => (
        <Box title={kid.name} key={kid.id} className="kid">
          <Loaded from={[attendance]}>
            {() => <Week records={kid.records} now={now} />}
          </Loaded>
          <div className="cols">
            <div>
              <h3>Tugas</h3>
              <Loaded from={[tasks, submissions]}>
                {() => (
                  <Tasks
                    tasks={kid.open}
                    now={now}
                    none="Tidak ada tugas yang menunggu."
                  />
                )}
              </Loaded>
            </div>
            <div>
              <h3>Nilai terbaru</h3>
              <Loaded from={[submissions]}>
                {() => <Marks grades={kid.grades} />}
              </Loaded>
            </div>
          </div>
        </Box>
      ))}
    </div>
  );
}
