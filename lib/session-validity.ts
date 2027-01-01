import { prisma } from "@/lib/prisma";
import type { AuthSession } from "@/lib/server-auth";

/** Sesi yang dibuat sebelum kata sandinya terakhir diganti tidak berlaku lagi. */
export const isSessionCurrent = async (
  session: Pick<AuthSession, "userId" | "issuedAt" | "isDemo">,
) => {
  // Sekolah demo tidak bisa mengganti kata sandi.
  if (session.isDemo) return true;
  const credential = await prisma.authCredential.findUnique({
    where: { userId: session.userId },
    select: { passwordChangedAt: true },
  });
  const changedAt = credential?.passwordChangedAt;
  // Token mencatat waktunya dalam detik, jadi dibandingkan per detik.
  return !changedAt || session.issuedAt >= Math.floor(changedAt.getTime() / 1000);
};
