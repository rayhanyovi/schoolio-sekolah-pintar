'use client';

import { useEffect, useMemo, useState } from "react";
import { ROLES } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import { Card, CardContent } from "@/components/ui/card";
import { List, Row } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { User } from "lucide-react";
import { listSchedules } from "@/lib/handlers/schedules";
import { getGradesSummary, listGrades } from "@/lib/handlers/grades";
import { listParentChildren, listStudents } from "@/lib/handlers/users";
import {
  GradeSummary,
  GradeSummaryRow,
  ScheduleSummary,
  UserSummary,
} from "@/lib/schemas";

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

  if (role === ROLES.PARENT) {
    return <StudentGradesView title="Nilai Anak" allowStudentSelect />;
  }

  return <StudentGradesView title="Nilai Saya" allowStudentSelect={false} />;
}

function TeacherGradesView() {
  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("");
  const [gradeSummary, setGradeSummary] = useState<GradeSummaryRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadSchedules = async () => {
      setIsLoading(true);
      try {
        const data = await listSchedules();
        setSchedules(data);
        if (!selectedScheduleId && data.length > 0) {
          setSelectedScheduleId(data[0].id);
        }
      } finally {
        setIsLoading(false);
      }
    };
    loadSchedules();
  }, [selectedScheduleId]);

  useEffect(() => {
    const loadGrades = async () => {
      const selected = schedules.find((schedule) => schedule.id === selectedScheduleId);
      if (!selected) {
        setGradeSummary([]);
        return;
      }
      setIsLoading(true);
      try {
        const summary = await getGradesSummary({
          classId: selected.classId,
          subjectId: selected.subjectId,
        });
        setGradeSummary(summary);
      } finally {
        setIsLoading(false);
      }
    };
    loadGrades();
  }, [selectedScheduleId, schedules]);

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
      <PageHead title="Penilaian" facts={[`${gradeSummary.length} siswa`, `rata-rata ${decimal(classAverage)}`, `tertinggi ${decimal(highestAvg)}`, `terendah ${decimal(lowestAvg)}`]} isLoading={isLoading}>
        <Select value={selectedScheduleId} onValueChange={setSelectedScheduleId}>
            <SelectTrigger className="w-full sm:w-[300px]" aria-label="Pilih jadwal penilaian">
              <SelectValue placeholder={isLoading ? "Memuat jadwal…" : "Pilih jadwal…"} />
            </SelectTrigger>
            <SelectContent>
              {schedules.map((schedule) => (
                <SelectItem key={schedule.id} value={schedule.id}>
                  {schedule.className} - {schedule.subjectName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
      </PageHead>

      <Card>
        <CardContent className="p-2">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">No</TableHead>
                  <TableHead>Nama Siswa</TableHead>
                  <TableHead className="text-center">Jumlah Tugas</TableHead>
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
                      Belum ada data nilai
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

type StudentGradesViewProps = {
  title: string;
  allowStudentSelect: boolean;
};

function StudentGradesView({ title, allowStudentSelect }: StudentGradesViewProps) {
  const [students, setStudents] = useState<UserSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [grades, setGrades] = useState<GradeSummary[]>([]);
  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const showNoStudents = allowStudentSelect && !isLoading && students.length === 0;

  useEffect(() => {
    const loadBase = async () => {
      setIsLoading(true);
      try {
        const studentPromise = allowStudentSelect ? listParentChildren() : listStudents();
        const [studentsData, schedulesData] = await Promise.all([
          studentPromise,
          listSchedules(),
        ]);
        setStudents(studentsData);
        setSchedules(schedulesData);
      } finally {
        setIsLoading(false);
      }
    };
    loadBase();
  }, [allowStudentSelect]);

  useEffect(() => {
    if (!students.length) {
      setSelectedStudentId("");
      return;
    }
    if (!selectedStudentId || !students.some((student) => student.id === selectedStudentId)) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  useEffect(() => {
    const loadGrades = async () => {
      if (!selectedStudentId) {
        setGrades([]);
        return;
      }
      setIsLoading(true);
      try {
        const data = await listGrades({ studentId: selectedStudentId });
        setGrades(data);
      } finally {
        setIsLoading(false);
      }
    };
    loadGrades();
  }, [selectedStudentId]);

  const selectedStudent = students.find((student) => student.id === selectedStudentId);
  const classId = selectedStudent?.studentProfile?.classId ?? null;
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
      <PageHead title={title} facts={[`Rata-rata ${decimal(overallAverage)} dari ${totalAssignments} tugas di ${subjectGrades.length} mata pelajaran`]}>
        {allowStudentSelect && (
          <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
            <SelectTrigger className="w-full sm:w-[200px]" aria-label="Pilih siswa">
              <SelectValue placeholder="Pilih siswa..." />
            </SelectTrigger>
            <SelectContent>
              {students.map((student) => (
                <SelectItem key={student.id} value={student.id}>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    {student.name}
                  </div>
                </SelectItem>
              ))}
              {students.length === 0 && (
                <SelectItem value="none" disabled>
                  Belum ada siswa
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        )}
      </PageHead>

      {showNoStudents && (
        <Card className="border-dashed p-8">
          <div className="text-center text-muted-foreground">
            <User className="h-10 w-10 mx-auto mb-3 opacity-50" />
            <p>Belum ada siswa terdaftar</p>
            <p className="text-sm">Tambahkan siswa terlebih dahulu untuk melihat nilai.</p>
          </div>
        </Card>
      )}

      {!isLoading && !showNoStudents && subjectGrades.length === 0 && (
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
