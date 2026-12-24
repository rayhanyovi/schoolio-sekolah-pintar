"use client";

import { useState, useTransition, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import "@/components/landing/base.css";
import "@/components/landing/entry.css";
import { POSES, type Person, type Pose } from "@/components/landing/art";
import { Cast } from "@/components/landing/Cast";
import { landingFonts } from "@/components/landing/fonts";
import { startDemoSession, type DemoSessionPayload } from "@/lib/handlers/demo";

type Role = DemoSessionPayload["role"];

type DemoProps = {
  roles: { role: Role; label: string }[];
  schoolName: string;
};

const LOOK: Record<
  Role,
  { who: Person; color: string; text: string; pose: Pose }
> = {
  ADMIN: {
    who: "admin",
    color: "--pink",
    text: "Atur jadwal, kelas, dan data pengguna.",
    pose: POSES.adminSaved,
  },
  TEACHER: {
    who: "teacher",
    color: "--sun",
    text: "Isi absensi, beri tugas, lalu nilai.",
    pose: POSES.teacherProud,
  },
  STUDENT: {
    who: "student",
    color: "--green",
    text: "Cek jadwal, tugas, dan nilai.",
    pose: POSES.studentMarked,
  },
  PARENT: {
    who: "parent",
    color: "--sky",
    text: "Pantau absensi, tugas, dan nilai anak.",
    pose: POSES.parentCall,
  },
};

export default function Demo({ roles, schoolName }: DemoProps) {
  const router = useRouter();
  const [opening, setOpening] = useState<Role | null>(null);
  const [isLeaving, startLeaving] = useTransition();
  const [entered, setEntered] = useState<Role | null>(null);
  const [error, setError] = useState("");
  const busyRole = opening ?? (isLeaving ? entered : null);

  const enter = async (role: Role) => {
    if (busyRole) return;
    setOpening(role);
    setError("");
    try {
      await startDemoSession({ role });
      setEntered(role);
      startLeaving(() => router.replace("/dashboard"));
    } catch {
      setError("Demo belum bisa dibuka. Coba lagi sebentar.");
    } finally {
      setOpening(null);
    }
  };

  return (
    <main className={`lp entry demo ${landingFonts}`}>
      <Link className="logo" href="/">
        schoolio
      </Link>
      <div className="intro">
        <h1>Mau masuk sebagai siapa?</h1>
        {error ? (
          <p className="note bad" role="alert">
            {error}
          </p>
        ) : (
          <p className="lead">
            Ini {schoolName}, sekolah contoh. Bebas dicoba: datanya terpisah
            untuk setiap browser.
          </p>
        )}
      </div>
      <div className="roles">
        {roles.map(({ role, label }) => {
          const look = LOOK[role];
          const isBusy = busyRole === role;
          return (
            <button
              key={role}
              type="button"
              className={`role${isBusy ? " busy" : ""}`}
              style={
                {
                  "--tone": `var(${look.color})`,
                } as CSSProperties
              }
              disabled={Boolean(busyRole)}
              onClick={() => enter(role)}
            >
              <span className="name">
                <span className="vh">Masuk sebagai </span>
                {label}
              </span>
              <span className="go-in" aria-hidden="true">
                {isBusy ? <Loader2 className="spin" /> : <ArrowRight />}
              </span>
              <span className="what" aria-live="polite">
                {isBusy ? "Membuka sekolah..." : look.text}
              </span>
              <span className="art">
                <Cast who={look.who} poses={[look.pose]} eager />
              </span>
            </button>
          );
        })}
      </div>
    </main>
  );
}
