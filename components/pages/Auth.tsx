"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HelpMenu } from "@/components/help/HelpMenu";
import "@/components/landing/base.css";
import "@/components/landing/entry.css";
import { POSES } from "@/components/landing/art";
import { EntrySide, type Scene } from "@/components/landing/EntrySide";
import { Field, PasswordField } from "@/components/landing/fields";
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

const CAST = {
  admin: [POSES.adminClash, POSES.adminSaved],
  student: [POSES.studentHandin, POSES.studentSigh, POSES.studentMarked],
  teacher: [POSES.teacherSick],
  parent: [],
};

const SCENES: Record<Mode, Record<Mood, Scene>> = {
  login: {
    idle: { who: "admin", says: "Halo lagi!" },
    error: { who: "admin", pose: POSES.adminClash, says: "Waduh." },
    done: { who: "admin", pose: POSES.adminSaved, says: "Sip!" },
  },
  register: {
    idle: {
      who: "student",
      pose: POSES.studentHandin,
      says: "Kenalan dulu!",
    },
    error: { who: "student", pose: POSES.studentSigh, says: "Yah." },
    done: { who: "student", pose: POSES.studentMarked, says: "Hore!" },
  },
  forgot: {
    idle: { who: "teacher", pose: POSES.teacherSick, says: "Apa ya, tadi?" },
    error: { who: "teacher", pose: POSES.teacherSick, says: "Hmm." },
    done: { who: "parent", says: "Cek email, ya." },
  },
  reset: {
    idle: { who: "teacher", says: "Yang kuat, ya." },
    error: { who: "teacher", pose: POSES.teacherSick, says: "Hmm." },
    done: { who: "teacher", says: "Sip!" },
  },
};
const ASK_ADMIN: Scene = { who: "admin", says: "Lewat admin, ya." };

export default function Auth({ isSaas }: { isSaas: boolean }) {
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
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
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
        setShowPassword(false);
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
          ? "Kamu akan diarahkan ke dashboard."
          : "Lanjutkan setup awal akunmu.",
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
    <div className={`lp entry split ${landingFonts}`}>
      <EntrySide cast={CAST} scene={scene} first="admin" />
      <HelpMenu isSaas={isSaas} />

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
                <Field
                  id="identifier"
                  label={mode === "login" ? "Email atau username" : "Email"}
                  type={mode === "login" ? "text" : "email"}
                  autoComplete={mode === "login" ? "username" : "email"}
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="nama@sekolah.sch.id"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  required
                />
              )}

              {mode !== "forgot" && (
                <PasswordField
                  id="password"
                  label={mode === "reset" ? "Kata sandi baru" : "Kata sandi"}
                  hint={mode === "login" ? undefined : "Minimal 8 karakter."}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  aside={
                    mode === "login" && (
                      <button
                        type="button"
                        className="text"
                        onClick={() => open("forgot")}
                      >
                        Lupa kata sandi?
                      </button>
                    )
                  }
                  shown={showPassword}
                  onToggle={() => setShowPassword(!showPassword)}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              )}

              {(mode === "register" || mode === "reset") && (
                <PasswordField
                  id="confirmPassword"
                  label="Ulangi kata sandi"
                  autoComplete="new-password"
                  shown={showPassword}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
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
