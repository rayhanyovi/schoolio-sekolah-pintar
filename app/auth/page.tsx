import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Auth from "@/components/pages/Auth";
import { isSaasMode } from "@/lib/app-mode";
import { isDemoModeEnabled } from "@/lib/demo-mode";

export const metadata: Metadata = { title: "Masuk | Schoolio" };

export default async function Page() {
  if (isDemoModeEnabled()) {
    redirect("/demo");
  }

  // Rendered per request, so the form is in the HTML instead of appearing after
  // the scripts have loaded (it reads the address through useSearchParams).
  await connection();

  return (
    <Suspense fallback={null}>
      <Auth isSaas={isSaasMode()} />
    </Suspense>
  );
}
