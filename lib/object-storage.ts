import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Isi berkas disimpan di database. Server aplikasi (Vercel) tidak punya disk
 * yang bertahan, jadi berkas di sana hilang begitu request selesai.
 */
type Db = Pick<Prisma.TransactionClient, "storedFile">;

/** Berkas contoh dipakai bersama oleh banyak data demo, jadi tidak pernah dihapus satu-satu. */
export const SAMPLE_FILE_PREFIX = "samples/";

export const putObject = async (
  storageKey: string,
  payload: Buffer,
  schoolId: string,
  db: Db = prisma
) => {
  await db.storedFile.upsert({
    where: { storageKey },
    update: { data: payload },
    create: { storageKey, schoolId, data: payload },
  });
};

export const readObject = async (storageKey: string) => {
  const row = await prisma.storedFile.findUnique({
    where: { storageKey },
    select: { data: true },
  });
  return row?.data ?? null;
};

/** Hanya menghapus berkas milik `schoolId`; berkas sekolah lain dibiarkan. */
export const deleteObjects = async (
  storageKeys: Array<string | null | undefined>,
  schoolId: string,
  db: Db = prisma
) => {
  const keys = storageKeys.filter(
    (key): key is string => Boolean(key) && !key!.startsWith(SAMPLE_FILE_PREFIX)
  );
  if (!keys.length) return;
  await db.storedFile.deleteMany({
    where: { storageKey: { in: keys }, schoolId },
  });
};

export const computeSha256 = (payload: Buffer) =>
  createHash("sha256").update(payload).digest("hex");
