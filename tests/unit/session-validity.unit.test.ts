import { requireAuth } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/server-auth";
import { isSessionCurrent } from "@/lib/session-validity";

vi.mock("@/lib/prisma", () => ({
  prisma: { authCredential: { findUnique: vi.fn() } },
}));

const find = vi.mocked(prisma.authCredential.findUnique);
const changedAt = (date: Date | null) =>
  find.mockResolvedValue({ passwordChangedAt: date } as never);
const session = { userId: "user-1", issuedAt: 1000, isDemo: false };

describe("sesi setelah kata sandi diganti", () => {
  beforeEach(() => vi.resetAllMocks());

  it("menolak sesi yang dibuat sebelum penggantian", async () => {
    changedAt(new Date(1001_000));
    expect(await isSessionCurrent(session)).toBe(false);
  });

  it("menerima sesi yang dibuat pada atau sesudah penggantian", async () => {
    changedAt(new Date(1000_900));
    expect(await isSessionCurrent(session)).toBe(true);
    changedAt(new Date(999_000));
    expect(await isSessionCurrent(session)).toBe(true);
  });

  it("menerima akun yang belum pernah mengganti kata sandi", async () => {
    changedAt(null);
    expect(await isSessionCurrent(session)).toBe(true);
  });

  it("tidak memeriksa database untuk sesi demo", async () => {
    expect(await isSessionCurrent({ ...session, isDemo: true })).toBe(true);
    expect(find).not.toHaveBeenCalled();
  });

  it("requireAuth menjawab 401 untuk sesi lama", async () => {
    const token = await createSessionToken({
      userId: "user-1",
      name: "Guru",
      role: "TEACHER",
      canUseDebugPanel: false,
      onboardingCompleted: true,
    });
    changedAt(new Date(Date.now() + 5000));
    const response = await requireAuth(
      new Request("http://localhost/api/x", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      }),
    );
    expect(response instanceof Response && response.status).toBe(401);
  });
});
