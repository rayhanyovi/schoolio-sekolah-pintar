/**
 * Mengisi berkas contoh untuk sekolah demo: satu PDF kecil per lampiran materi
 * dan satu per tugas berupa berkas. Hanya menambah yang belum ada, jadi aman
 * dijalankan pada data yang sudah terisi:
 *
 *   node scripts/run-with-env.mjs .env.local -- npx tsx prisma/sample-files.ts
 */
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { resolveDatabaseUrl } from "../lib/database-url";
import { getDemoTemplateSchoolCode } from "../lib/demo-mode";
import { toFileSizeLabel } from "../lib/upload-rules";

const PREFIX = "samples/";

const wrap = (text: string, width = 78) => {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + word.length < width) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  }
  return lines;
};

/** PDF satu halaman yang ditulis tangan, supaya tidak perlu pustaka tambahan. */
export const samplePdf = (title: string, paragraphs: string[]) => {
  const show = (text: string) =>
    `(${text.replace(/[^\x20-\x7e]/g, "-").replace(/[\\()]/g, "\\$&")}) Tj T*`;
  const content = [
    "BT /F2 20 Tf 26 TL 64 760 Td",
    ...wrap(title, 42).map(show),
    "/F1 11 Tf 17 TL T*",
    ...paragraphs.flatMap((text) => [...wrap(text).map(show), "T*"]),
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 6 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
};

const NOTE = "Berkas contoh untuk akun demo Schoolio. Isinya karangan.";

export const addSampleFiles = async (prisma: PrismaClient, schoolId: string) => {
  const attachments = await prisma.materialAttachment.findMany({
    where: {
      uploadIntentId: null,
      storageKey: null,
      material: { subject: { schoolId } },
    },
    include: { material: { include: { subject: true, class: true } } },
  });
  for (const { material, ...file } of attachments) {
    const data = samplePdf(material.title, [
      [material.subject.name, material.class?.name].filter(Boolean).join(", "),
      material.description ?? "",
      NOTE,
    ]);
    const storageKey = `${PREFIX}materials/${file.id}.pdf`;
    const checksumSha256 = createHash("sha256").update(data).digest("hex");
    await prisma.$transaction(async (tx) => {
      await tx.storedFile.create({ data: { storageKey, schoolId, data } });
      const intent = await tx.uploadIntent.create({
        data: {
          materialId: material.id,
          uploadedById: material.teacherId,
          confirmedById: material.teacherId,
          fileName: file.fileName,
          fileType: "application/pdf",
          sizeBytes: data.length,
          uploadedSizeBytes: data.length,
          checksumSha256,
          uploadedChecksumSha256: checksumSha256,
          storageKey,
          uploadTokenHash: "sample",
          status: "CONFIRMED",
          scanStatus: "CLEAN",
          expiresAt: file.createdAt,
          uploadedAt: file.createdAt,
          confirmedAt: file.createdAt,
          createdAt: file.createdAt,
        },
      });
      await tx.materialAttachment.update({
        where: { id: file.id },
        data: {
          url: null,
          storageKey,
          uploadIntentId: intent.id,
          sizeLabel: toFileSizeLabel(data.length),
          checksumSha256,
          etag: checksumSha256,
        },
      });
    });
  }

  const assignments = await prisma.assignment.findMany({
    where: {
      deliveryType: "FILE",
      subject: { schoolId },
      submissions: { some: { fileKey: null } },
    },
    include: { subject: true },
  });
  for (const assignment of assignments) {
    const data = samplePdf(assignment.title, [
      assignment.subject.name,
      assignment.description ?? "",
      NOTE,
    ]);
    const storageKey = `${PREFIX}assignments/${assignment.id}.pdf`;
    await prisma.$transaction([
      prisma.storedFile.upsert({
        where: { storageKey },
        update: { data },
        create: { storageKey, schoolId, data },
      }),
      prisma.$executeRaw`
        UPDATE "AssignmentSubmission"
        SET "fileKey" = ${storageKey},
            "response" = jsonb_set("response", '{size}', to_jsonb(${data.length}::int))
        WHERE "assignmentId" = ${assignment.id}
          AND "fileKey" IS NULL
          AND "response"->>'type' = 'application/pdf'`,
    ]);
  }
  return { attachments: attachments.length, assignments: assignments.length };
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
    console.log("Berkas contoh ditambahkan:", await addSampleFiles(prisma, school.id));
  } finally {
    await prisma.$disconnect();
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void run();
}
