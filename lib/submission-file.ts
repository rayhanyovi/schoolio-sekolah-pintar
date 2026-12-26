import { MAX_UPLOAD_SIZE_BYTES } from "@/lib/upload-rules";

/** Ruang untuk pembungkus multipart di luar isi berkasnya. */
const MULTIPART_OVERHEAD_BYTES = 16 * 1024;

export type SubmissionFile = { name: string; size: number; type: string };

/** Nama asli tetap dipakai, tanpa path dan karakter kontrol. */
export const cleanFileName = (value: string) => {
  const name = (value.split(/[\\/]/).pop() ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
  if (name.length <= 120) return name || "berkas";
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot).slice(0, 10) : "";
  return name.slice(0, 120 - extension.length) + extension;
};

export const isMultipart = (request: Request) =>
  (request.headers.get("content-type") ?? "")
    .toLowerCase()
    .startsWith("multipart/form-data");

export const isBodyTooLarge = (request: Request) =>
  Number(request.headers.get("content-length") ?? 0) >
  MAX_UPLOAD_SIZE_BYTES + MULTIPART_OVERHEAD_BYTES;

/** Keterangan berkas untuk ditampilkan. Null kalau isinya tidak pernah tersimpan. */
export const describeSubmissionFile = (row: {
  fileKey: string | null;
  response: unknown;
}): SubmissionFile | null => {
  if (!row.fileKey) return null;
  const info = (row.response ?? {}) as Record<string, unknown>;
  return {
    name: typeof info.fileName === "string" ? info.fileName : "berkas",
    size: typeof info.size === "number" ? info.size : 0,
    type: typeof info.type === "string" ? info.type : "",
  };
};
