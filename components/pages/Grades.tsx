"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ROLES } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import { Card, CardContent } from "@/components/ui/card";
import { List, Row } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ChildPicker,
  NO_CHILDREN,
  useViewedStudent,
} from "@/components/dash/ChildPicker";
import { classSubjects } from "@/lib/class-subjects";
import { getErrorMessage } from "@/lib/utils";
import { listSchedules } from "@/lib/handlers/schedules";
import { getGradesSummary, listGrades } from "@/lib/handlers/grades";

const decimal = (value: number) =>
  value.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

export default function Grades() {
  const { role } = useRoleContext();
  if (role === ROLES.TEACHER || role === ROLES.ADMIN) {
    return <TeacherGradesView />;
  }
  return (
    <StudentGradesView
      title={role === ROLES.PARENT ? "Nilai anak" : "Nilai saya"}
    />
  );
}

function TeacherGradesView() {
  const { userId } = useRoleContext();
  const [pickedKey, setPickedKey] = useState("");
  const schedulesQuery = useQuery({
    queryKey: ["schedules", userId],
    queryFn: () => listSchedules(),
    staleTime: 0,
  });
  const lessons = classSubjects(schedulesQuery.data ?? []);
  const lesson = lessons.find((item) => item.key === pickedKey) ?? lessons[0];
  const summaryQuery = useQuery({
    queryKey: ["grades-summary", userId, lesson?.key],
    queryFn: () =>
      getGradesSummary({
        classId: lesson.classId,
        subjectId: lesson.subjectId,
      }),
    enabled: Boolean(lesson),
    staleTime: 0,
  });
  const gradeSummary = summaryQuery.data ?? [];
  const error = schedulesQuery.error ?? summaryQuery.error;
  const hasNoLessons = schedulesQuery.isSuccess && !lessons.length;
  const isLoading = !error && !hasNoLessons && summaryQuery.isPending;

  const classAverage = gradeSummary.length
    ? gradeSummary.reduce((sum, row) => sum + row.average, 0) / gradeSummary.length
    : 0;
  const highestAvg = gradeSummary.length
    ? Math.max(...gradeSummary.map((row) => row.average))
    : 0;
  const lowestAvg = gradeSummary.length
    ? Math.min(...gradeSummary.map((row) => row.average))
    : 0;

  return (
    <div className="space-y-6">
      <PageHead title="Penilaian" facts={!gradeSummary.length ? [hasNoLessons ? "Belum ada jadwal mengajar" : "Belum ada nilai"] : [`${gradeSummary.length} siswa punya nilai`, `rata-rata ${decimal(classAverage)}`, `tertinggi ${decimal(highestAvg)}`, `terendah ${decimal(lowestAvg)}`]} isLoading={isLoading}>
        {lesson && (
          <Select value={lesson.key} onValueChange={setPickedKey}>
            <SelectTrigger
              className="w-full sm:w-[300px]"
              aria-label="Kelas dan mata pelajaran"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {lessons.map((item) => (
                <SelectItem key={item.key} value={item.key}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </PageHead>

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Nilai belum bisa dimuat.")}
        </p>
      )}

      {!hasNoLessons && !error && <Card>
        <CardContent className="p-2">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">No</TableHead>
                  <TableHead>Nama</TableHead>
                  <TableHead className="text-center">Tugas dinilai</TableHead>
                  <TableHead className="text-center">Rata-rata</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gradeSummary.map((student, idx) => (
                  <TableRow key={student.studentId}>
                    <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="font-medium">{student.studentName}</TableCell>
                    <TableCell className="text-center">{student.assignments}</TableCell>
                    <TableCell className="text-center">
                      <b>{decimal(student.average)}</b>
                    </TableCell>
                    <TableCell className="text-center">
                      {student.average >= 75 ? "Tuntas" : <b className="text-destructive">Perlu remedial</b>}
                    </TableCell>
                  </TableRow>
                ))}
                {gradeSummary.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                      {isLoading ? "Memuat nilai..." : "Belum ada tugas yang dinilai di kelas ini."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>}
    </div>
  );
}

function StudentGradesView({ title }: { title: string }) {
  const { userId } = useRoleContext();
  const viewed = useViewedStudent();
  const { studentId, classId, hasNoChildren } = viewed;
  const schedulesQuery = useQuery({
    queryKey: ["schedules", userId],
    queryFn: () => listSchedules(),
    staleTime: 0,
  });
  const gradesQuery = useQuery({
    queryKey: ["submissions", studentId],
    queryFn: () => listGrades({ studentId }),
    enabled: Boolean(studentId),
    staleTime: 0,
  });
  const error = viewed.error ?? gradesQuery.error;
  const isLoading = !error && !hasNoChildren && gradesQuery.isPending;
  const schedules = useMemo(() => schedulesQuery.data ?? [], [schedulesQuery.data]);
  const grades = useMemo(() => gradesQuery.data ?? [], [gradesQuery.data]);
  const teacherBySubject = useMemo(() => {
    const map = new Map<string, string>();
    schedules
      .filter((schedule) => (classId ? schedule.classId === classId : true))
      .forEach((schedule) => {
        if (!map.has(schedule.subjectId)) {
          map.set(schedule.subjectId, schedule.teacherName);
        }
      });
    return map;
  }, [schedules, classId]);

  const subjectGrades = useMemo(() => {
    const buckets = new Map<
      string,
      { subjectId: string; subjectName: string; total: number; count: number }
    >();
    grades.forEach((entry) => {
      if (entry.grade === null || entry.grade === undefined) return;
      const existing = buckets.get(entry.subjectId);
      if (existing) {
        existing.total += entry.grade;
        existing.count += 1;
      } else {
        buckets.set(entry.subjectId, {
          subjectId: entry.subjectId,
          subjectName: entry.subjectName,
          total: entry.grade,
          count: 1,
        });
      }
    });
    return Array.from(buckets.values()).map((entry) => ({
      subjectId: entry.subjectId,
      subjectName: entry.subjectName,
      assignments: entry.count,
      average: entry.count ? entry.total / entry.count : 0,
      teacherName: teacherBySubject.get(entry.subjectId) ?? "-",
    }));
  }, [grades, teacherBySubject]);

  const overallAverage = subjectGrades.length
    ? subjectGrades.reduce((sum, subject) => sum + subject.average, 0) / subjectGrades.length
    : 0;
  const totalAssignments = subjectGrades.reduce((sum, subject) => sum + subject.assignments, 0);

  const recentGrades = grades
    .filter((grade) => grade.grade !== null && grade.grade !== undefined)
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <PageHead title={title} facts={[hasNoChildren ? NO_CHILDREN : subjectGrades.length ? `Rata-rata ${decimal(overallAverage)} dari ${totalAssignments} tugas di ${subjectGrades.length} mata pelajaran` : "Belum ada nilai"]} isLoading={isLoading}>
        <ChildPicker {...viewed} />
      </PageHead>

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Nilai belum bisa dimuat.")}
        </p>
      )}

      {gradesQuery.isSuccess && subjectGrades.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">
          Belum ada tugas yang dinilai.
        </p>
      )}

      {subjectGrades.length > 0 && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <List>
            {subjectGrades.map((subject) => (
              <Row
                key={subject.subjectId}
                title={subject.subjectName}
                detail={[
                  subject.teacherName !== "-" && subject.teacherName,
                  `${subject.assignments} tugas`,
                ]}
              >
                <span className="bar" aria-hidden>
                  <i style={{ width: `${subject.average}%` }} />
                </span>
                <b className="score">{decimal(subject.average)}</b>
              </Row>
            ))}
          </List>
          <section>
            <h2 className="mb-3 font-display text-lg font-bold">Baru dinilai</h2>
            <List>
              {recentGrades.map((grade) => (
                <Row
                  key={grade.id}
                  title={grade.assignmentTitle}
                  detail={[grade.subjectName]}
                  text={grade.feedback}
                  className="noted"
                >
                  <b className="score">{grade.grade}</b>
                </Row>
              ))}
            </List>
          </section>
        </div>
      )}
    </div>
  );
}
