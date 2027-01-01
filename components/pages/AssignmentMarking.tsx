"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PersonMark } from "@/components/dash/marks";
import { PageHead } from "@/components/dash/PageHead";
import { AnswerSheet } from "@/components/questions/AnswerSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useRoleContext } from "@/hooks/useRoleContext";
import { ROLES } from "@/lib/constants";
import {
  getAssignment,
  gradeSubmission,
  listAssignmentQuestions,
  listAssignmentSubmissions,
  submissionFileUrl,
} from "@/lib/handlers/assignments";
import { listClasses } from "@/lib/handlers/classes";
import { listStudents } from "@/lib/handlers/users";
import type { AssignmentSubmissionSummary } from "@/lib/schemas";
import { readAnswers } from "@/lib/question-answers";
import { toFileSizeLabel } from "@/lib/upload-rules";
import { cn, getErrorMessage } from "@/lib/utils";

type Draft = { grade: string; note: string };

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "id");

const draftOf = (answer: AssignmentSubmissionSummary): Draft => ({
  grade: answer.grade?.toString() ?? "",
  note: answer.feedback,
});

/** Everything the page shows: the assignment, its answers, and who is missing. */
const loadMarking = async (id: string) => {
  const [assignment, submissions, classes, questions] = await Promise.all([
    getAssignment(id),
    listAssignmentSubmissions(id),
    listClasses(),
    listAssignmentQuestions(id),
  ]);
  const students = (
    await Promise.all(
      assignment.classIds.map((classId) => listStudents({ classId })),
    )
  ).flat();
  const classNames = new Map(classes.map((item) => [item.id, item.name]));
  const classOf = new Map(
    students.map((student) => [
      student.id,
      classNames.get(student.studentProfile?.classId ?? "") ?? "",
    ]),
  );
  const answers = submissions
    .filter((item) => item.status !== "PENDING")
    .map((item) => ({ ...item, name: item.studentName }))
    .sort(byName);
  const answered = new Set(answers.map((item) => item.studentId));
  return {
    assignment,
    questions,
    classNames: assignment.classIds
      .map((classId) => classNames.get(classId))
      .filter((name): name is string => Boolean(name)),
    classOf,
    answers,
    missing: students
      .filter((student) => !answered.has(student.id))
      .sort(byName)
      .map((student) => student.name),
  };
};

