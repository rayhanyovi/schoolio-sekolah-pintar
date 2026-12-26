"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ROLES, ASSIGNMENT_TYPES, AssignmentType } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import {
  ChildPicker,
  NO_CHILDREN,
  useViewedStudent,
} from "@/components/dash/ChildPicker";
import { List, Row, RowMenu } from "@/components/dash/List";
import { ClassMark, SubjectMark } from "@/components/dash/marks";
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
import { Plus, Search, Library } from "lucide-react";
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
import { useFrozen } from "@/hooks/use-frozen";
import { canSubmitAssignmentAt } from "@/lib/assignment-policy";
import { classSubjects } from "@/lib/class-subjects";
import { getErrorMessage } from "@/lib/utils";
import type { AssignmentSummary } from "@/lib/schemas";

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

  const isParent = role === ROLES.PARENT;
  return (
    <StudentAssignmentsView
      title={isParent ? "Tugas anak" : "Tugas saya"}
      allowWork={!isParent}
    />
  );
}

const canStillSubmit = (assignment: AssignmentSummary) =>
  assignment.status === "ACTIVE" &&
  canSubmitAssignmentAt({
    dueDate: assignment.dueDate,
    allowLateSubmission: assignment.allowLateSubmission,
    lateUntil: assignment.lateUntil ?? null,
  }).allowed;

/** Yang ditampilkan di halaman guru, dimuat sekali jalan. */
const loadTeacherTasks = async () => {
  const [assignments, schedules, classes, subjects, questions, packages, grades] =
    await Promise.all([
      listAssignments(),
      listSchedules(),
      listClasses(),
      listSubjects(),
      listQuestions(),
      listQuestionPackages(),
      listGrades(),
    ]);
  const submitted: Record<string, number> = {};
  const graded: Record<string, number> = {};
  for (const { assignmentId, status } of grades) {
    if (status === "PENDING") continue;
    submitted[assignmentId] = (submitted[assignmentId] ?? 0) + 1;
    if (status === "GRADED") {
      graded[assignmentId] = (graded[assignmentId] ?? 0) + 1;
    }
  }
  return {
    assignments,
    schedules,
    subjects,
    questions,
    packages,
    submitted,
    graded,
    classes: new Map(classes.map((item) => [item.id, item])),
  };
};

