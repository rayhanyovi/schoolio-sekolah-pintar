import { NextRequest } from "next/server";
import { config, proxy } from "@/proxy";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "@/lib/csrf";
import { verifySessionToken } from "@/lib/server-auth";
import { ROLES } from "@/lib/constants";
import { isSessionCurrent } from "@/lib/session-validity";

vi.mock("@/lib/session-validity", () => ({ isSessionCurrent: vi.fn() }));

vi.mock("@/lib/server-auth", () => ({
  SESSION_COOKIE_NAME: "schoolio_session",
  verifySessionToken: vi.fn(),
}));

describe("middleware onboarding gate", () => {
  const originalDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE_ENABLED;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(isSessionCurrent).mockResolvedValue(true);
    delete process.env.NEXT_PUBLIC_DEMO_MODE_ENABLED;
  });

  afterAll(() => {
    if (originalDemoMode === undefined) {
      delete process.env.NEXT_PUBLIC_DEMO_MODE_ENABLED;
    } else {
      process.env.NEXT_PUBLIC_DEMO_MODE_ENABLED = originalDemoMode;
    }
  });

  it("redirect ke onboarding jika user belum selesai onboarding saat akses dashboard", async () => {
    vi.mocked(verifySessionToken).mockResolvedValue({
      userId: "teacher-1",
      name: "Guru",
      role: ROLES.TEACHER,
      canUseDebugPanel: false,
      onboardingCompleted: false,
      mustChangePassword: false,
      issuedAt: 1,
      expiresAt: 9999999999,
    } as never);

    const request = new NextRequest("http://localhost/dashboard");
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/onboarding");
  });

  it("mengembalikan sesi lama ke halaman masuk setelah kata sandi diganti", async () => {
    vi.mocked(verifySessionToken).mockResolvedValue({ userId: "u1" } as never);
    vi.mocked(isSessionCurrent).mockResolvedValue(false);

    const response = await proxy(new NextRequest("http://localhost/dashboard"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/auth");
  });

  it("redirect ke change-password jika session wajib ganti password", async () => {
    vi.mocked(verifySessionToken).mockResolvedValue({
      userId: "student-1",
      name: "Siswa",
      role: ROLES.STUDENT,
      canUseDebugPanel: false,
      onboardingCompleted: true,
      mustChangePassword: true,
      issuedAt: 1,
      expiresAt: 9999999999,
    } as never);

    const request = new NextRequest("http://localhost/dashboard");
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/change-password");
  });

  it("menerbitkan cookie CSRF pada halaman auth", async () => {
    const request = new NextRequest("http://localhost/auth");
    const response = await proxy(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain(CSRF_COOKIE_NAME);
  });

  it("menerbitkan cookie CSRF pada landing page", async () => {
    const request = new NextRequest("http://localhost/");
    const response = await proxy(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain(CSRF_COOKIE_NAME);
  });

  it("redirect auth ke demo saat demo mode aktif", async () => {
    process.env.NEXT_PUBLIC_DEMO_MODE_ENABLED = "true";
    const request = new NextRequest("http://localhost/auth?from=/dashboard");
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/demo?from=%2Fdashboard"
    );
  });

  it("menerbitkan cookie CSRF pada landing, auth, dan demo v2", async () => {
    for (const path of ["/v2", "/v2/auth", "/v2/demo"]) {
      const response = await proxy(new NextRequest(`http://localhost${path}`));

      expect(response.status).toBe(200);
      expect(response.headers.get("set-cookie")).toContain(CSRF_COOKIE_NAME);
    }
  });

  it("landing v3 masuk matcher dan menerbitkan cookie CSRF untuk form daftar tunggu", async () => {
    expect(config.matcher).toContain("/v3");

    const response = await proxy(new NextRequest("http://localhost/v3"));

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain(CSRF_COOKIE_NAME);
  });

  it("redirect v2 auth ke v2 demo saat demo mode aktif", async () => {
    process.env.NEXT_PUBLIC_DEMO_MODE_ENABLED = "true";
    const request = new NextRequest(
      "http://localhost/v2/auth?from=/v2/dashboard"
    );
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/v2/demo?from=%2Fv2%2Fdashboard"
    );
  });

  it("v2 dashboard tanpa session diarahkan ke v2 auth/demo", async () => {
    vi.mocked(verifySessionToken).mockResolvedValue(null as never);

    const response = await proxy(
      new NextRequest("http://localhost/v2/dashboard/classes")
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/v2/auth?from=%2Fv2%2Fdashboard%2Fclasses"
    );

    process.env.NEXT_PUBLIC_DEMO_MODE_ENABLED = "true";
    const demoResponse = await proxy(
      new NextRequest("http://localhost/v2/dashboard")
    );
    expect(demoResponse.headers.get("location")).toBe(
      "http://localhost/v2/demo?from=%2Fv2%2Fdashboard"
    );
  });

  it("v2 dashboard mengikuti gate onboarding dan ganti password", async () => {
    const baseSession = {
      userId: "teacher-1",
      name: "Guru",
      role: ROLES.TEACHER,
      canUseDebugPanel: false,
      issuedAt: 1,
      expiresAt: 9999999999,
    };

    vi.mocked(verifySessionToken).mockResolvedValue({
      ...baseSession,
      onboardingCompleted: false,
      mustChangePassword: false,
    } as never);
    const onboarding = await proxy(
      new NextRequest("http://localhost/v2/dashboard")
    );
    expect(onboarding.headers.get("location")).toContain("/onboarding");

    vi.mocked(verifySessionToken).mockResolvedValue({
      ...baseSession,
      onboardingCompleted: true,
      mustChangePassword: true,
    } as never);
    const changePassword = await proxy(
      new NextRequest("http://localhost/v2/dashboard")
    );
    expect(changePassword.headers.get("location")).toContain(
      "/change-password"
    );

    vi.mocked(verifySessionToken).mockResolvedValue({
      ...baseSession,
      onboardingCompleted: true,
      mustChangePassword: false,
    } as never);
    const allowed = await proxy(
      new NextRequest("http://localhost/v2/dashboard")
    );
    expect(allowed.status).toBe(200);
  });

  it("menolak POST API tanpa pasangan cookie/header CSRF", async () => {
    const request = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identifier: "admin", password: "admin" }),
    });
    const response = await proxy(request);
    const payload = await response.json();

    expect(response.status).toBe(403);
    expect(payload.error.code).toBe("FORBIDDEN");
    expect(payload.error.message).toBe("Token CSRF tidak valid");
  });

  it("meneruskan POST API jika cookie dan header CSRF cocok", async () => {
    const token = "a".repeat(64);
    const request = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${CSRF_COOKIE_NAME}=${token}`,
        [CSRF_HEADER_NAME]: token,
      },
      body: JSON.stringify({ identifier: "admin", password: "admin" }),
    });
    const response = await proxy(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("menolak POST API jika cookie dan header CSRF berbeda", async () => {
    const request = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${CSRF_COOKIE_NAME}=${"a".repeat(64)}`,
        [CSRF_HEADER_NAME]: "b".repeat(64),
      },
      body: JSON.stringify({ identifier: "admin", password: "admin" }),
    });
    const response = await proxy(request);

    expect(response.status).toBe(403);
  });
});
