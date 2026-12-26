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
import { Textarea } from "@/components/ui/textarea";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { SelectQuestionSourceDialog } from "@/components/questions/SelectQuestionSourceDialog";
import { SelectPackageDialog } from "@/components/questions/SelectPackageDialog";
import { SelectQuestionsDialog } from "@/components/questions/SelectQuestionsDialog";
import { FileText, Plus, Search, User, Library } from "lucide-react";
import { format, isPast, differenceInCalendarDays } from "date-fns";
import { id } from "date-fns/locale";
import { toast } from "sonner";
import {
  createAssignment,
  deleteAssignment,
  listAssignments,
  setAssignmentQuestions,
  updateAssignment,
  listAssignmentSubmissions,
  submissionFileUrl,
} from "@/lib/handlers/assignments";
import { listSchedules } from "@/lib/handlers/schedules";
import { listClasses } from "@/lib/handlers/classes";
import { listGrades } from "@/lib/handlers/grades";
import { listQuestions, listQuestionPackages } from "@/lib/handlers/questions";
import { listSubjects } from "@/lib/handlers/subjects";
import { listParentChildren, listStudents, listTeachers } from "@/lib/handlers/users";
import {
  AssignmentSubmissionSummary,
  AssignmentSummary,
  ClassSummary,
  GradeSummary,
  QuestionPackageSummary,
  QuestionSummary,
  ScheduleSummary,
  SubjectSummary,
  UserSummary,
} from "@/lib/schemas";

