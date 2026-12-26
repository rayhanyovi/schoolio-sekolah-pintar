/**
 * Mengubah jawaban contoh sekolah demo dari satu tulisan bebas menjadi jawaban
 * per soal, dengan jumlah benar yang mengikuti nilainya. Hanya menyentuh teks
 * bawaan seed, jadi aman dijalankan pada data yang sudah terisi:
 *
 *   node scripts/run-with-env.mjs .env.local -- npx tsx prisma/sample-answers.ts
 */
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { resolveDatabaseUrl } from "../lib/database-url";
import { getDemoTemplateSchoolCode } from "../lib/demo-mode";
import { type Answers, hasOptions } from "../lib/question-answers";

const MCQ_TEXT = "1. B\n2. C\nAlasan sudah saya tulis di lembar kerja.";
const ESSAY_TEXT = "Menurut saya bagian yang paling penting adalah contoh";
const ESSAYS = [
  "Menurut saya kuncinya ada pada contoh yang dekat dengan kehidupan sehari-hari. Dari situ konsepnya lebih mudah dipahami, lalu bisa dipakai untuk kasus lain yang mirip.",
  "Saya mulai dari pengertiannya dulu, kemudian menghubungkannya dengan yang saya lihat di sekitar rumah. Kesimpulannya, keduanya saling memengaruhi dan tidak bisa dibahas terpisah.",
  "Ada dua hal utama. Pertama, sebabnya bisa dilihat langsung dari lingkungan sekitar. Kedua, akibatnya baru terasa kalau dibiarkan lama. Karena itu langkah kecil dari sekarang tetap penting.",
];

/** Angka 0 sampai 1 yang selalu sama untuk id yang sama. */
const chanceOf = (text: string) => {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
};

export const addSampleAnswers = async (prisma: PrismaClient, schoolId: string) => {
  const rows = await prisma.assignmentSubmission.findMany({
    where: {
      assignment: { subject: { schoolId }, deliveryType: { in: ["MCQ", "ESSAY"] } },
    },
    select: { id: true, grade: true, response: true, assignmentId: true },
  });
  const links = await prisma.assignmentQuestion.findMany({
    where: { assignment: { subject: { schoolId } } },
    include: { question: true },
  });
  const questionsOf = Map.groupBy(links, (link) => link.assignmentId);

  const changes = rows.flatMap((row) => {
    const text = (row.response as { text?: unknown } | null)?.text;
    const questions = questionsOf.get(row.assignmentId) ?? [];
    const isSample =
      typeof text === "string" && (text === MCQ_TEXT || text.includes(ESSAY_TEXT));
    if (!isSample || !questions.length) return [];
    const answers: Answers = {};
    // Nilai 100 benar semua, nilai 60 kira-kira separuhnya.
    const skill = Math.min(1, Math.max(0.2, ((row.grade ?? 80) - 40) / 50));
    for (const { question } of questions) {
      const chance = chanceOf(row.id + question.id);
      if (!hasOptions(question)) {
        answers[question.id] = ESSAYS[Math.floor(chance * ESSAYS.length)];
      } else if (chance < skill) {
        answers[question.id] = question.correctAnswers;
      } else {
        const wrong = question.options
          .map((_, index) => index)
          .filter((index) => !question.correctAnswers.includes(index));
        answers[question.id] = [
          wrong[Math.floor(chanceOf(question.id + row.id) * wrong.length)],
        ];
      }
    }
    return [{ id: row.id, response: { answers } }];
  });

  for (let start = 0; start < changes.length; start += 500) {
    const batch = JSON.stringify(changes.slice(start, start + 500));
    await prisma.$executeRaw`
      UPDATE "AssignmentSubmission" AS target
      SET "response" = change.response
      FROM jsonb_to_recordset(${batch}::jsonb) AS change(id text, response jsonb)
      WHERE target.id = change.id`;
  }
  return changes.length;
};

const run = async () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: resolveDatabaseUrl() } },
  });
  try {
    const school = await prisma.schoolProfile.findUniqueOrThrow({
      where: { schoolCode: getDemoTemplateSchoolCode() },
      select: { id: true },
    });
    console.log("Jawaban contoh diperbarui:", await addSampleAnswers(prisma, school.id));
  } finally {
    await prisma.$disconnect();
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void run();
}
