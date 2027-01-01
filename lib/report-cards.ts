import { prisma } from "@/lib/prisma";
import { gradeOf, toWeights } from "@/lib/grading";
import { listRosterIds } from "@/lib/class-roster";

export const semesterLabel = (year: { year: string; semester: string }) =>
  `Semester ${year.semester === "ODD" ? "Ganjil" : "Genap"} ${year.year}`;

/** Kelas beserta hal yang dicetak di rapornya. Null kalau bukan milik sekolah ini. */
export const findReportClass = (classId: string, schoolId: string) =>
  prisma.class.findFirst({
    where: { id: classId, schoolId },
    select: {
      id: true,
      name: true,
      schoolId: true,
      academicYearId: true,
      homeroomTeacherId: true,
      homeroomTeacher: { select: { name: true } },
      academicYear: {
        select: {
          id: true,
          year: true,
          semester: true,
          startDate: true,
          endDate: true,
        },
      },
    },
  });

type ReportClass = NonNullable<Awaited<ReturnType<typeof findReportClass>>>;

/** Rapor satu kelas menurut nilai saat ini. */
export const buildReportCards = async (classRow: ReportClass) => {
  const year = classRow.academicYear;
  const rosterIds = await listRosterIds(classRow);
  const [students, submissions, weightRows, absences] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: rosterIds } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.assignmentSubmission.findMany({
      where: {
        studentId: { in: rosterIds },
        assignment: { classes: { some: { classId: classRow.id } } },
      },
      select: {
        studentId: true,
        status: true,
        grade: true,
        assignment: {
          select: {
            subjectId: true,
            gradeComponent: true,
            subject: { select: { name: true } },
          },
        },
      },
    }),
    prisma.gradeWeight.findMany({
      where: {
        classId: classRow.id,
        ...(year ? { semester: year.semester } : {}),
      },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        studentId: { in: rosterIds },
        status: { not: "PRESENT" },
        session: { classId: classRow.id },
      },
      select: {
        studentId: true,
        status: true,
        session: { select: { date: true } },
      },
    }),
  ]);

  const weightsOf = new Map(
    weightRows.map((row) => [row.subjectId, toWeights(row)]),
  );
  const subjects = [
    ...new Map(
      submissions.map(({ assignment }) => [
        assignment.subjectId,
        assignment.subject.name,
      ]),
    ),
  ].sort((a, b) => a[1].localeCompare(b[1], "id"));

  const cards = students.map((student) => {
    const own = submissions.filter(
      (item) => item.studentId === student.id && item.grade !== null,
    );
    const reports = subjects.flatMap(([subjectId, subjectName]) => {
      const marks = own
        .filter((item) => item.assignment.subjectId === subjectId)
        .map((item) => ({
          component: item.assignment.gradeComponent,
          grade: item.grade!,
        }));
      const weights = weightsOf.get(subjectId) ?? toWeights(null);
      const { averages, final } = gradeOf(marks, weights);
      return final === null
        ? []
        : [
            {
              subjectId,
              subjectName,
              assignments: marks.length,
              finalGrade: final,
              componentAverages: averages,
              weights,
            },
          ];
    });
    // Rapor menghitung hari, bukan jam pelajaran.
    const daysOff = (status: string) =>
      new Set(
        absences
          .filter(
            (item) => item.studentId === student.id && item.status === status,
          )
          .map((item) => item.session.date.toISOString().slice(0, 10)),
      ).size;
    return {
      studentId: student.id,
      studentName: student.name,
      overallAverage: reports.length
        ? reports.reduce((sum, item) => sum + item.finalGrade, 0) /
          reports.length
        : 0,
      subjects: reports,
      attendance: {
        sick: daysOff("SICK"),
        permit: daysOff("PERMIT"),
        absent: daysOff("ABSENT"),
      },
    };
  });

  return {
    cards,
    ungraded: submissions.filter(
      (item) => item.grade === null && item.status !== "PENDING",
    ).length,
  };
};
