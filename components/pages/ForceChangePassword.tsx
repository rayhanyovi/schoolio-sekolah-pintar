"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { HelpMenu } from "@/components/help/HelpMenu";
import "@/components/landing/base.css";
import "@/components/landing/entry.css";
import { POSES } from "@/components/landing/art";
import { EntrySide, type Scene } from "@/components/landing/EntrySide";
import { PasswordField } from "@/components/landing/fields";
import { landingFonts } from "@/components/landing/fonts";
import { changePassword, getAuthSession } from "@/lib/handlers/auth";

const CAST = { teacher: [POSES.teacherSick, POSES.teacherProud] };

const SCENES: Record<"idle" | "error" | "done", Scene> = {
  idle: { who: "teacher", says: "Yang baru, ya." },
  error: { who: "teacher", pose: POSES.teacherSick, says: "Hmm." },
  done: { who: "teacher", pose: POSES.teacherProud, says: "Sip!" },
};

export default function ForceChangePassword() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLeaving, startLeaving] = useTransition();
  const [error, setError] = useState("");
  const isBusy = isSaving || isLeaving;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    setIsSaving(true);
    setError("");
    try {
      await changePassword({ currentPassword, newPassword, confirmPassword });
      const session = await getAuthSession();
      startLeaving(() =>
        router.replace(
          session.onboardingCompleted ? "/dashboard" : "/onboarding",
        ),
      );
    } catch (caught) {
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : "Kata sandi belum tersimpan. Coba lagi sebentar.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={`lp entry split ${landingFonts}`}>
      <EntrySide
        cast={CAST}
        scene={SCENES[error ? "error" : isLeaving ? "done" : "idle"]}
        first="teacher"
      />
      <HelpMenu />

      <main className="desk">
        <div className="sheet-in">
          <h1>Ganti kata sandi dulu.</h1>
          <p className="lead">
            Akun ini masih memakai kata sandi bawaan. Setelah diganti, langsung
            bisa lanjut.
          </p>
          <form onSubmit={handleSubmit}>
            <PasswordField
              id="currentPassword"
              label="Kata sandi sekarang"
              autoComplete="current-password"
              shown={showCurrent}
              onToggle={() => setShowCurrent(!showCurrent)}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
            <PasswordField
              id="newPassword"
              label="Kata sandi baru"
              hint="Minimal 8 karakter."
              autoComplete="new-password"
              shown={showNew}
              onToggle={() => setShowNew(!showNew)}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
            <PasswordField
              id="confirmPassword"
              label="Ulangi kata sandi baru"
              autoComplete="new-password"
              shown={showNew}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
            {error && (
              <p className="note bad" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn wide" disabled={isBusy}>
              {isBusy ? "Sebentar..." : "Simpan kata sandi"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
