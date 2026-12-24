import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Onboarding from "@/components/pages/Onboarding";

export const metadata: Metadata = { title: "Pengaturan awal | Schoolio" };

export default async function Page() {
  // Rendered per request, like /auth, so the page is never blank at first.
  await connection();

  return (
    <Suspense fallback={null}>
      <Onboarding />
    </Suspense>
  );
}
