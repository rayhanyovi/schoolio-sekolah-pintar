'use client';

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ROLES, ASSIGNMENT_TYPES, AssignmentType } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import { Card } from "@/components/ui/card";
import { List, Row, RowMenu } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AssignmentForm,
  type AssignmentDraft,
} from "@/components/assignments/AssignmentForm";
import { FileText, Plus, Search, User, Library } from "lucide-react";
import { format, isPast, differenceInCalendarDays } from "date-fns";
import { id } from "date-fns/locale";
import { toast } from "sonner";
import {
  createAssignment,
  deleteAssignment,
  listAssignmentQuestions,
  listAssignments,
  setAssignmentQuestions,
  updateAssignment,
  submissionFileUrl,
} from "@/lib/handlers/assignments";
import { listSchedules } from "@/lib/handlers/schedules";
import { listClasses } from "@/lib/handlers/classes";
import { listGrades } from "@/lib/handlers/grades";
import { listQuestions, listQuestionPackages } from "@/lib/handlers/questions";
import { listSubjects } from "@/lib/handlers/subjects";
import { listParentChildren, listStudents } from "@/lib/handlers/users";
import {
  AssignmentSummary,
  ClassSummary,
  GradeSummary,
  QuestionPackageSummary,
  QuestionSummary,
  ScheduleSummary,
  SubjectSummary,
  UserSummary,
} from "@/lib/schemas";

const getDeliveryType = (assignment: AssignmentSummary): AssignmentType => {
  const candidate = assignment.deliveryType ?? assignment.type ?? "FILE";
  if (candidate === "MCQ" || candidate === "FILE" || candidate === "ESSAY") {
    return candidate;
  }
  return "FILE";
};

export default function Assignments() {
  const { role } = useRoleContext();

  if (role === ROLES.TEACHER || role === ROLES.ADMIN) {
    return <TeacherAssignmentsView />;
  }

  if (role === ROLES.PARENT) {
    return (
      <StudentAssignmentsView
        title="Tugas Anak"
        allowStudentSelect
        allowWork={false}
      />
    );
  }

  return (
    <StudentAssignmentsView
      title="Tugas Saya"
      allowStudentSelect={false}
      allowWork
    />
  );
}