function TeacherAssignmentsView() {
  const { role, userId } = useRoleContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const queryKey = ["assignments", userId];
  const { data, error, isPending } = useQuery({
    queryKey,
    queryFn: loadTeacherTasks,
    staleTime: 0,
  });
  const assignments = data?.assignments ?? [];
  const submissionCounts = data?.submitted ?? {};
  const gradedCounts = data?.graded ?? {};
  const [lessonKey, setLessonKey] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  /** The open form; its assignment is null for a new one. */
  const [form, setForm] = useState<{
    assignment: AssignmentSummary | null;
    questionIds: string[];
  } | null>(null);
  const shownForm = useFrozen(form !== null, form);
  /** Tugas yang sudah dibuat, tapi soalnya belum terpasang. */
  const created = useRef<string | null>(null);

  const lessons = classSubjects(data?.schedules ?? []);
  const lesson = lessons.find((item) => item.key === lessonKey);

  const isOpen = (assignment: AssignmentSummary) => !isPast(assignment.dueDate);
  const waitingFor = ({ id: key }: AssignmentSummary) =>
    (submissionCounts[key] ?? 0) - (gradedCounts[key] ?? 0);
  const query = searchQuery.trim().toLowerCase();
  const filteredAssignments = assignments
    .filter(
      (assignment) =>
        !lesson ||
        (assignment.classIds.includes(lesson.classId) &&
          assignment.subjectId === lesson.subjectId),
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
  const waiting = assignments.reduce((sum, item) => sum + waitingFor(item), 0);

  const openForm = async (assignment: AssignmentSummary | null) => {
    created.current = null;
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
    const editingId = form?.assignment?.id;
    const knownId = editingId ?? created.current;
    const { id: savedId } = knownId
      ? await updateAssignment(knownId, draft)
      : await createAssignment(draft);
    // Kalau soalnya gagal terpasang, percobaan berikutnya tidak membuat tugas kedua.
    if (!editingId) created.current = savedId;
    if (questionSet) {
      await setAssignmentQuestions(savedId, {
        questionPackageId: questionSet.packageId,
        questionIds: questionSet.ids,
      });
    }
    setForm(null);
    toast.success(editingId ? "Tugas diperbarui" : "Tugas dibagikan ke siswa");
    await queryClient.invalidateQueries({ queryKey });
  };

  const handleDelete = async (assignmentId: string) => {
    try {
      await deleteAssignment(assignmentId);
      toast.success("Tugas dihapus");
      await queryClient.invalidateQueries({ queryKey });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Tugas belum bisa dihapus",
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHead title="Tugas" facts={[`${assignments.filter(isOpen).length} tugas berjalan`, `${waiting} jawaban menunggu dinilai`]} isLoading={isPending}>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/dashboard/question-bank")}>
            <Library className="h-4 w-4 mr-2" />
            Bank Soal
          </Button>
          <Button onClick={() => openForm(null)} disabled={!data}>
            <Plus className="h-4 w-4 mr-2" />
            Buat tugas
          </Button>
        </div>
      </PageHead>

      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {shownForm?.assignment ? "Ubah tugas" : "Buat tugas"}
            </DialogTitle>
            <DialogDescription>
              {shownForm?.assignment
                ? "Perubahan langsung terlihat oleh siswa."
                : "Siswa di kelas yang dipilih langsung mendapat kabarnya."}
            </DialogDescription>
          </DialogHeader>
          {shownForm && data && (
            <AssignmentForm
              assignment={shownForm.assignment}
              hasAnswers={
                shownForm.assignment !== null &&
                (submissionCounts[shownForm.assignment.id] ?? 0) > 0
              }
              initialQuestionIds={shownForm.questionIds}
              schedules={data.schedules}
              subjects={data.subjects}
              questions={data.questions}
              packages={data.packages}
              isAdmin={role === ROLES.ADMIN}
              onSave={handleSave}
              onClose={() => setForm(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <div className="flex flex-col sm:flex-row gap-4">
            <Select value={lesson?.key ?? "all"} onValueChange={setLessonKey}>
              <SelectTrigger className="w-full sm:w-[300px]" aria-label="Kelas dan mata pelajaran">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kelas dan mata pelajaran</SelectItem>
                {lessons.map((item) => (
                  <SelectItem key={item.key} value={item.key}>
                    {item.label}
                  </SelectItem>
                ))}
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

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Tugas belum bisa dimuat.")}
        </p>
      )}

      {filteredAssignments.length > 0 && <List>
        {filteredAssignments.map((assignment) => {
          const classNames = assignment.classIds
            .map((classId) => data?.classes.get(classId)?.name)
            .filter(Boolean)
            .join(", ");
          const totalStudents = assignment.classIds.reduce(
            (sum, classId) => sum + (data?.classes.get(classId)?.studentCount ?? 0),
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
      </List>}
      {data && filteredAssignments.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">
          {assignments.length ? "Tidak ada tugas yang cocok." : "Belum ada tugas."}
        </p>
      )}
    </div>
  );
}

function StudentAssignmentsView({
  title,
  allowWork,
}: {
  title: string;
  allowWork: boolean;
}) {
  const router = useRouter();
  const { userId } = useRoleContext();
  const viewed = useViewedStudent();
  const { studentId, classId, hasNoChildren } = viewed;
  const [activeTab, setActiveTab] = useState("pending");
  const assignmentsQuery = useQuery({
    queryKey: ["assignments", userId],
    queryFn: () => listAssignments(),
    staleTime: 0,
  });
  // Satu kunci per siswa: jawaban anak yang satu tidak tampil di anak lainnya.
  const submissionsQuery = useQuery({
    queryKey: ["submissions", studentId],
    queryFn: () => listGrades({ studentId }),
    enabled: Boolean(studentId),
    staleTime: 0,
  });
  const error =
    viewed.error ?? assignmentsQuery.error ?? submissionsQuery.error;
  // Sebelum jawabannya diketahui, semua tugas akan terlihat belum dikerjakan.
  const isReady = assignmentsQuery.isSuccess && submissionsQuery.isSuccess;
  const isLoading = !isReady && !error && !hasNoChildren;
  const submissionMap = new Map(
    submissionsQuery.data?.map((entry) => [entry.assignmentId, entry]),
  );

  const assignmentsWithStatus = !isReady
    ? []
    : assignmentsQuery.data
        .filter(
          (assignment) =>
            classId === undefined ||
            (classId !== null && assignment.classIds.includes(classId)),
        )
        .map((assignment) => {
          const submission = submissionMap.get(assignment.id);
          const progress: Progress =
            submission?.status === "GRADED"
              ? "graded"
              : submission?.status === "SUBMITTED"
                ? "submitted"
                : "pending";
          return {
            ...assignment,
            progress,
            submittedAt: submission?.submittedAt,
            fileUrl: submission?.file ? submissionFileUrl(submission.id) : null,
            grade: submission?.grade ?? null,
            feedback: submission?.feedback ?? "",
          };
        });

  const filterAssignments = (status: string) =>
    assignmentsWithStatus
      .filter((assignment) => assignment.progress === status)
      .sort((a, b) => {
        // what was handed in last comes first
        if (status !== "pending") {
          return (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0);
        }
        // yang masih bisa dikerjakan dulu, batas terdekat di atas
        const gap = Number(canStillSubmit(b)) - Number(canStillSubmit(a));
        return gap || a.dueDate.getTime() - b.dueDate.getTime();
      });
  const open = filterAssignments("pending").filter((item) => canStillSubmit(item));

  return (
    <div className="space-y-6">
      <PageHead title={title} facts={hasNoChildren ? [NO_CHILDREN] : [`${open.length} perlu dikerjakan`, `${filterAssignments("submitted").length} menunggu dinilai`, `${filterAssignments("graded").length} sudah dinilai`]} isLoading={isLoading}>
        <ChildPicker {...viewed} />
      </PageHead>

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Tugas belum bisa dimuat.")}
        </p>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending">
            Belum dikumpulkan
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
                {filterAssignments(status).map((assignment, index) => (
                  <StudentAssignmentCard
                    key={assignment.id}
                    assignment={assignment}
                    onWork={() => {
                      if (!allowWork) return;
                      router.push(`/dashboard/assignments/${assignment.id}/work`);
                    }}
                    allowWork={allowWork}
                    isFirst={index === 0}
                  />
                ))}
              </List>
            ) : (
              isReady && (
                <p className="py-10 text-center text-muted-foreground">
                  {status === "pending"
                    ? "Tidak ada tugas yang belum dikumpulkan."
                    : status === "submitted"
                      ? "Tidak ada tugas yang menunggu dinilai."
                      : "Belum ada tugas yang dinilai."}
                </p>
              )
            )}
          </TabsContent>
        ))}
      </Tabs>

    </div>
  );
}

/** Sejauh mana siswa ini, berbeda dari `status` tugasnya sendiri. */
type Progress = "pending" | "submitted" | "graded";

interface StudentAssignmentCardProps {
  assignment: AssignmentSummary & {
    progress: Progress;
    submittedAt?: Date;
    fileUrl: string | null;
    grade?: number | null;
    feedback: string;
  };
  onWork: () => void;
  allowWork: boolean;
  /** Yang paling mendesak, jadi tombolnya paling menonjol. */
  isFirst: boolean;
}

function StudentAssignmentCard({
  assignment,
  onWork,
  allowWork,
  isFirst,
}: StudentAssignmentCardProps) {
  const { progress: status, dueDate, submittedAt } = assignment;
  const day = (date: Date) => format(date, "d MMMM", { locale: id });
  const canSubmit = canStillSubmit(assignment);
  const isLate = canSubmit && isPast(dueDate);
  // Yang boleh terlambat dihitung sampai batas terlambatnya.
  const limit = (isLate && assignment.lateUntil) || dueDate;
  const daysLeft = differenceInCalendarDays(limit, new Date());
  const left =
    !canSubmit
      ? "Sudah ditutup"
      : daysLeft === 0
        ? "Hari ini"
        : daysLeft === 1
          ? "Besok"
          : `${daysLeft} hari lagi`;

  return (
    <Row
      before={<SubjectMark name={assignment.subjectName} />}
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
          <b className={canSubmit && daysLeft <= 2 ? "soon" : undefined}>{left}</b>
          {isLate ? `Terlambat, terakhir ${day(limit)}` : day(dueDate)}
        </span>
      ) : (
        <span className="count">
          {submittedAt && `Dikumpulkan ${day(submittedAt)}`}
        </span>
      )}
      {status === "pending" && allowWork && canSubmit && (
        <Button variant={isFirst ? "default" : "outline"} onClick={onWork}>
          Kerjakan
        </Button>
      )}
      {status === "submitted" &&
        allowWork &&
        canSubmit &&
        assignment.maxAttempts !== 1 && (
          <Button variant="outline" onClick={onWork}>
            Kumpulkan ulang
          </Button>
        )}
      {assignment.fileUrl && (
        <Button asChild variant="outline">
          <a href={assignment.fileUrl} download aria-label={`Unduh berkas ${assignment.title}`}>
            Unduh
          </a>
        </Button>
      )}
      {status === "graded" && <b className="score">{assignment.grade ?? "-"}</b>}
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
      before={
        assignment.classIds.length === 1 ? (
          <ClassMark name={classNames} />
        ) : (
          <SubjectMark name={assignment.subjectName} />
        )
      }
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
