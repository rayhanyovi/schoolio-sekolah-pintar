import { jsonError } from "@/lib/api";

/**
 * Menjalankan `work`; kalau nilainya sudah dipakai (P2002) hasilnya 409 dengan
 * alasan yang bisa dibaca, bukan 500.
 */
export const orConflict = async <T>(work: () => Promise<T>, reason: string) => {
  try {
    return await work();
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return jsonError("CONFLICT", reason, 409);
    }
    throw error;
  }
};
