/**
 * Satu-satunya hitungan nilai akhir. Dipakai layar guru, siswa, orang tua, dan
 * rapor, supaya angkanya selalu sama.
 */
export const COMPONENTS = ["HOMEWORK", "QUIZ", "EXAM", "PRACTICAL"] as const;
export type Component = (typeof COMPONENTS)[number];

export const COMPONENT_LABEL: Record<Component, string> = {
  HOMEWORK: "PR",
  QUIZ: "Kuis",
  EXAM: "Ujian",
  PRACTICAL: "Praktik",
};

export type Weights = Record<Component, number>;
export const EVEN_WEIGHTS: Weights = {
  HOMEWORK: 25,
  QUIZ: 25,
  EXAM: 25,
  PRACTICAL: 25,
};

type WeightRow = {
  homeworkWeight: number;
  quizWeight: number;
  examWeight: number;
  practicalWeight: number;
};

export const toWeights = (row: WeightRow | null | undefined): Weights =>
  row
    ? {
        HOMEWORK: row.homeworkWeight,
        QUIZ: row.quizWeight,
        EXAM: row.examWeight,
        PRACTICAL: row.practicalWeight,
      }
    : EVEN_WEIGHTS;

export type Mark = { component?: string | null; grade: number };

/**
 * Rata-rata tiap jenis dikali bobotnya. Jenis yang belum ada nilainya tidak
 * ikut dihitung. Null kalau belum ada apa pun yang bisa dihitung.
 */
export const gradeOf = (marks: Mark[], weights: Weights) => {
  const averages = Object.fromEntries(
    COMPONENTS.map((component) => {
      const own = marks.filter(
        (mark) => (mark.component ?? "HOMEWORK") === component,
      );
      return [
        component,
        own.length
          ? own.reduce((sum, mark) => sum + mark.grade, 0) / own.length
          : null,
      ];
    }),
  ) as Record<Component, number | null>;
  const used = COMPONENTS.filter(
    (component) => averages[component] !== null && weights[component] > 0,
  );
  const total = used.reduce((sum, component) => sum + weights[component], 0);
  return {
    averages,
    final: total
      ? used.reduce(
          (sum, component) => sum + averages[component]! * weights[component],
          0,
        ) / total
      : null,
  };
};
