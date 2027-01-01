import type { Prisma } from "@prisma/client";

export const normalizeCredentialIdentifier = (value: string) =>
  value.trim().toLowerCase();

/** Email baru juga menjadi email untuk masuk. Tanpa email, yang lama tetap berlaku. */
export const followEmail = async (
  db: Pick<Prisma.TransactionClient, "authCredential">,
  userId: string,
  email: string | null
) => {
  const identifier = normalizeCredentialIdentifier(email ?? "");
  if (!identifier) return;
  await db.authCredential.updateMany({ where: { userId }, data: { identifier } });
};