const ASSIGNMENT_KIND_LABELS: Record<string, string> = {
  HOMEWORK: "PR",
  PROJECT: "Proyek",
  QUIZ: "Kuis",
  EXAM: "Ujian",
};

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
  const router = useRouter();
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([]);
  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [questions, setQuestions] = useState<QuestionSummary[]>([]);
  const [packages, setPackages] = useState<QuestionPackageSummary[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [detailAssignment, setDetailAssignment] = useState<AssignmentSummary | null>(null);
  const [sourceDialogOpen, setSourceDialogOpen] = useState(false);
  const [packageDialogOpen, setPackageDialogOpen] = useState(false);
  const [questionsDialogOpen, setQuestionsDialogOpen] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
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
        if (!own.has(grade.assignmentId)) return;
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

  const selectedSchedule = schedules.find((s) => s.id === selectedScheduleId);

  const isOpen = (assignment: AssignmentSummary) => !isPast(assignment.dueDate);
  const query = searchQuery.trim().toLowerCase();
  const filteredAssignments = assignments
    .filter(
      (assignment) =>
        !selectedSchedule ||
        (assignment.classIds.includes(selectedSchedule.classId) &&
          assignment.subjectId === selectedSchedule.subjectId),
    )
    .filter((assignment) => assignment.title.toLowerCase().includes(query))
    // running ones first, the nearest deadline on top; then the latest closed
    .sort((a, b) => {
      if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1;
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

  const handleSourceSelect = (source: "package" | "bank" | "new") => {
    if (source === "package") {
      setPackageDialogOpen(true);
    } else if (source === "bank") {
      setQuestionsDialogOpen(true);
    } else {
      router.push("/dashboard/question-bank");
    }
  };

  const handleSaveAssignment = async (payload: {
    id?: string;
    title: string;
    description: string;
    classIds: string[];
    subjectId: string;
    teacherId: string;
    dueDate: string;
    deliveryType: AssignmentType;
    kind: string;
  }) => {
    const assignmentPayload = {
      title: payload.title,
      description: payload.description,
      subjectId: payload.subjectId,
      teacherId: payload.teacherId,
      dueDate: payload.dueDate,
      deliveryType: payload.deliveryType,
      kind: payload.kind,
      classIds: payload.classIds,
    };

    if (payload.id) {
      await updateAssignment(payload.id, assignmentPayload);
    } else {
      const created = await createAssignment(assignmentPayload);
      if (selectedPackageId || selectedQuestionIds.length > 0) {
        await setAssignmentQuestions(created.id, {
          questionPackageId: selectedPackageId,
          questionIds: selectedQuestionIds.length ? selectedQuestionIds : undefined,
        });
      }
    }

    setSelectedPackageId(null);
    setSelectedQuestionIds([]);
    setIsDialogOpen(false);
    await loadBaseData();
  };

  const handleDelete = async (assignmentId: string) => {
    await deleteAssignment(assignmentId);
    await loadBaseData();
  };

  return (
    <div className="space-y-6">
      <PageHead title="Tugas" facts={[`${assignments.filter(isOpen).length} tugas berjalan`, `${Math.max(totalSubmissions - totalGraded, 0)} jawaban menunggu dinilai`]} isLoading={isLoading}>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/dashboard/question-bank")}>
            <Library className="h-4 w-4 mr-2" />
            Bank Soal
          </Button>
          <Button onClick={() => setSourceDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Buat Tugas
          </Button>
        </div>
      </PageHead>

      <SelectQuestionSourceDialog
        open={sourceDialogOpen}
        onOpenChange={setSourceDialogOpen}
        onSelectSource={handleSourceSelect}
      />

      <SelectPackageDialog
        open={packageDialogOpen}
        onOpenChange={setPackageDialogOpen}
        packages={packages}
        questions={questions}
        subjects={subjects}
        onSelect={(pkg) => {
          setSelectedPackageId(pkg.id);
          setSelectedQuestionIds([]);
          toast.success(`Paket \"${pkg.name}\" dipilih. Lanjutkan untuk set jadwal.`);
          setIsDialogOpen(true);
        }}
      />

      <SelectQuestionsDialog
        open={questionsDialogOpen}
        onOpenChange={setQuestionsDialogOpen}
        questions={questions}
        subjects={subjects}
        onSelect={(selected) => {
          setSelectedQuestionIds(selected.map((question) => question.id));
          setSelectedPackageId(null);
          toast.success(`${selected.length} soal dipilih. Lanjutkan untuk set jadwal.`);
          setIsDialogOpen(true);
        }}
      />

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Buat Tugas Baru</DialogTitle>
            <DialogDescription>Tentukan jenis tugas dan isi detail tugas</DialogDescription>
          </DialogHeader>
          <AssignmentForm
            schedules={schedules}
            onClose={() => {
              setIsDialogOpen(false);
              setSelectedPackageId(null);
              setSelectedQuestionIds([]);
            }}
            onSave={handleSaveAssignment}
          />
        </DialogContent>
      </Dialog>

      <div className="flex flex-col sm:flex-row gap-4">
            <Select value={selectedScheduleId} onValueChange={setSelectedScheduleId}>
              <SelectTrigger className="w-full sm:w-[300px]" aria-label="Filter berdasarkan jadwal">
                <SelectValue placeholder="Filter berdasarkan jadwal…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Jadwal</SelectItem>
                {schedules.map((schedule) => (
                  <SelectItem key={schedule.id} value={schedule.id}>
                    {schedule.className} - {schedule.subjectName}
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
              onView={() => setDetailAssignment(assignment)}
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

      <Sheet open={!!detailAssignment} onOpenChange={() => setDetailAssignment(null)}>
        <SheetContent className="sm:max-w-xl overflow-y-auto">
          {detailAssignment && (
            <TeacherAssignmentDetail assignment={detailAssignment} classMap={classMap} />
          )}
        </SheetContent>
      </Sheet>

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
          };
        })
    : [];

  const filterAssignments = (status: string) =>
    assignmentsWithStatus.filter((assignment) => assignment.status === status);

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
      text={assignment.description}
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
  totalStudents: number;
  onView: () => void;
  onDelete: () => void;
}

function TeacherAssignmentCard({
  assignment,
  classNames,
  submissions,
  totalStudents,
  onView,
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
      </span>
      <RowMenu
        about={assignment.title}
        actions={[
          { label: "Lihat", onSelect: onView },
          { label: "Hapus", onSelect: onDelete, danger: true },
        ]}
      />
    </Row>
  );
}

function TeacherAssignmentDetail({
  assignment,
  classMap,
}: {
  assignment: AssignmentSummary;
  classMap: Map<string, ClassSummary>;
}) {
  const [submissions, setSubmissions] = useState<AssignmentSubmissionSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadSubmissions = async () => {
      setIsLoading(true);
      try {
        const data = await listAssignmentSubmissions(assignment.id);
        setSubmissions(data);
      } finally {
        setIsLoading(false);
      }
    };
    loadSubmissions();
  }, [assignment.id]);

  const deliveryType = getDeliveryType(assignment);
  const kindLabel = assignment.kind ? (ASSIGNMENT_KIND_LABELS[assignment.kind] ?? assignment.kind).toLowerCase() : null;
  const classNames = assignment.classIds
    .map((classId) => classMap.get(classId)?.name)
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <SheetHeader className="pr-10 text-left">
        <SheetTitle>{assignment.title}</SheetTitle>
        <SheetDescription className="text-base">
          {[
            assignment.subjectName,
            classNames || "semua kelas",
            kindLabel,
            ASSIGNMENT_TYPES[deliveryType].toLowerCase(),
            `paling lambat ${format(assignment.dueDate, "d MMMM yyyy", { locale: id })}`,
          ]
            .filter(Boolean)
            .join(", ")}
        </SheetDescription>
      </SheetHeader>
      {assignment.description && (
        <p className="mt-5 whitespace-pre-line">{assignment.description}</p>
      )}
      <section className="mt-6">
        <h3 className="font-display text-lg font-bold">
          {submissions.length} mengumpulkan
        </h3>
        {isLoading ? (
          <p className="py-3 text-muted-foreground">Memuat jawaban…</p>
        ) : submissions.length > 0 ? (
          <ul>
            {submissions.map((sub) => (
              <li
                key={sub.id}
                className="flex items-center gap-3 border-b py-3 last:border-0"
              >
                <span className="min-w-0 flex-1">
                  <b className="block font-medium">{sub.studentName}</b>
                  <span className="block text-sm text-muted-foreground">
                    {sub.submittedAt
                      ? format(sub.submittedAt, "d MMMM yyyy", { locale: id })
                      : "Belum mengumpulkan"}
                  </span>
                  {sub.file ? (
                    <a
                      href={submissionFileUrl(sub.id)}
                      download
                      className="break-all text-sm font-medium underline underline-offset-4"
                    >
                      Unduh {sub.file.name}
                    </a>
                  ) : (
                    deliveryType === "FILE" && (
                      <span className="text-sm text-muted-foreground">
                        Berkas tidak tersedia
                      </span>
                    )
                  )}
                </span>
                {sub.status === "GRADED" ? (
                  <b className="font-display text-xl">{sub.grade ?? "-"}</b>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {sub.status === "SUBMITTED"
                      ? "Menunggu dinilai"
                      : "Belum dinilai"}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-3 text-muted-foreground">
            Belum ada yang mengumpulkan.
          </p>
        )}
      </section>
    </>
  );
}

type AssignmentFormProps = {
  schedules: ScheduleSummary[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    title: string;
    description: string;
    classIds: string[];
    subjectId: string;
    teacherId: string;
    dueDate: string;
    deliveryType: AssignmentType;
    kind: string;
  }) => void;
};

function AssignmentForm({ schedules, onClose, onSave }: AssignmentFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scheduleId, setScheduleId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [dueDate, setDueDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return format(date, "yyyy-MM-dd");
  });
  const [deliveryType, setDeliveryType] = useState<AssignmentType>("FILE");
  const [kind, setKind] = useState("HOMEWORK");
  const [teachers, setTeachers] = useState<UserSummary[]>([]);
  const [isLoadingTeachers, setIsLoadingTeachers] = useState(false);

  const selectedSchedule = schedules.find((s) => s.id === scheduleId);

  useEffect(() => {
    let isActive = true;
    const timer = setTimeout(() => {
      if (!isActive) return;
      setIsLoadingTeachers(true);
      listTeachers()
        .then((data) => {
          if (isActive) setTeachers(data);
        })
        .finally(() => {
          if (isActive) setIsLoadingTeachers(false);
        });
    }, 0);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const nextTeacherId = selectedSchedule?.teacherId;
    if (nextTeacherId) {
      const timer = setTimeout(() => {
        setTeacherId(nextTeacherId);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [selectedSchedule?.teacherId]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedSchedule) {
      toast.error("Pilih jadwal terlebih dahulu.");
      return;
    }
    if (!title.trim()) {
      toast.error("Judul tugas wajib diisi.");
      return;
    }
    if (!teacherId) {
      toast.error("Guru pengampu wajib dipilih.");
      return;
    }
    if (!dueDate) {
      toast.error("Tenggat wajib diisi.");
      return;
    }

    onSave({
      title: title.trim(),
      description: description.trim(),
      classIds: [selectedSchedule.classId],
      subjectId: selectedSchedule.subjectId,
      teacherId,
      dueDate,
      deliveryType,
      kind,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Jadwal</Label>
        <Select value={scheduleId} onValueChange={setScheduleId}>
          <SelectTrigger>
            <SelectValue placeholder="Pilih jadwal pelajaran..." />
          </SelectTrigger>
          <SelectContent>
            {schedules.map((schedule) => (
              <SelectItem key={schedule.id} value={schedule.id}>
                {schedule.className} • {schedule.subjectName}
              </SelectItem>
            ))}
            {schedules.length === 0 && (
              <SelectItem value="none" disabled>
                Belum ada jadwal
              </SelectItem>
            )}
          </SelectContent>
        </Select>
        {selectedSchedule && (
          <p className="text-xs text-muted-foreground">
            {selectedSchedule.dayOfWeek} • {selectedSchedule.startTime} - {selectedSchedule.endTime}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="assignment-title">Judul</Label>
          <Input
            id="assignment-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Masukkan judul tugas"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="assignment-deadline">Tenggat</Label>
          <Input
            id="assignment-deadline"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="assignment-description">Deskripsi</Label>
        <Textarea
          id="assignment-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          placeholder="Tambahkan detail tugas"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Jenis Tugas</Label>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger>
              <SelectValue placeholder="Pilih jenis tugas..." />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ASSIGNMENT_KIND_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Metode Pengumpulan</Label>
          <Select
            value={deliveryType}
            onValueChange={(value) => setDeliveryType(value as AssignmentType)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Pilih metode..." />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ASSIGNMENT_TYPES).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Guru Pengampu</Label>
        <Select
          value={teacherId}
          onValueChange={setTeacherId}
          disabled={isLoadingTeachers}
        >
          <SelectTrigger>
            <SelectValue
              placeholder={isLoadingTeachers ? "Memuat guru..." : "Pilih guru"}
            />
          </SelectTrigger>
          <SelectContent>
            {teachers.map((teacher) => (
              <SelectItem key={teacher.id} value={teacher.id}>
                {teacher.name}
              </SelectItem>
            ))}
            {teachers.length === 0 && (
              <SelectItem value="none" disabled>
                Belum ada guru
              </SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit">Simpan Tugas</Button>
      </DialogFooter>
    </form>
  );
}
