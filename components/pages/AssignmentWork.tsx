'use client';

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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
  submitAssignmentFile,
} from "@/lib/handlers/assignments";
import type { AssignmentQuestionSummary, AssignmentSummary } from "@/lib/schemas";
import { type Answers, readAnswers } from "@/lib/question-answers";
import { QuestionList } from "@/components/questions/QuestionList";
import { getUploadProblem, UPLOAD_ACCEPT, UPLOAD_HINT } from "@/lib/upload-rules";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const getDeliveryType = (assignment: AssignmentSummary): AssignmentType => {
  const candidate = assignment.deliveryType ?? assignment.type ?? "FILE";
  if (candidate === "MCQ" || candidate === "FILE" || candidate === "ESSAY") {
    return candidate;
  }
  return "FILE";
};

export default function AssignmentWork() {
  const router = useRouter();
  const params = useParams<{ assignmentId: string }>();
  const { role } = useRoleContext();
  const canSubmit = role === ROLES.STUDENT;

  const assignmentParam = params?.assignmentId;
  const assignmentId = Array.isArray(assignmentParam)
    ? assignmentParam[0]
    : assignmentParam ?? "";

  const [assignment, setAssignment] = useState<AssignmentSummary | null>(null);
  const [questions, setQuestions] = useState<AssignmentQuestionSummary[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [blankWarning, setBlankWarning] = useState("");
  const [answer, setAnswer] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!assignmentId) {
      setIsLoading(false);
      return;
    }

    let isActive = true;
    const loadAssignment = async () => {
      setIsLoading(true);
      try {
        const [data, questionData] = await Promise.all([
          getAssignment(assignmentId),
          canSubmit ? listAssignmentQuestions(assignmentId) : [],
        ]);
        if (isActive) {
          setAssignment(data);
          setQuestions(questionData);
        }
      } catch {
        if (isActive) {
          toast.error("Tugas tidak ditemukan.");
          router.push("/dashboard/assignments");
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    loadAssignment();
    return () => {
      isActive = false;
    };
  }, [assignmentId, canSubmit, router]);

  const deliveryType = assignment ? getDeliveryType(assignment) : "FILE";
  const answersPerQuestion = deliveryType !== "FILE" && questions.length > 0;
  const fileProblem =
    deliveryType === "FILE" && selectedFile ? getUploadProblem(selectedFile) : null;

  const handleBack = () => {
    router.push("/dashboard/assignments");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!assignment) return;
    if (!canSubmit) {
      toast.error("Halaman ini hanya untuk siswa.");
      return;
    }
    if (answersPerQuestion) {
      const given = readAnswers(questions, { answers });
      const blanks = questions.filter((question) => !(question.id in given));
      if (blanks.length === questions.length) {
        setBlankWarning("Belum ada soal yang dijawab.");
        return;
      }
      if (blanks.length && !blankWarning) {
        const numbers = blanks.map((question) => questions.indexOf(question) + 1);
        setBlankWarning(
          `Nomor ${numbers.join(", ")} belum dijawab. Tekan sekali lagi kalau memang mau dikosongkan.`,
        );
        return;
      }
    } else if (deliveryType !== "FILE" && !answer.trim()) {
      toast.error("Jawaban wajib diisi.");
      return;
    }
    if (deliveryType === "FILE" && !selectedFile) {
      toast.error("Pilih berkasnya dulu.");
      return;
    }

    if (fileProblem) {
      toast.error(fileProblem);
      return;
    }

    setIsSubmitting(true);
    try {
      if (deliveryType === "FILE" && selectedFile) {
        await submitAssignmentFile(assignment.id, selectedFile);
      } else {
        await createAssignmentSubmission(assignment.id, {
          response: answersPerQuestion ? { answers } : { text: answer.trim() },
        });
      }
      toast.success("Tugas berhasil dikumpulkan");
      router.push("/dashboard/assignments");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Gagal mengumpulkan tugas";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <p className="text-sm text-muted-foreground" aria-live="polite">Memuat tugas…</p>;
  }

  if (!assignment) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={handleBack} className="-ml-4 w-fit">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Semua tugas
        </Button>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Data tugas tidak tersedia.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Button variant="ghost" onClick={handleBack} className="-ml-4 w-fit">
        <ArrowLeft className="h-4 w-4 mr-2" />
        Semua tugas
      </Button>

      <PageHead
        title={assignment.title}
        facts={[
          assignment.subjectName,
          ASSIGNMENT_TYPES[deliveryType].toLowerCase(),
          `dikumpulkan paling lambat ${format(assignment.dueDate, "EEEE, d MMMM yyyy", { locale: id })}`,
        ]}
      />
      {assignment.description && (
        <p className="max-w-prose whitespace-pre-line">
          {assignment.description}
        </p>
      )}

      <Card>
        <CardContent className="p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {!canSubmit && (
              <p className="text-sm text-destructive">
                Pengumpulan tugas hanya tersedia untuk akun siswa.
              </p>
            )}

            {questions.length > 0 && (
              <QuestionList
                questions={questions}
                answers={answersPerQuestion ? answers : undefined}
                onAnswer={(questionId, value) => {
                  setBlankWarning("");
                  setAnswers((all) => ({ ...all, [questionId]: value }));
                }}
              />
            )}

            {answersPerQuestion ? null : deliveryType === "FILE" ? (
              <div className="space-y-2">
                <Label htmlFor="assignment-file">Berkas tugas</Label>
                <Input
                  id="assignment-file"
                  type="file"
                  accept={UPLOAD_ACCEPT}
                  aria-describedby="assignment-file-hint"
                  onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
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
                  onChange={(event) => setAnswer(event.target.value)}
                  rows={6}
                  placeholder="Tulis jawaban di sini…"
                />
              </div>
            )}

            <p role="alert" className="text-destructive empty:hidden">
              {blankWarning}
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={handleBack}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting || !canSubmit}>
                {isSubmitting ? "Mengirim…" : "Kumpulkan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
