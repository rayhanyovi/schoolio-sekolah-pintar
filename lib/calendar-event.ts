import { EVENT_TYPES } from "@/lib/constants";

/** Tanggalnya, `null` kalau kosong, atau `undefined` kalau tidak bisa dibaca. */
export const parseEventDate = (value: unknown): Date | null | undefined => {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value as string);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

/** Alasan isi acara ini tidak bisa disimpan, atau `null` kalau sudah benar. */
export const findEventProblem = (body: Record<string, unknown>) => {
  if (body.title !== undefined && !String(body.title ?? "").trim()) {
    return "Judul acara wajib diisi";
  }
  if (body.type !== undefined && !(String(body.type) in EVENT_TYPES)) {
    return "Jenis acara tidak valid";
  }
  const date = parseEventDate(body.date);
  const endDate = parseEventDate(body.endDate);
  if (!date || endDate === undefined) return "Tanggal acara tidak valid";
  if (endDate && endDate < date) {
    return "Tanggal selesai tidak boleh sebelum tanggal mulai";
  }
  return null;
};
