"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { HelpIcon } from "@/components/dash/icons";
import type { Viewer } from "@/lib/help/find";

// Semua panduannya ikut di sini, jadi baru diambil saat tombolnya ditekan.
const HelpDialog = dynamic(() => import("./HelpDialog"), { ssr: false });

/** Tombol Bantuan. Isinya mengikuti halaman yang sedang dibuka. */
export function HelpMenu({ role, isSaas = false }: Partial<Viewer>) {
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpened, setWasOpened] = useState(false);
  return (
    <>
      <button
        type="button"
        className="help-button"
        aria-haspopup="dialog"
        onPointerEnter={() => void import("./HelpDialog")}
        onClick={() => {
          setWasOpened(true);
          setIsOpen(true);
        }}
      >
        <HelpIcon />
        <span>Bantuan</span>
      </button>
      {wasOpened && <HelpDialog open={isOpen} onClose={() => setIsOpen(false)} role={role} isSaas={isSaas} />}
    </>
  );
}
