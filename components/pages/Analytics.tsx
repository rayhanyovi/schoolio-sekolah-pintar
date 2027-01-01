"use client";

import { useEffect, useMemo, useState } from "react";
import { List, Row } from "@/components/dash/List";
import { Face } from "@/components/dash/Face";
import { ClassIcon } from "@/components/dash/icons";
import { StatusMark, SubjectMark } from "@/components/dash/marks";
import { PageHead } from "@/components/dash/PageHead";
import { useRoleContext } from "@/hooks/useRoleContext";
import {
  getAnalyticsAttendance,
  getAnalyticsDemographics,
  getAnalyticsGrades,
  getAnalyticsOverview,
} from "@/lib/handlers/analytics";
import {
  AnalyticsAttendance,
  AnalyticsDemographics,
  AnalyticsGrades,
  AnalyticsOverview,
} from "@/lib/schemas";
import { ATTENDANCE_STATUS } from "@/lib/constants";

const decimal = (value: number) =>
  value.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
const percent = (value: number) => `${decimal(value)}%`;

type AttendanceCounts = {
  PRESENT: number;
  ABSENT: number;
  SICK: number;
  PERMIT: number;
};

export default function Analytics() {
  const { role } = useRoleContext();
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [attendance, setAttendance] = useState<AnalyticsAttendance | null>(
    null,
  );
  const [grades, setGrades] = useState<AnalyticsGrades | null>(null);
  const [demographics, setDemographics] =
    useState<AnalyticsDemographics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      const [overviewResult, attendanceResult, gradesResult, demoResult] =
        await Promise.allSettled([
          getAnalyticsOverview(),
          getAnalyticsAttendance(),
          getAnalyticsGrades(),
          getAnalyticsDemographics(),
        ]);
      if (overviewResult.status === "fulfilled") {
        setOverview(overviewResult.value);
      }
      if (attendanceResult.status === "fulfilled") {
        setAttendance(attendanceResult.value);
      }
      if (gradesResult.status === "fulfilled") {
        setGrades(gradesResult.value);
      }
      if (demoResult.status === "fulfilled") {
        setDemographics(demoResult.value);
      }
      setIsLoading(false);
    };

    loadData();
  }, []);

  const attendanceCounts: AttendanceCounts = attendance?.counts ?? {
    PRESENT: 0,
    ABSENT: 0,
    SICK: 0,
    PERMIT: 0,
  };
  const attendanceTotal = Object.values(attendanceCounts).reduce(
    (sum, value) => sum + value,
    0,
  );
  const attendanceRate = attendanceTotal
    ? Math.round((attendanceCounts.PRESENT / attendanceTotal) * 1000) / 10
    : 0;

  const gradeData = useMemo(() => grades?.data ?? [], [grades]);
  const weightedAverage = useMemo(() => {
    if (gradeData.length === 0) return 0;
    const totalSubmissions = gradeData.reduce(
      (sum, row) => sum + row.submissions,
      0,
    );
    if (totalSubmissions === 0) {
      const total = gradeData.reduce((sum, row) => sum + row.average, 0);
      return total / gradeData.length;
    }
    const totalScore = gradeData.reduce(
      (sum, row) => sum + row.average * row.submissions,
      0,
    );
    return totalScore / totalSubmissions;
  }, [gradeData]);

  const genderCounts = demographics?.gender ?? {
    MALE: 0,
    FEMALE: 0,
    UNKNOWN: 0,
  };
  if (role !== "ADMIN") {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center space-y-2">
          <h2 className="text-xl font-semibold text-muted-foreground">
            Akses Terbatas
          </h2>
          <p className="text-sm text-muted-foreground">
            Hanya Administrator yang dapat mengakses halaman ini
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="Laporan"
        facts={[
          attendanceTotal
            ? `Kehadiran ${percent(attendanceRate)}`
            : "Belum ada absensi",
          gradeData.length
            ? `rata-rata nilai ${decimal(weightedAverage)}`
            : "belum ada nilai",
        ]}
        isLoading={isLoading}
      />

      {!isLoading && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section>
            <h2 className="list-title">Rata-rata nilai per mata pelajaran</h2>
            {gradeData.length > 0 ? (
              <List>
                {[...gradeData]
                  .sort((a, b) => b.average - a.average)
                  .map((subject) => (
                    <Row
                      key={subject.subjectId}
                      before={<SubjectMark name={subject.subjectName} />}
                      title={subject.subjectName}
                      detail={[
                        `${subject.submissions.toLocaleString("id-ID")} jawaban dinilai`,
                      ]}
                    >
                      <span className="bar" aria-hidden>
                        <i style={{ width: `${subject.average}%` }} />
                      </span>
                      <b className="score">{decimal(subject.average)}</b>
                    </Row>
                  ))}
              </List>
            ) : (
              <p className="text-muted-foreground">Belum ada nilai.</p>
            )}
          </section>

          <div className="space-y-6">
            <section>
              <h2 className="list-title">Kehadiran</h2>
              {!attendanceTotal && (
                <p className="text-muted-foreground">Belum ada absensi.</p>
              )}
              {attendanceTotal > 0 && (
                <List>
                  {(["PRESENT", "SICK", "PERMIT", "ABSENT"] as const).map(
                    (status) => (
                      <Row
                        key={status}
                        before={<StatusMark status={status} />}
                        title={
                          status === "ABSENT"
                            ? "Alpa"
                            : ATTENDANCE_STATUS[status]
                        }
                        detail={[
                          `${attendanceCounts[status].toLocaleString("id-ID")} catatan`,
                        ]}
                      >
                        <b className="score">
                          {percent(
                            (attendanceCounts[status] / attendanceTotal) * 100,
                          )}
                        </b>
                      </Row>
                    ),
                  )}
                </List>
              )}
            </section>
            <section>
              <h2 className="list-title">Warga sekolah</h2>
              <List>
                <Row
                  before={<Face who="student" />}
                  title="Siswa"
                  detail={
                    genderCounts.MALE + genderCounts.FEMALE > 0
                      ? [
                          `${genderCounts.MALE} laki-laki`,
                          `${genderCounts.FEMALE} perempuan`,
                          genderCounts.UNKNOWN > 0 &&
                            `${genderCounts.UNKNOWN} belum diisi`,
                        ]
                      : []
                  }
                >
                  <b className="score">{overview?.totalStudents ?? 0}</b>
                </Row>
                <Row before={<Face who="teacher" />} title="Guru">
                  <b className="score">{overview?.totalTeachers ?? 0}</b>
                </Row>
                <Row before={<Face who="parent" />} title="Orang tua">
                  <b className="score">{overview?.totalParents ?? 0}</b>
                </Row>
                <Row
                  before={
                    <span
                      className="mark person"
                      data-hue="sun"
                      aria-hidden="true"
                    >
                      <ClassIcon />
                    </span>
                  }
                  title="Kelas"
                >
                  <b className="score">{overview?.totalClasses ?? 0}</b>
                </Row>
              </List>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
