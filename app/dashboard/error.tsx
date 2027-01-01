"use client";

import { useEffect } from "react";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";

/** Menunya tetap ada, jadi orangnya bisa pindah ke halaman lain. */
export default function DashboardError({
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
    <div className="space-y-6">
      <PageHead
        title="Halaman ini belum bisa dibuka"
        facts={["Datamu aman, coba buka lagi"]}
      />
      <Button onClick={reset}>Coba lagi</Button>
    </div>
  );
}
