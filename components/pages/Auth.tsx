"use client";

import { useState, useTransition, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import "@/components/landing/base.css";
import "@/components/landing/entry.css";
import { POSES, type Person, type Pose } from "@/components/landing/art";
import { Cast } from "@/components/landing/Cast";
import { landingFonts } from "@/components/landing/fonts";
import { useToast } from "@/hooks/use-toast";
import { setDebugAccess } from "@/lib/auth-session";
import {
  forgotPassword,
  login,
  register,
  resetPassword,
} from "@/lib/handlers/auth";
import type { ForgotPasswordResult } from "@/lib/schemas";

type Mode = "login" | "register" | "forgot" | "reset";
type Mood = "idle" | "error" | "done";

const TEXT: Record<
  Mode,
  { title: string; lead: string; submit: string; failed: string }
> = {
  login: {
    title: "Selamat datang lagi.",
    lead: "Masuk untuk melihat kabar sekolah hari ini.",
    submit: "Masuk",
    failed: "Belum bisa masuk. Coba lagi sebentar.",
  },
  register: {
    title: "Buat akun dulu.",
    lead: "Daftar pakai email. Setelah itu, pilih peran dan sambungkan ke sekolah.",
    submit: "Daftar",
    failed: "Belum bisa mendaftar. Coba lagi sebentar.",
  },
  forgot: {
    title: "Lupa kata sandi?",
    lead: "Tulis email akunnya untuk mendapat petunjuk reset.",
    submit: "Kirim petunjuk",
    failed: "Permintaan belum terkirim. Coba lagi sebentar.",
  },
  reset: {
    title: "Buat kata sandi baru.",
    lead: "Tulis dua kali supaya tidak salah ketik.",
    submit: "Simpan kata sandi",
    failed: "Kata sandi belum tersimpan. Coba lagi sebentar.",
  },
};

/* The four people beside the form. Only one is on stage at a time. */
const PEOPLE: Record<Person, { color: string; poses: readonly Pose[] }> = {
  admin: { color: "--pink", poses: [POSES.adminClash, POSES.adminSaved] },
  student: {
    color: "--green",
    poses: [POSES.studentHandin, POSES.studentSigh, POSES.studentMarked],
  },
  teacher: { color: "--sun", poses: [POSES.teacherSick] },
  parent: { color: "--sky", poses: [] },
};

/** Who stands there, in which pose (0 is the usual portrait), saying what. */
type Scene = { who: Person; pose: number; says: string };

const SCENES: Record<Mode, Record<Mood, Scene>> = {
  login: {
    idle: { who: "admin", pose: 0, says: "Halo lagi!" },
    error: { who: "admin", pose: 1, says: "Waduh." },
    done: { who: "admin", pose: 2, says: "Sip!" },
  },
  register: {
    idle: { who: "student", pose: 1, says: "Kenalan dulu!" },
    error: { who: "student", pose: 2, says: "Yah." },
    done: { who: "student", pose: 3, says: "Hore!" },
  },
  forgot: {
    idle: { who: "teacher", pose: 1, says: "Apa ya, tadi?" },
    error: { who: "teacher", pose: 1, says: "Hmm." },
    done: { who: "parent", pose: 0, says: "Cek email, ya." },
  },
  reset: {
    idle: { who: "teacher", pose: 0, says: "Yang kuat, ya." },
    error: { who: "teacher", pose: 1, says: "Hmm." },
    done: { who: "teacher", pose: 0, says: "Sip!" },
  },
};
const ASK_ADMIN: Scene = { who: "admin", pose: 0, says: "Lewat admin, ya." };

export default function Auth() {
  const [view, setView] = useState<Exclude<Mode, "reset">>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLeaving, startLeaving] = useTransition();
  const [error, setError] = useState("");
  const [sent, setSent] = useState<ForgotPasswordResult | null>(null);
  const [wasReset, setWasReset] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const isDevelopment = process.env.NODE_ENV !== "production";
  const inviteSchoolId = searchParams.get("schoolId")?.trim() ?? "";
  const inviteSchoolCode = searchParams.get("schoolCode")?.trim() ?? "";
  const resetToken = searchParams.get("resetToken")?.trim() ?? "";

  const mode: Mode = resetToken ? "reset" : view;
  const text = TEXT[mode];
  const isBusy = isLoading || isLeaving;

  const open = (next: Exclude<Mode, "reset">) => {
    setView(next);
    setError("");
    setSent(null);
    setWasReset(false);
    if (resetToken) router.replace("/auth");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    setIsLoading(true);
    setError("");
    setWasReset(false);

    try {
      if (mode === "forgot") {
        setSent(await forgotPassword(identifier.trim()));
        return;
      }

      if (mode === "reset") {
        await resetPassword({ token: resetToken, password, confirmPassword });
        setPassword("");
        setConfirmPassword("");
        setView("login");
        setWasReset(true);
        router.replace("/auth");
        return;
      }

      const result =
        mode === "login"
          ? await login({ identifier: identifier.trim(), password })
          : await register({
              email: identifier.trim(),
              password,
              confirmPassword,
            });

      setDebugAccess(result.canUseDebugPanel);
      toast({
        title: mode === "login" ? "Login berhasil" : "Registrasi berhasil",
        description: result.onboardingCompleted
          ? "Anda akan diarahkan ke dashboard."
          : "Lanjutkan setup awal akun Anda.",
      });

      const invite = new URLSearchParams();
      if (inviteSchoolId) invite.set("schoolId", inviteSchoolId);
      else if (inviteSchoolCode) invite.set("schoolCode", inviteSchoolCode);
      const next = result.mustChangePassword
        ? "/change-password"
        : result.onboardingCompleted
          ? "/dashboard"
          : invite.size
            ? `/onboarding?${invite}`
            : "/onboarding";
      startLeaving(() => router.push(next));
    } catch (caught) {
      if (mode === "login" || mode === "register") setDebugAccess(false);
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : text.failed,
      );
    } finally {
      setIsLoading(false);
    }
  };

  const mood: Mood = error
    ? "error"
    : isLeaving || sent || wasReset
      ? "done"
      : "idle";
  const scene =
    sent?.mode === "self_host" ? ASK_ADMIN : SCENES[mode][mood];

  return (
    <div
      className={`lp entry auth ${landingFonts}`}
      style={
        { "--tone": `var(${PEOPLE[scene.who].color})` } as CSSProperties
      }
    >
      <div className="side">
        <Link className="logo" href="/">
          schoolio
        </Link>
        <div className="says" key={scene.says} aria-hidden="true">
          {scene.says}
        </div>
        {(Object.keys(PEOPLE) as Person[]).map((who) => (
          <Cast
            key={who}
            who={who}
            poses={PEOPLE[who].poses}
            active={who === scene.who ? scene.pose : -1}
            eager={who === "admin"}
          />
        ))}
      </div>

      <main className="desk">
        {sent ? (
          <div className="sheet-in" role="status">
            <h1>
              {sent.mode === "self_host" ? "Hubungi admin." : "Cek emailnya."}
            </h1>
            <p className="lead">{sent.message}</p>
            <button
              type="button"
              className="btn wide"
              onClick={() => open("login")}
            >
              Kembali ke halaman masuk
            </button>
          </div>
        ) : (
          <div className="sheet-in" key={mode}>
            <h1>{text.title}</h1>
            <p className="lead">{text.lead}</p>

            {wasReset && (
              <p className="note good" role="status">
                Kata sandi sudah diganti. Silakan masuk.
              </p>
            )}

            <form onSubmit={handleSubmit}>
              {mode !== "reset" && (
                <div className="field">
                  <label htmlFor="identifier">
                    {mode === "login" ? "Email atau username" : "Email"}
                  </label>
                  <input
                    id="identifier"
                    type={mode === "login" ? "text" : "email"}
                    autoComplete={mode === "login" ? "username" : "email"}
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="nama@sekolah.sch.id"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    required
                  />
                </div>
              )}

              {mode !== "forgot" && (
                <div className="field">
                  <div className="row">
                    <label htmlFor="password">
                      {mode === "reset" ? "Kata sandi baru" : "Kata sandi"}
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        className="text"
                        onClick={() => open("forgot")}
                      >
                        Lupa kata sandi?
                      </button>
                    )}
                  </div>
                  <div className="secret">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      aria-describedby={
                        mode === "login" ? undefined : "password-hint"
                      }
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword
                          ? "Sembunyikan kata sandi"
                          : "Tampilkan kata sandi"
                      }
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={22} /> : <Eye size={22} />}
                    </button>
                  </div>
                  {mode !== "login" && (
                    <p className="hint" id="password-hint">
                      Minimal 8 karakter.
                    </p>
                  )}
                </div>
              )}

              {(mode === "register" || mode === "reset") && (
                <div className="field">
                  <label htmlFor="confirmPassword">Ulangi kata sandi</label>
                  <input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                  />
                </div>
              )}

              {error && (
                <p className="note bad" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="btn wide" disabled={isBusy}>
                {isBusy ? "Sebentar..." : text.submit}
              </button>
            </form>

            <p className="other">
              {mode === "login" && "Belum punya akun? "}
              {mode === "register" && "Sudah punya akun? "}
              <button
                type="button"
                className="text"
                onClick={() => open(mode === "login" ? "register" : "login")}
              >
                {mode === "login"
                  ? "Daftar"
                  : mode === "register"
                    ? "Masuk"
                    : "Kembali ke halaman masuk"}
              </button>
            </p>

            {isDevelopment && mode === "login" && (
              <p className="hint">
                Mode pengembangan: masuk dengan admin / admin untuk panel debug.
              </p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
