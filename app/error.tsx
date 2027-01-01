"use client";

import { useEffect } from "react";
import { LostPage } from "@/components/pages/LostPage";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <LostPage
      title="Ada yang tidak beres"
      text="Datamu aman. Coba buka lagi halamannya."
    >
      <button type="button" className="btn" onClick={reset}>
        Coba lagi
      </button>
      {/* Memuat dari awal, supaya sisa yang rusak tidak ikut. */}
      <a className="plain" href="/dashboard">
        Ke beranda
      </a>
    </LostPage>
  );
}
