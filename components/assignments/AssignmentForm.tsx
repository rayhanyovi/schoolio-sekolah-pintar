"use client";

import { useState } from "react";
import { addDays, format } from "date-fns";
import { inPickedOrder } from "@/components/questions/QuestionPicker";
import { SelectPackageDialog } from "@/components/questions/SelectPackageDialog";
import { SelectQuestionsDialog } from "@/components/questions/SelectQuestionsDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useSave } from "@/hooks/use-save";
import { ASSIGNMENT_TYPES, type AssignmentType } from "@/lib/constants";
import type {
  AssignmentSummary,
  QuestionPackageSummary,
  QuestionSummary,
  ScheduleSummary,
  SubjectSummary,
} from "@/lib/schemas";

const KINDS = {
  HOMEWORK: "PR",
  PROJECT: "Proyek",
  QUIZ: "Kuis",
  EXAM: "Ujian",
};

export type AssignmentDraft = {
  title: string;
  description: string;
  subjectId: string;
  classIds: string[];
  teacherId?: string;
  dueDate: string;
  allowLateSubmission: boolean;
  lateUntil: string | null;
  maxAttempts: number | null;
  kind: string;
  deliveryType: AssignmentType;
};

/** What a set of questions can be handed in as. */
const typeFor = (questions: QuestionSummary[]): AssignmentType => {
  if (questions.some((item) => item.type === "FILE")) return "FILE";
  return questions.every((item) => item.type === "MCQ") ? "MCQ" : "ESSAY";
};

const unique = <T extends { id: string }>(items: T[]) => [
  ...new Map(items.map((item) => [item.id, item])).values(),
];

const day = (date: Date) => format(date, "yyyy-MM-dd");
const moment = (date: string, time: string) => new Date(`${date}T${time}`);