function TeacherAssignmentsView() {
  const { role } = useRoleContext();
  const router = useRouter();
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([]);
  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [questions, setQuestions] = useState<QuestionSummary[]>([]);
  const [packages, setPackages] = useState<QuestionPackageSummary[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  /** The open form; its assignment is null for a new one. */
  const [form, setForm] = useState<{
    assignment: AssignmentSummary | null;
    questionIds: string[];
  } | null>(null);
  const [submissionCounts, setSubmissionCounts] = useState<Record<string, number>>({});
  const [gradedCounts, setGradedCounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);

  const loadBaseData = async () => {
    setIsLoading(true);
    try {
      const [
        assignmentData,
        scheduleData,
        classData,
        subjectData,
        questionData,
        packageData,
        gradeData,
      ] = await Promise.all([
        listAssignments(),
        listSchedules(),
        listClasses(),
        listSubjects(),
        listQuestions(),
        listQuestionPackages(),
        listGrades(),
      ]);
      setAssignments(assignmentData);
      setSchedules(scheduleData);
      setClasses(classData);
      setSubjects(subjectData);
      setQuestions(questionData);
      setPackages(packageData);

      const submissionMap: Record<string, number> = {};
      const gradedMap: Record<string, number> = {};
      const own = new Set(assignmentData.map((item) => item.id));
      gradeData.forEach((grade) => {
        if (!own.has(grade.assignmentId) || grade.status === "PENDING") return;
        submissionMap[grade.assignmentId] =
          (submissionMap[grade.assignmentId] ?? 0) + 1;
        if (grade.status === "GRADED") {
          gradedMap[grade.assignmentId] =
            (gradedMap[grade.assignmentId] ?? 0) + 1;
        }
      });
      setSubmissionCounts(submissionMap);
      setGradedCounts(gradedMap);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBaseData();
  }, []);

  const classMap = useMemo(
    () => new Map(classes.map((item) => [item.id, item])),
    [classes]
  );

  // one entry per class and subject, however many lessons a week they have
  const lessons = [
    ...new Map(
      schedules.map((item) => [`${item.classId} ${item.subjectId}`, item]),
    ).values(),
  ].sort((a, b) =>
    `${a.className} ${a.subjectName}`.localeCompare(
      `${b.className} ${b.subjectName}`,
    ),
  );
  const selectedSchedule = lessons.find((s) => s.id === selectedScheduleId);

  const isOpen = (assignment: AssignmentSummary) => !isPast(assignment.dueDate);
  const waitingFor = ({ id: key }: AssignmentSummary) =>
    (submissionCounts[key] ?? 0) - (gradedCounts[key] ?? 0);
  const query = searchQuery.trim().toLowerCase();
  const filteredAssignments = assignments
    .filter(
      (assignment) =>
        !selectedSchedule ||
        (assignment.classIds.includes(selectedSchedule.classId) &&
          assignment.subjectId === selectedSchedule.subjectId),
    )
    .filter((assignment) => assignment.title.toLowerCase().includes(query))
    // running ones first, the nearest deadline on top; then the closed ones,
    // starting with those that still wait for marks, the latest on top
    .sort((a, b) => {
      if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1;
      if (!isOpen(a) && waitingFor(a) > 0 !== waitingFor(b) > 0) {
        return waitingFor(a) > 0 ? -1 : 1;
      }
      const gap = a.dueDate.getTime() - b.dueDate.getTime();
      return isOpen(a) ? gap : -gap;
    });
  const emptyAssignmentsMessage =
    query
      ? "Tidak ada tugas yang cocok"
      : selectedScheduleId === "all"
      ? "Belum ada tugas untuk ditampilkan"
      : "Tidak ada tugas untuk jadwal ini";

  const totalSubmissions = Object.values(submissionCounts).reduce(
    (sum, value) => sum + value,
    0
  );
  const totalGraded = Object.values(gradedCounts).reduce(
    (sum, value) => sum + value,
    0
  );

  const openForm = async (assignment: AssignmentSummary | null) => {
    try {
      const attached = assignment
        ? await listAssignmentQuestions(assignment.id)
        : [];
      setForm({ assignment, questionIds: attached.map((item) => item.id) });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Tugas belum bisa dibuka",
      );
    }
  };

  const handleSave = async (
    draft: AssignmentDraft,
    questionSet: { ids: string[]; packageId: string | null } | null,
  ) => {
    const editing = form?.assignment;
    const saved = editing
      ? await updateAssignment(editing.id, draft)
      : await createAssignment(draft);
    if (questionSet && (editing || questionSet.ids.length)) {
      await setAssignmentQuestions(saved.id, {
        questionPackageId: questionSet.packageId,
        questionIds: questionSet.ids,
      });
    }
    setForm(null);
    toast.success(editing ? "Tugas diperbarui" : "Tugas dibagikan ke siswa");
    await loadBaseData();
  };

  const handleDelete = async (assignmentId: string) => {
    try {
      await deleteAssignment(assignmentId);
      await loadBaseData();
      toast.success("Tugas dihapus");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Tugas belum bisa dihapus",
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHead title="Tugas" facts={[`${assignments.filter(isOpen).length} tugas berjalan`, `${Math.max(totalSubmissions - totalGraded, 0)} jawaban menunggu dinilai`]} isLoading={isLoading}>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/dashboard/question-bank")}>
            <Library className="h-4 w-4 mr-2" />
            Bank Soal
          </Button>
          <Button onClick={() => openForm(null)}>
            <Plus className="h-4 w-4 mr-2" />
            Buat tugas
          </Button>
        </div>
      </PageHead>

      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {form?.assignment ? "Ubah tugas" : "Buat tugas"}
            </DialogTitle>
            <DialogDescription>
              {form?.assignment
                ? "Perubahan langsung terlihat oleh siswa."
                : "Siswa di kelas yang dipilih langsung mendapat kabarnya."}
            </DialogDescription>
          </DialogHeader>
          {form && (
            <AssignmentForm
              assignment={form.assignment}
              hasAnswers={
                form.assignment !== null &&
                (submissionCounts[form.assignment.id] ?? 0) > 0
              }
              initialQuestionIds={form.questionIds}
              schedules={schedules}
              subjects={subjects}
              questions={questions}
              packages={packages}
              isAdmin={role === ROLES.ADMIN}
              onSave={handleSave}
              onClose={() => setForm(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <div className="flex flex-col sm:flex-row gap-4">
            <Select value={selectedScheduleId} onValueChange={setSelectedScheduleId}>
              <SelectTrigger className="w-full sm:w-[300px]" aria-label="Kelas dan mata pelajaran">
                <SelectValue placeholder="Filter berdasarkan jadwal…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kelas dan mata pelajaran</SelectItem>
                {lessons.map((schedule) => (
                  <SelectItem key={schedule.id} value={schedule.id}>
                    {schedule.className}, {schedule.subjectName}
                  </SelectItem>
                ))}
                {schedules.length === 0 && (
                  <SelectItem value="none" disabled>
                    Belum ada jadwal
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Cari tugas"
                placeholder="Cari tugas…"
                className="pl-10"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>
          </div>

      <List>
        {filteredAssignments.map((assignment) => {
          const classNames = assignment.classIds
            .map((classId) => classMap.get(classId)?.name)
            .filter(Boolean)
            .join(", ");
          const totalStudents = assignment.classIds.reduce(
            (sum, classId) => sum + (classMap.get(classId)?.studentCount ?? 0),
            0
          );
          const submissions = submissionCounts[assignment.id] ?? 0;
          return (
            <TeacherAssignmentCard
              key={assignment.id}
              assignment={assignment}
              classNames={classNames || "Semua kelas"}
              submissions={submissions}
              totalStudents={totalStudents}
              waiting={waitingFor(assignment)}
              onView={() => router.push(`/dashboard/assignments/${assignment.id}`)}
              onEdit={() => openForm(assignment)}
              onDelete={() => handleDelete(assignment.id)}
            />
          );
        })}
        {!isLoading && filteredAssignments.length === 0 && (
          <Card className="border-dashed p-8">
            <div className="text-center text-muted-foreground">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p>{emptyAssignmentsMessage}</p>
            </div>
          </Card>
        )}
      </List>

      {isLoading && (
        <p className="rounded-full border bg-background/70 px-4 py-2 text-sm text-muted-foreground inline-flex">
          Memuat data tugas…
        </p>
      )}
    </div>
  );
}

type StudentAssignmentsViewProps = {
  title: string;
  allowStudentSelect: boolean;
  allowWork: boolean;
};

function StudentAssignmentsView({
  title,
  allowStudentSelect,
  allowWork,
}: StudentAssignmentsViewProps) {
  const router = useRouter();
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([]);
  const [students, setStudents] = useState<UserSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [submissions, setSubmissions] = useState<GradeSummary[]>([]);
  const [activeTab, setActiveTab] = useState("pending");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadBase = async () => {
      setIsLoading(true);
      try {
        const studentPromise = allowStudentSelect ? listParentChildren() : listStudents();
        const [assignmentData, studentData] = await Promise.all([
          listAssignments(),
          studentPromise,
        ]);
        setAssignments(assignmentData);
        setStudents(studentData);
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
    const loadSubmissions = async () => {
      if (!selectedStudentId) {
        setSubmissions([]);
        return;
      }
      setIsLoading(true);
      try {
        const data = await listGrades({ studentId: selectedStudentId });
        setSubmissions(data);
      } finally {
        setIsLoading(false);
      }
    };

    loadSubmissions();
  }, [selectedStudentId]);

  const selectedStudent = students.find((student) => student.id === selectedStudentId);
  const studentClassId = selectedStudent?.studentProfile?.classId ?? null;
  const showNoStudents = allowStudentSelect && !isLoading && students.length === 0;

  const submissionMap = useMemo(
    () => new Map(submissions.map((entry) => [entry.assignmentId, entry])),
    [submissions]
  );

  const assignmentsWithStatus = selectedStudentId
    ? assignments
        .filter((assignment) =>
          studentClassId ? assignment.classIds.includes(studentClassId) : true
        )
        .map((assignment) => {
          const submission = submissionMap.get(assignment.id);
          let status: "pending" | "submitted" | "graded" = "pending";
          if (submission) {
            if (submission.status === "GRADED") status = "graded";
            else if (submission.status === "SUBMITTED") status = "submitted";
          }
          return {
            ...assignment,
            status,
            submittedAt: submission?.submittedAt,
            fileUrl: submission?.file ? submissionFileUrl(submission.id) : null,
            grade: submission?.grade ?? null,
            feedback: submission?.feedback ?? "",
          };
        })
    : [];

  const filterAssignments = (status: string) =>
    assignmentsWithStatus
      .filter((assignment) => assignment.status === status)
      // what was handed in last comes first
      .sort(
        (a, b) =>
          (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0),
      );

  return (
    <div className="space-y-6">
      <PageHead title={title} facts={[`${filterAssignments("pending").length} perlu dikerjakan`, `${filterAssignments("submitted").length} menunggu dinilai`, `${filterAssignments("graded").length} sudah dinilai`]} isLoading={isLoading}>
        {allowStudentSelect && (
          <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
            <SelectTrigger className="w-full sm:w-[200px]">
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
            <p className="text-sm">Tambahkan siswa terlebih dahulu untuk melihat tugas.</p>
          </div>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending">
            Perlu dikerjakan
          </TabsTrigger>
          <TabsTrigger value="submitted">
            Menunggu dinilai
          </TabsTrigger>
          <TabsTrigger value="graded">
            Sudah dinilai
          </TabsTrigger>
        </TabsList>

        {["pending", "submitted", "graded"].map((status) => (
          <TabsContent key={status} value={status}>
            {filterAssignments(status).length > 0 ? (
              <List>
                {filterAssignments(status).map((assignment) => (
                  <StudentAssignmentCard
                    key={assignment.id}
                    assignment={assignment}
                    onWork={() => {
                      if (!allowWork) return;
                      router.push(`/dashboard/assignments/${assignment.id}/work`);
                    }}
                    allowWork={allowWork}
                  />
                ))}
              </List>
            ) : (
              !isLoading && (
                <p className="py-10 text-center text-muted-foreground">
                  {status === "pending"
                    ? "Tidak ada tugas yang perlu dikerjakan."
                    : status === "submitted"
                      ? "Tidak ada tugas yang menunggu dinilai."
                      : "Belum ada tugas yang dinilai."}
                </p>
              )
            )}
          </TabsContent>
        ))}
      </Tabs>

      {isLoading && (
        <p className="inline-flex rounded-full border bg-background/70 px-4 py-2 text-sm text-muted-foreground">
          Memuat tugas...
        </p>
      )}
    </div>
  );
}

interface StudentAssignmentCardProps {
  assignment: AssignmentSummary & {
    status: "pending" | "submitted" | "graded";
    submittedAt?: Date;
    fileUrl: string | null;
    grade?: number | null;
    feedback: string;
  };
  onWork: () => void;
  allowWork: boolean;
}

function StudentAssignmentCard({
  assignment,
  onWork,
  allowWork,
}: StudentAssignmentCardProps) {
  const { status, dueDate, submittedAt } = assignment;
  const day = (date: Date) => format(date, "d MMMM", { locale: id });
  const daysLeft = differenceInCalendarDays(dueDate, new Date());
  const left =
    daysLeft < 0
      ? "Sudah lewat"
      : daysLeft === 0
        ? "Hari ini"
        : daysLeft === 1
          ? "Besok"
          : `${daysLeft} hari lagi`;

  return (
    <Row
      title={assignment.title}
      detail={[
        assignment.subjectName,
        ASSIGNMENT_TYPES[getDeliveryType(assignment)],
      ]}
      text={
        status === "graded" && assignment.feedback
          ? `Catatan guru: ${assignment.feedback}`
          : assignment.description
      }
      className={status === "graded" && assignment.feedback ? "noted" : undefined}
    >
      {status === "pending" ? (
        <span className="count">
          <b className={daysLeft <= 2 ? "soon" : undefined}>{left}</b>
          {day(dueDate)}
        </span>
      ) : (
        <span className="count">
          {submittedAt && `Dikumpulkan ${day(submittedAt)}`}
        </span>
      )}
      {status === "pending" && allowWork && (
        <Button onClick={onWork}>Kerjakan</Button>
      )}
      {assignment.fileUrl && (
        <Button asChild variant="outline">
          <a href={assignment.fileUrl} download aria-label={`Unduh berkas ${assignment.title}`}>
            Unduh
          </a>
        </Button>
      )}
      {status === "graded" && <b className="score">{assignment.grade}</b>}
    </Row>
  );
}

interface TeacherAssignmentCardProps {
  assignment: AssignmentSummary;
  classNames: string;
  submissions: number;
  waiting: number;
  totalStudents: number;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function TeacherAssignmentCard({
  assignment,
  classNames,
  submissions,
  waiting,
  totalStudents,
  onView,
  onEdit,
  onDelete,
}: TeacherAssignmentCardProps) {
  return (
    <Row
      title={assignment.title}
      onOpen={onView}
      detail={[
        assignment.subjectName,
        classNames,
        ASSIGNMENT_TYPES[getDeliveryType(assignment)],
      ]}
    >
      <span className="count">
        <b>
          {submissions} dari {totalStudents} mengumpulkan
        </b>
        {isPast(assignment.dueDate) ? "Ditutup" : "Sampai"}{" "}
        {format(assignment.dueDate, "d MMMM", { locale: id })}
        {waiting > 0 && <b className="soon">{waiting} belum dinilai</b>}
      </span>
      <RowMenu
        about={assignment.title}
        actions={[
          { label: waiting > 0 ? "Nilai jawaban" : "Lihat jawaban", onSelect: onView },
          { label: "Ubah", onSelect: onEdit },
          {
            label: "Hapus",
            onSelect: onDelete,
            danger: true,
            warning: "Semua jawaban dan nilai siswanya ikut terhapus.",
          },
        ]}
      />
    </Row>
  );
}