/** Where a teacher reads the answers to one assignment and marks them. */
export default function AssignmentMarking() {
  const router = useRouter();
  const { role } = useRoleContext();
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const mayMark = role === ROLES.TEACHER || role === ROLES.ADMIN;

  const queryClient = useQueryClient();
  const queryKey = ["marking", assignmentId];
  const { data, isError } = useQuery({
    queryKey,
    queryFn: () => loadMarking(assignmentId),
    enabled: mayMark,
    staleTime: 0,
  });

  const [openId, setOpenId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [problem, setProblem] = useState("");
  const name = useRef<HTMLHeadingElement>(null);
  const gradeField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!mayMark) router.replace("/dashboard/assignments");
  }, [mayMark, router]);

  // The next answer starts at its top, for the eye and for a screen reader.
  useEffect(() => {
    if (!openId) return;
    name.current?.focus({ preventScroll: true });
    name.current?.scrollIntoView({ block: "nearest" });
  }, [openId]);

  const answers = data?.answers ?? [];
  const waiting = answers.filter((item) => item.status !== "GRADED");
  const current =
    answers.find((item) => item.id === openId) ?? waiting[0] ?? answers[0];
  const draft = current && (drafts[current.id] ?? draftOf(current));
  const place = answers.findIndex((item) => item.id === current?.id);
  const next = [...answers.slice(place + 1), ...answers.slice(0, place)].find(
    (item) => item.status !== "GRADED",
  );

  const open = (id: string | null) => {
    setProblem("");
    setOpenId(id);
  };

  const write = (change: Partial<Draft>) => {
    if (!current || !draft) return;
    setProblem("");
    setDrafts({ ...drafts, [current.id]: { ...draft, ...change } });
  };

  const save = useMutation({
    mutationFn: ({ id, grade, note }: { id: string; grade: number; note: string }) =>
      gradeSubmission(id, { grade, feedback: note || null }),
    onSuccess: async (_, { id }) => {
      await queryClient.invalidateQueries({ queryKey });
      setDrafts((all) => {
        const rest = { ...all };
        delete rest[id];
        return rest;
      });
      queryClient.invalidateQueries({ queryKey: ["home"] });
      toast.success(
        next ? `Nilai ${current?.name} tersimpan` : "Semua jawaban sudah dinilai",
      );
      if (next) open(next.id);
    },
    onError: (error) =>
      setProblem(getErrorMessage(error, "Nilai belum tersimpan. Coba lagi.")),
  });

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!current || !draft || save.isPending) return;
    const typed = draft.grade.trim();
    if (!/^\d{1,3}$/.test(typed) || Number(typed) > 100) {
      setProblem("Isi nilai dengan angka bulat dari 0 sampai 100.");
      gradeField.current?.focus();
      return;
    }
    save.mutate({ id: current.id, grade: Number(typed), note: draft.note.trim() });
  };

  if (!mayMark) return null;

  const back = (
    <Button
      variant="ghost"
      onClick={() => router.push("/dashboard/assignments")}
      className="-ml-4 w-fit"
    >
      <ArrowLeft className="mr-2 h-4 w-4" />
      Semua tugas
    </Button>
  );

  if (!data) {
    return (
      <div className="space-y-6">
        {back}
        <p className="text-muted-foreground" aria-live="polite">
          {isError ? "Tugas ini tidak bisa dibuka." : "Memuat jawaban..."}
        </p>
      </div>
    );
  }

  const { assignment, questions, classNames, classOf, missing } = data;
  const severalClasses = assignment.classIds.length > 1;
  const written =
    typeof current?.response === "string"
      ? current.response
      : current?.response?.text;
  const given = readAnswers(questions, current?.response);

  return (
    <div className="space-y-6">
      {back}
      <PageHead
        title={assignment.title}
        facts={[
          assignment.subjectName,
          ...classNames,
          answers.length === 0
            ? "belum ada jawaban"
            : waiting.length
              ? `${waiting.length} dari ${answers.length} jawaban belum dinilai`
              : `${answers.length} jawaban sudah dinilai semua`,
        ]}
      />
      {assignment.description && (
        <p className="max-w-prose whitespace-pre-line">
          {assignment.description}
        </p>
      )}

      <div className={cn("marking", openId && "open")}>
        <div className="who">
          {answers.length > 0 && (
            <ul className="list names" aria-label="Siswa yang mengumpulkan">
              {answers.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={item.id === current?.id ? "true" : undefined}
                    onClick={() => open(item.id)}
                  >
                    <PersonMark name={item.name} />
                    <span>
                      {item.name}
                      {severalClasses && <small>{classOf.get(item.studentId)}</small>}
                    </span>
                    {item.status === "GRADED" ? (
                      <strong>{item.grade ?? "-"}</strong>
                    ) : (
                      <em>Belum</em>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {missing.length > 0 && (
            <p className="missing">
              <b>{missing.length} siswa belum mengumpulkan</b>
              {missing.join(", ")}
            </p>
          )}
        </div>

        {current && draft && (
          <section className="list answer" aria-labelledby="marking-name">
            <button type="button" className="back" onClick={() => open(null)}>
              Semua siswa
            </button>
            <h2 id="marking-name" ref={name} tabIndex={-1}>
              {current.name}
            </h2>
            {current.submittedAt && (
              <p>
                Dikumpulkan{" "}
                {format(current.submittedAt, "EEEE, d MMMM, HH.mm", {
                  locale: indonesian,
                })}
                {current.submittedAt > assignment.dueDate && ", terlambat"}
              </p>
            )}

            {current.file ? (
              <div className="file">
                <span>
                  {current.file.name}
                  {current.file.size > 0 && (
                    <small>{toFileSizeLabel(current.file.size)}</small>
                  )}
                </span>
                <Button asChild variant="outline">
                  <a href={submissionFileUrl(current.id)} download>
                    Unduh berkas
                  </a>
                </Button>
              </div>
            ) : Object.keys(given).length > 0 ? null : (
              <p className="text">
                {written ||
                  (assignment.deliveryType === "FILE"
                    ? "Berkasnya tidak tersedia."
                    : "Jawabannya kosong.")}
              </p>
            )}

            {questions.length > 0 && (
              <AnswerSheet questions={questions} answers={given} />
            )}

            <form onSubmit={send} noValidate>
              <div>
                <label htmlFor="marking-grade">Nilai</label>
                <div className="grade">
                  <Input
                    id="marking-grade"
                    ref={gradeField}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={3}
                    value={draft.grade}
                    aria-invalid={Boolean(problem)}
                    aria-describedby={problem ? "marking-problem" : undefined}
                    onChange={(event) => write({ grade: event.target.value })}
                  />
                  dari 100
                </div>
                {problem && (
                  <p id="marking-problem" role="alert">
                    {problem}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="marking-note">Catatan untuk siswa</label>
                <Textarea
                  id="marking-note"
                  rows={3}
                  maxLength={2000}
                  value={draft.note}
                  placeholder="Boleh dikosongkan"
                  onChange={(event) => write({ note: event.target.value })}
                />
              </div>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending
                  ? "Menyimpan..."
                  : next
                    ? "Simpan, lanjut"
                    : "Simpan"}
              </Button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
