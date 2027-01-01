/** Aturan berkas yang dipakai bersama oleh halaman dan server. */
const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  // Tugas Informatika. Dikirim sebagai teks biasa, tidak pernah dijalankan.
  py: "text/plain",
};

/** Vercel menolak request dan respons di atas 4,5 MB. */
export const MAX_UPLOAD_SIZE_BYTES = 4 * 1024 * 1024;

export const UPLOAD_ACCEPT = Object.keys(MIME_BY_EXTENSION)
  .map((extension) => `.${extension}`)
  .join(",");

export const UPLOAD_HINT =
  "PDF, gambar, Word, Excel, PowerPoint, atau teks. Maksimal 4 MB.";

export const isAllowedUploadMimeType = (value: string) =>
  Object.values(MIME_BY_EXTENSION).includes(value);

/** Jenis berkas dari ekstensinya, karena jenis dari browser kadang kosong. */
export const getUploadMimeType = (fileName: string) =>
  MIME_BY_EXTENSION[fileName.split(".").pop()?.toLowerCase() ?? ""] ?? null;

/** Pesan kalau berkas tidak bisa diterima, atau null kalau aman. */
export const getUploadProblem = (file: { name: string; size: number }) => {
  if (!getUploadMimeType(file.name)) {
    return "Jenis berkas ini belum didukung. Pakai PDF, gambar, Word, Excel, PowerPoint, atau teks.";
  }
  if (file.size === 0) return "Berkas ini kosong.";
  if (file.size > MAX_UPLOAD_SIZE_BYTES) return "Ukuran berkas maksimal 4 MB.";
  return null;
};

export const toFileSizeLabel = (sizeBytes: number) => {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
};
