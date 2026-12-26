"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ROLES } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import { score } from "@/components/grades/ReportCard";
import { WeightsDialog } from "@/components/grades/WeightsDialog";
import { Button } from "@/components/ui/button";
import { List, Row } from "@/components/dash/List";
import { SubjectMark } from "@/components/dash/marks";
import { PageHead } from "@/components/dash/PageHead";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  COMPONENTS,
  COMPONENT_LABEL,
  gradeOf,
  toWeights,
  type Mark,
  type Weights,
} from "@/lib/grading";
import {
  ChildPicker,
  NO_CHILDREN,
  useViewedStudent,
} from "@/components/dash/ChildPicker";
import { classSubjects } from "@/lib/class-subjects";
import { getErrorMessage } from "@/lib/utils";
import { listSchedules } from "@/lib/handlers/schedules";
import {
  getGradesSummary,
  listGrades,
  listGradeWeights,
  listReportCardClasses,
  upsertGradeWeight,
} from "@/lib/handlers/grades";

/** Di bawah ini siswa perlu remedial. */
const PASSING = 75;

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
  const { role, userId } = useRoleContext();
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

  const homeroomQuery = useQuery({
    queryKey: ["report-card-classes", userId],
    queryFn: () => listReportCardClasses(),
  });
  const weightsQuery = useQuery({
    queryKey: ["grade-weights", userId, lesson?.key],
    queryFn: () =>
      listGradeWeights({
        classId: lesson.classId,
        subjectId: lesson.subjectId,
      }),
    enabled: Boolean(lesson),
    staleTime: 0,
  });
  const weights = toWeights(weightsQuery.data?.[0]);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);

  const saveWeights = async (next: Weights) => {
    await upsertGradeWeight({
      classId: lesson.classId,
      subjectId: lesson.subjectId,
      homeworkWeight: next.HOMEWORK,
      quizWeight: next.QUIZ,
      examWeight: next.EXAM,
      practicalWeight: next.PRACTICAL,
    });
    await Promise.all(
      ["grades-summary", "grade-weights"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
    setIsEditing(false);
    toast({ title: "Bobot nilai disimpan" });
  };

  const classAverage =
    gradeSummary.reduce((sum, row) => sum + row.average, 0) /
    gradeSummary.length;
  const below = gradeSummary.filter((row) => row.average < PASSING).length;

  return (
    <div className="space-y-6">
      <PageHead
        title="Penilaian"
        facts={
          gradeSummary.length
            ? [
                `Rata-rata kelas ${score(classAverage)}`,
                below
                  ? `${below} dari ${gradeSummary.length} siswa perlu remedial`
                  : `semua ${gradeSummary.length} siswa tuntas`,
              ]
            : [hasNoLessons ? "Belum ada jadwal mengajar" : "Belum ada nilai"]
        }
        isLoading={isLoading}
      >
        {lesson && (
          <>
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
            <Button
              variant="outline"
              disabled={!weightsQuery.isSuccess}
              onClick={() => setIsEditing(true)}
            >
              Ubah bobot
            </Button>
          </>
        )}
        {role === ROLES.TEACHER && Boolean(homeroomQuery.data?.length) && (
          <Button asChild variant="outline">
            <Link href="/dashboard/report-cards">Rapor kelasku</Link>
          </Button>
        )}
      </PageHead>

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Nilai belum bisa dimuat.")}
        </p>
      )}
      {summaryQuery.isSuccess && gradeSummary.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">
          Nilai muncul di sini begitu ada tugas yang dinilai.
        </p>
      )}
      {gradeSummary.length > 0 && (
        <div
          className="list scroll"
          tabIndex={0}
          role="region"
          aria-label="Nilai siswa"
        >
          <table className="marks">
            <thead>
              <tr>
                <th scope="col">Siswa</th>
                {COMPONENTS.map((key) => (
                  <th key={key} scope="col">
                    {COMPONENT_LABEL[key]}
                    <small>{weights[key]}%</small>
                  </th>
                ))}
                <th scope="col">Nilai akhir</th>
              </tr>
            </thead>
            <tbody>
              {gradeSummary.map((row) => (
                <tr key={row.studentId}>
                  <th scope="row">{row.studentName}</th>
                  {COMPONENTS.map((key) => (
                    <td key={key} data-label={COMPONENT_LABEL[key]}>
                      {score(row.componentAverages[key])}
                    </td>
                  ))}
                  <td>
                    <b>{score(row.average)}</b>
                    {row.average < PASSING && (
                      <small className="low">Perlu remedial</small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {isEditing && lesson && (
        <WeightsDialog
          subject={lesson.label}
          weights={weights}
          onSave={saveWeights}
          onClose={() => setIsEditing(false)}
        />
      )}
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
  // Bobotnya sama dengan yang dipakai guru, jadi angkanya juga sama.
  const weightsQuery = useQuery({
    queryKey: ["grade-weights", userId],
    queryFn: () => listGradeWeights(),
    staleTime: 0,
  });
  const error = viewed.error ?? gradesQuery.error ?? weightsQuery.error;
  const isLoading =
    !error &&
    !hasNoChildren &&
    (gradesQuery.isPending || weightsQuery.isPending);
  const weights = useMemo(() => weightsQuery.data ?? [], [weightsQuery.data]);
  const schedules = useMemo(
    () => schedulesQuery.data ?? [],
    [schedulesQuery.data],
  );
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
    const bySubject = new Map<string, { name: string; marks: Mark[] }>();
    grades.forEach((entry) => {
      if (entry.grade === null || entry.grade === undefined) return;
      const subject = bySubject.get(entry.subjectId) ?? {
        name: entry.subjectName,
        marks: [],
      };
      subject.marks.push({
        component: entry.gradeComponent,
        grade: entry.grade,
      });
      bySubject.set(entry.subjectId, subject);
    });
    return [...bySubject].map(([subjectId, { name, marks }]) => {
      const saved = weights.find(
        (item) =>
          item.subjectId === subjectId &&
          (!classId || item.classId === classId),
      );
      return {
        subjectId,
        subjectName: name,
        assignments: marks.length,
        average: gradeOf(marks, toWeights(saved)).final ?? 0,
        teacherName: teacherBySubject.get(subjectId) ?? "-",
      };
    });
  }, [grades, teacherBySubject, weights, classId]);

  const overallAverage = subjectGrades.length
    ? subjectGrades.reduce((sum, subject) => sum + subject.average, 0) /
      subjectGrades.length
    : 0;
  const totalAssignments = subjectGrades.reduce(
    (sum, subject) => sum + subject.assignments,
    0,
  );

  const recentGrades = grades
    .filter((grade) => grade.grade !== null && grade.grade !== undefined)
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <PageHead
        title={title}
        facts={[
          hasNoChildren
            ? NO_CHILDREN
            : subjectGrades.length
              ? `Rata-rata ${decimal(overallAverage)} dari ${totalAssignments} tugas di ${subjectGrades.length} mata pelajaran`
              : "Belum ada nilai",
        ]}
        isLoading={isLoading}
      >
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

      {!isLoading && subjectGrades.length > 0 && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <List>
            {subjectGrades.map((subject) => (
              <Row
                key={subject.subjectId}
                before={<SubjectMark name={subject.subjectName} />}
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
            <h2 className="list-title">Baru dinilai</h2>
            <List>
              {recentGrades.map((grade) => (
                <Row
                  key={grade.id}
                  before={<SubjectMark name={grade.subjectName} />}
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
