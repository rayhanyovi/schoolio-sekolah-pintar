"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HelpMenu } from "@/components/help/HelpMenu";
import "@/components/landing/base.css";
import "@/components/landing/entry.css";
import { landingFonts } from "@/components/landing/fonts";
import { RoleTiles, type TileRole } from "@/components/landing/RoleTiles";
import { startDemoSession } from "@/lib/handlers/demo";

type DemoProps = {
  roles: { role: TileRole; label: string }[];
  schoolName: string;
};

const TEXT: Record<TileRole, string> = {
  ADMIN: "Atur jadwal, kelas, dan data pengguna.",
  TEACHER: "Isi absensi, beri tugas, lalu nilai.",
  STUDENT: "Cek jadwal, tugas, dan nilai.",
  PARENT: "Pantau absensi, tugas, dan nilai anak.",
};

export default function Demo({ roles, schoolName }: DemoProps) {
  const router = useRouter();
  const [opening, setOpening] = useState<TileRole | null>(null);
  const [isLeaving, startLeaving] = useTransition();
  const [entered, setEntered] = useState<TileRole | null>(null);
  const [error, setError] = useState("");
  const busyRole = opening ?? (isLeaving ? entered : null);

  const enter = async (role: TileRole) => {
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
    <main className={`lp entry pick ${landingFonts}`}>
      <div className="top">
        <Link className="logo" href="/">
          schoolio
        </Link>
        <HelpMenu />
      </div>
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
      <RoleTiles
        roles={roles.map((item) => ({ ...item, text: TEXT[item.role] }))}
        action="Masuk sebagai"
        busyRole={busyRole}
        busyText="Membuka sekolah..."
        onPick={enter}
      />
    </main>
  );
}
