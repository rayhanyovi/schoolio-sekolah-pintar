import type { ScheduleSummary } from "@/lib/schemas";

/** Satu entri per kelas dan pelajaran, berapa pun jam pelajarannya seminggu. */
export const classSubjects = (schedules: ScheduleSummary[]) => {
  const found = new Map<
    string,
    {
      key: string;
      label: string;
      classId: string;
      subjectId: string;
      teacherId: string | null;
    }
  >();
  for (const item of schedules) {
    const key = `${item.classId} ${item.subjectId}`;
    const teacherId = found.get(key)?.teacherId ?? item.teacherId ?? null;
    found.set(key, {
      key,
      label: `${item.className}, ${item.subjectName}`,
      classId: item.classId,
      subjectId: item.subjectId,
      teacherId,
    });
  }
  return [...found.values()].sort((a, b) =>
    a.label.localeCompare(b.label, "id", { numeric: true }),
  );
};
