"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { ASSIGNMENT_TYPES, AssignmentType, ROLES } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import {
  createAssignmentSubmission,
  getAssignment,
  listAssignmentQuestions,
  listAssignmentSubmissions,
  submitAssignmentFile,
} from "@/lib/handlers/assignments";
import type {
  AssignmentQuestionSummary,
  AssignmentSubmissionSummary,
  AssignmentSummary,
} from "@/lib/schemas";
import { canSubmitAssignmentAt } from "@/lib/assignment-policy";
import { getErrorMessage } from "@/lib/utils";
import { useSave } from "@/hooks/use-save";
import { type Answers, readAnswers } from "@/lib/question-answers";
import { QuestionList } from "@/components/questions/QuestionList";
import { getUploadProblem, UPLOAD_ACCEPT, UPLOAD_HINT } from "@/lib/upload-rules";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FileInput } from "@/components/ui/file-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const getDeliveryType = (assignment: AssignmentSummary): AssignmentType => {
  const candidate = assignment.deliveryType ?? assignment.type ?? "FILE";
  if (candidate === "MCQ" || candidate === "FILE" || candidate === "ESSAY") {
    return candidate;
  }
  return "FILE";
};

const BackButton = () => (
  <Button asChild variant="ghost" className="-ml-4 w-fit">
    <Link href="/dashboard/assignments">
      <ArrowLeft className="mr-2 h-4 w-4" />
      Semua tugas
    </Link>
  </Button>
);

export default function AssignmentWork() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const { role } = useRoleContext();
  const isStudent = role === ROLES.STUDENT;
  const { data, error } = useQuery({
    queryKey: ["assignment-work", assignmentId],
    queryFn: async () => {
      const [assignment, questions, submissions] = await Promise.all([
        getAssignment(assignmentId),
        listAssignmentQuestions(assignmentId),
        listAssignmentSubmissions(assignmentId),
      ]);
      const sent = submissions.find((item) => item.status !== "PENDING") ?? null;
      return { assignment, questions, sent };
    },
    enabled: isStudent,
    staleTime: 0,
    // Isiannya diambil sekali saat dibuka, jadi jangan dari kunjungan sebelumnya.
    gcTime: 0,
    // Isian siswa tidak boleh tertimpa selagi ia menulis.
    refetchOnWindowFocus: false,
  });

  if (!data) {
    return (
      <div className="space-y-4">
        <BackButton />
        <p className="text-muted-foreground" aria-live="polite">
          {!isStudent
            ? "Mengumpulkan tugas hanya bisa dari akun siswa."
            : error
              ? getErrorMessage(error, "Tugas ini tidak bisa dibuka.")
              : "Memuat tugas..."}
        </p>
      </div>
    );
  }
  return <Work key={assignmentId} {...data} />;
}

/** Kenapa tugas ini tidak bisa dikumpulkan sekarang, atau kosong kalau bisa. */
const getClosedReason = (
  assignment: AssignmentSummary,
  sent: AssignmentSubmissionSummary | null,
) => {
  if (sent?.status === "GRADED") return "Tugas ini sudah dinilai.";
  if (sent && assignment.maxAttempts === 1) {
    return "Kamu sudah mengumpulkan tugas ini. Tugas ini hanya bisa dikumpulkan sekali.";
  }
  if (assignment.status !== "ACTIVE") return "Tugas ini sudah ditutup.";
  const window = canSubmitAssignmentAt({
    dueDate: assignment.dueDate,
    allowLateSubmission: assignment.allowLateSubmission,
    lateUntil: assignment.lateUntil ?? null,
  });
  return window.allowed ? "" : `${window.reason}.`;
};

