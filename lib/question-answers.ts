/** Soal yang terpasang di sebuah tugas, dan jawaban siswa untuk soal itu. */
export type AnswerableQuestion = {
  id: string;
  type: string;
  options: string[];
  /** Ada lebih dari satu pilihan yang benar. */
  multiple: boolean;
};

/** Nomor pilihan yang dipilih, atau tulisan siswa. */
export type Answer = number[] | string;
export type Answers = Record<string, Answer>;

export const MAX_ANSWER_LENGTH = 20_000;

export const hasOptions = (question: { type: string; options: string[] }) =>
  question.type === "MCQ" && question.options.length > 0;

export const optionLetter = (index: number) => String.fromCharCode(65 + index);

/**
 * Jawaban yang benar-benar cocok dengan soalnya. Soal lain, nomor pilihan yang
 * tidak ada, dan jawaban kosong dibuang.
 */
export const readAnswers = (
  questions: AnswerableQuestion[],
  response: unknown
): Answers => {
  const given = (response as { answers?: unknown } | null)?.answers;
  if (!given || typeof given !== "object") return {};
  const answers: Answers = {};
  for (const question of questions) {
    const value = Object.hasOwn(given, question.id)
      ? (given as Record<string, unknown>)[question.id]
      : undefined;
    if (hasOptions(question)) {
      if (!Array.isArray(value)) continue;
      const picked = [...new Set(value)]
        .filter(
          (index): index is number =>
            Number.isInteger(index) && index >= 0 && index < question.options.length
        )
        .sort((a, b) => a - b);
      if (picked.length) answers[question.id] = question.multiple ? picked : [picked[0]];
    } else if (typeof value === "string" && value.trim()) {
      answers[question.id] = value.trim().slice(0, MAX_ANSWER_LENGTH);
    }
  }
  return answers;
};

export const isCorrect = (answer: Answer | undefined, correct: number[]) =>
  Array.isArray(answer) &&
  answer.length === correct.length &&
  answer.every((index) => correct.includes(index));

/** Untuk salinan sekolah demo: soalnya mendapat id baru, jadi jawabannya ikut. */
export const moveAnswers = (response: unknown, newIds: Map<string, string>) => {
  const answers = (response as { answers?: unknown } | null)?.answers;
  if (!answers || typeof answers !== "object") return response;
  return {
    ...(response as object),
    answers: Object.fromEntries(
      Object.entries(answers).map(([id, answer]) => [newIds.get(id) ?? id, answer])
    ),
  };
};