export function AssignmentForm({
  assignment,
  hasAnswers,
  initialQuestionIds,
  schedules,
  subjects,
  questions,
  packages,
  isAdmin,
  onSave,
  onClose,
}: {
  /** The assignment being changed, or null for a new one. */
  assignment: AssignmentSummary | null;
  /** Once students answered, the questions stay as they are. */
  hasAnswers: boolean;
  initialQuestionIds: string[];
  schedules: ScheduleSummary[];
  subjects: SubjectSummary[];
  questions: QuestionSummary[];
  packages: QuestionPackageSummary[];
  isAdmin: boolean;
  /** Rejects with the reason when it could not be saved. */
  onSave: (
    draft: AssignmentDraft,
    questions: { ids: string[]; packageId: string | null } | null,
  ) => Promise<void>;
  onClose: () => void;
}) {
  // What is taught where comes from the timetable.
  const taught = unique(
    schedules.map((item) => ({ id: item.subjectId, name: item.subjectName })),
  );
  const [title, setTitle] = useState(assignment?.title ?? "");
  const [description, setDescription] = useState(assignment?.description ?? "");
  const [subjectId, setSubjectId] = useState(
    assignment?.subjectId ?? (taught.length === 1 ? taught[0].id : ""),
  );
  const [classIds, setClassIds] = useState<string[]>(
    assignment?.classIds ?? [],
  );
  const [pickedTeacherId, setTeacherId] = useState(assignment?.teacherId ?? "");
  const [dueDay, setDueDay] = useState(
    day(assignment?.dueDate ?? addDays(new Date(), 7)),
  );
  const [dueTime, setDueTime] = useState(
    assignment ? format(assignment.dueDate, "HH:mm") : "23:59",
  );
  const [lateDay, setLateDay] = useState(
    assignment?.allowLateSubmission && assignment.lateUntil
      ? day(assignment.lateUntil)
      : "",
  );
  const [kind, setKind] = useState(assignment?.kind ?? "HOMEWORK");
  const [deliveryType, setDeliveryType] = useState<AssignmentType>(
    (assignment?.deliveryType as AssignmentType | undefined) ?? "FILE",
  );
  const [canRedo, setCanRedo] = useState(
    assignment ? assignment.maxAttempts !== 1 : true,
  );
  const [questionIds, setQuestionIds] = useState(initialQuestionIds);
  const [packageId, setPackageId] = useState<string | null>(null);
  const [picking, setPicking] = useState<"questions" | "package" | null>(null);
  const { isSaving, problem, setProblem, save } = useSave(
    "Tugas belum tersimpan. Coba lagi sebentar.",
  );

  const lessons = schedules.filter((item) => item.subjectId === subjectId);
  const classes = unique(
    lessons.map((item) => ({ id: item.classId, name: item.className })),
  ).sort((a, b) => a.name.localeCompare(b.name));
  // Yang menilai adalah guru pelajaran ini di kelas yang dipilih.
  const teachers = unique([
    ...(assignment && assignment.subjectId === subjectId
      ? [{ id: assignment.teacherId, name: assignment.teacherName }]
      : []),
    ...lessons.flatMap((item) =>
      item.teacherId && (!classIds.length || classIds.includes(item.classId))
        ? [{ id: item.teacherId, name: item.teacherName || "Guru" }]
        : [],
    ),
  ]);
  const teacherId = teachers.some((item) => item.id === pickedTeacherId)
    ? pickedTeacherId
    : teachers.length === 1
      ? teachers[0].id
      : "";
  const chosen = inPickedOrder(questions, questionIds);
  const subjectName = taught.find((item) => item.id === subjectId)?.name;

  const pickQuestions = (ids: string[], fromPackage: string | null) => {
    setQuestionIds(ids);
    setPackageId(fromPackage);
    const picked = questions.filter((item) => ids.includes(item.id));
    if (picked.length) setDeliveryType(typeFor(picked));
    // Pilihan ganda tanpa soal tidak bisa dikerjakan.
    else setDeliveryType((now) => (now === "MCQ" ? "ESSAY" : now));
  };

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    const due = moment(dueDay, dueTime || "23:59");
    const late = lateDay ? moment(lateDay, "23:59") : null;
    const missing = !subjectId
      ? "Pilih mata pelajarannya dulu."
      : classIds.length === 0
        ? "Pilih minimal satu kelas."
        : !title.trim()
          ? "Isi judul tugasnya."
          : isAdmin && !teacherId
            ? teachers.length
              ? "Pilih guru yang menilai."
              : "Belum ada guru di jadwal kelas ini. Atur dulu gurunya di Jadwal."
            : Number.isNaN(due.getTime())
              ? "Isi batas waktunya."
              : !assignment && due <= new Date()
                ? "Batas waktunya sudah lewat."
                : late && late <= due
                ? "Batas terlambat harus sesudah batas waktu."
                : deliveryType === "MCQ" && !questionIds.length
                  ? "Tugas pilihan ganda butuh soal. Ambil dari Bank Soal, atau ganti cara mengumpulkannya."
                  : deliveryType === "MCQ" &&
                      chosen.some((item) => item.type !== "MCQ")
                    ? "Soalnya tidak semua pilihan ganda. Ganti cara mengumpulkannya ke Esai."
                    : "";
    setProblem(missing);
    if (missing) return;

    void save(() =>
      onSave(
        {
          title: title.trim(),
          description: description.trim(),
          subjectId,
          classIds,
          teacherId: isAdmin ? teacherId : undefined,
          dueDate: due.toISOString(),
          allowLateSubmission: late !== null,
          lateUntil: late?.toISOString() ?? null,
          maxAttempts: canRedo ? null : 1,
          kind,
          deliveryType,
        },
        // Soal yang tidak disentuh dibiarkan, termasuk asal paketnya.
        hasAnswers || questionIds.join() === initialQuestionIds.join()
          ? null
          : { ids: questionIds, packageId },
      ),
    );
  };

  return (
    <>
      <form onSubmit={send} noValidate className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="assignment-subject">Mata pelajaran</Label>
          <Select
            value={subjectId}
            onValueChange={(value) => {
              const next = schedules.filter((item) => item.subjectId === value);
              const nextClasses = new Set(next.map((item) => item.classId));
              setSubjectId(value);
              setClassIds(nextClasses.size === 1 ? [...nextClasses] : []);
              setTeacherId("");
              // Soal pelajaran sebelumnya tidak ikut ke pelajaran yang baru.
              if (!hasAnswers && questionIds.length) pickQuestions([], null);
            }}
          >
            <SelectTrigger id="assignment-subject">
              <SelectValue placeholder="Pilih mata pelajaran" />
            </SelectTrigger>
            <SelectContent>
              {taught.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {taught.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Belum ada jadwal mengajar, jadi belum ada mata pelajaran yang bisa
              dipilih.
            </p>
          )}
        </div>

        {classes.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Untuk kelas</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              {classes.map((item) => (
                <label key={item.id} className="flex min-h-11 items-center gap-2.5">
                  <Checkbox
                    checked={classIds.includes(item.id)}
                    onCheckedChange={(checked) =>
                      setClassIds((now) =>
                        checked
                          ? [...now, item.id]
                          : now.filter((id) => id !== item.id),
                      )
                    }
                  />
                  {item.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {isAdmin && teachers.length > 0 && (
          <div className="space-y-2">
            <Label htmlFor="assignment-teacher">Guru yang menilai</Label>
            <Select value={teacherId} onValueChange={setTeacherId}>
              <SelectTrigger id="assignment-teacher">
                <SelectValue placeholder="Pilih guru" />
              </SelectTrigger>
              <SelectContent>
                {teachers.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="assignment-title">Judul</Label>
          <Input
            id="assignment-title"
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Contoh: Latihan persamaan kuadrat"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="assignment-description">Petunjuk</Label>
          <Textarea
            id="assignment-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            placeholder="Apa yang perlu dikerjakan siswa"
          />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">Soal</p>
          <p className="text-muted-foreground">
            {chosen.length > 0
              ? `${chosen.length} soal dari Bank Soal, ${chosen.reduce((sum, item) => sum + item.points, 0)} poin.`
              : "Tanpa soal. Siswa mengikuti petunjuk di atas."}
            {hasAnswers &&
              " Sudah ada yang menjawab, jadi soalnya tidak bisa diganti."}
          </p>
          {!hasAnswers && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPicking("questions")}
              >
                {chosen.length > 0 ? "Ganti soal" : "Pilih soal"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPicking("package")}
              >
                Pakai paket soal
              </Button>
              {chosen.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => pickQuestions([], null)}
                >
                  Lepas semua
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="assignment-kind">Jenis</Label>
            <Select
              value={kind}
              onValueChange={(value) => {
                setKind(value);
                // a quiz or exam is normally answered once
                if (!assignment) {
                  setCanRedo(value !== "QUIZ" && value !== "EXAM");
                }
              }}
            >
              <SelectTrigger id="assignment-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(KINDS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="assignment-type">Cara mengumpulkan</Label>
            <Select
              value={deliveryType}
              disabled={hasAnswers}
              onValueChange={(value) => setDeliveryType(value as AssignmentType)}
            >
              <SelectTrigger id="assignment-type">
                <SelectValue />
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
          <div className="space-y-2">
            <Label htmlFor="assignment-due">Batas waktu</Label>
            <Input
              id="assignment-due"
              type="date"
              value={dueDay}
              onChange={(event) => setDueDay(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="assignment-time">Jam</Label>
            <Input
              id="assignment-time"
              type="time"
              value={dueTime}
              onChange={(event) => setDueTime(event.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="flex min-h-11 items-center gap-2.5">
            <Checkbox
              checked={canRedo}
              onCheckedChange={(checked) => setCanRedo(checked === true)}
            />
            Boleh dikumpulkan ulang sebelum batas waktu
          </label>
          <label className="flex min-h-11 items-center gap-2.5">
            <Checkbox
              checked={lateDay !== ""}
              onCheckedChange={(checked) =>
                setLateDay(
                  checked
                    ? day(addDays(moment(dueDay || day(new Date()), "12:00"), 2))
                    : "",
                )
              }
            />
            Terima yang terlambat
          </label>
          {lateDay && (
            <div className="mt-1 space-y-2 sm:max-w-[50%]">
              <Label htmlFor="assignment-late">Paling lambat</Label>
              <Input
                id="assignment-late"
                type="date"
                value={lateDay}
                onChange={(event) => setLateDay(event.target.value)}
              />
            </div>
          )}
        </div>

        <p role="alert" className="text-destructive empty:hidden">
          {problem}
        </p>
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Menyimpan..." : assignment ? "Simpan" : "Bagikan ke siswa"}
          </Button>
        </DialogFooter>
      </form>

      <SelectQuestionsDialog
        open={picking === "questions"}
        onOpenChange={(open) => setPicking(open ? "questions" : null)}
        questions={questions}
        subjects={subjects}
        current={questionIds}
        startSubject={subjectName}
        onSelect={(selected) =>
          pickQuestions(
            selected.map((item) => item.id),
            null,
          )
        }
      />
      <SelectPackageDialog
        open={picking === "package"}
        onOpenChange={(open) => setPicking(open ? "package" : null)}
        packages={packages}
        questions={questions}
        subjects={subjects}
        startSubject={subjectName}
        onSelect={(pkg) => pickQuestions(pkg.questionIds, pkg.id)}
      />
    </>
  );
}