function Work({
  assignment,
  questions,
  sent,
}: {
  assignment: AssignmentSummary;
  questions: AssignmentQuestionSummary[];
  sent: AssignmentSubmissionSummary | null;
}) {
  const router = useRouter();
  const { isSaving, problem, setProblem, save } = useSave(
    "Tugasnya belum terkirim. Coba lagi.",
  );
  // Jawaban yang sudah terkirim bisa dilanjutkan, tidak ditulis dari awal.
  const [answers, setAnswers] = useState<Answers>(() =>
    readAnswers(questions, sent?.response),
  );
  const [answer, setAnswer] = useState(
    (typeof sent?.response === "string"
      ? sent.response
      : sent?.response?.text) ?? "",
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  /** Sudah diberi tahu ada soal yang kosong, untuk isian yang sekarang. */
  const [isWarned, setIsWarned] = useState(false);

  const closedReason = getClosedReason(assignment, sent);
  const deliveryType = getDeliveryType(assignment);
  const answersPerQuestion = deliveryType !== "FILE" && questions.length > 0;
  const fileProblem =
    deliveryType === "FILE" && selectedFile ? getUploadProblem(selectedFile) : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (answersPerQuestion) {
      const given = readAnswers(questions, { answers });
      const blanks = questions.flatMap((question, index) =>
        question.id in given ? [] : [index + 1],
      );
      if (blanks.length === questions.length) {
        setProblem("Belum ada soal yang dijawab.");
        return;
      }
      if (blanks.length && !isWarned) {
        setIsWarned(true);
        setProblem(
          `Nomor ${blanks.join(", ")} belum dijawab. Tekan sekali lagi kalau memang mau dikosongkan.`,
        );
        return;
      }
    } else if (deliveryType === "FILE" ? !selectedFile : !answer.trim()) {
      setProblem(
        deliveryType === "FILE"
          ? "Pilih berkasnya dulu."
          : "Tulis jawabannya dulu.",
      );
      return;
    }
    // Alasannya sudah tampil di bawah kolom berkasnya.
    if (fileProblem) return;

    void save(async () => {
      if (deliveryType === "FILE" && selectedFile) {
        await submitAssignmentFile(assignment.id, selectedFile);
      } else {
        await createAssignmentSubmission(assignment.id, {
          response: answersPerQuestion ? { answers } : { text: answer.trim() },
        });
      }
      toast.success("Tugas dikumpulkan");
      router.push("/dashboard/assignments");
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <BackButton />

      <PageHead
        title={assignment.title}
        facts={[
          assignment.subjectName,
          ASSIGNMENT_TYPES[deliveryType].toLowerCase(),
          `dikumpulkan paling lambat ${format(assignment.dueDate, "EEEE, d MMMM yyyy, HH.mm", { locale: id })}`,
        ]}
      />
      {assignment.description && (
        <p className="max-w-prose whitespace-pre-line">
          {assignment.description}
        </p>
      )}

      {(closedReason || sent) && (
        <p className="max-w-prose">
          {closedReason ||
            `Sudah dikumpulkan${sent?.submittedAt ? ` ${format(sent.submittedAt, "d MMMM, HH.mm", { locale: id })}` : ""}. Kiriman yang baru menggantikan yang lama.`}
        </p>
      )}

      {!closedReason && <Card>
        <CardContent className="p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {questions.length > 0 && (
              <QuestionList
                questions={questions}
                answers={answersPerQuestion ? answers : undefined}
                onAnswer={(questionId, value) => {
                  setProblem("");
                  setIsWarned(false);
                  setAnswers((all) => ({ ...all, [questionId]: value }));
                }}
              />
            )}

            {answersPerQuestion ? null : deliveryType === "FILE" ? (
              <div className="space-y-2">
                <p className="font-medium">Berkas tugas</p>
                <FileInput
                  id="assignment-file"
                  aria-label="Berkas tugas"
                  file={selectedFile}
                  accept={UPLOAD_ACCEPT}
                  aria-describedby="assignment-file-hint"
                  onChange={(event) => {
                    setProblem("");
                    setSelectedFile(event.target.files?.[0] ?? null);
                  }}
                />
                <p
                  id="assignment-file-hint"
                  aria-live="polite"
                  className={`text-sm ${fileProblem ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {fileProblem ?? UPLOAD_HINT}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="assignment-answer">Jawaban</Label>
                <Textarea
                  id="assignment-answer"
                  name="answer"
                  value={answer}
                  onChange={(event) => {
                    setProblem("");
                    setAnswer(event.target.value);
                  }}
                  rows={6}
                  placeholder="Tulis jawaban di sini…"
                />
              </div>
            )}

            <p role="alert" className="text-destructive empty:hidden">
              {problem}
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button asChild variant="outline">
                <Link href="/dashboard/assignments">Batal</Link>
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving
                  ? "Mengirim..."
                  : sent
                    ? "Kumpulkan ulang"
                    : "Kumpulkan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>}
    </div>
  );
}
