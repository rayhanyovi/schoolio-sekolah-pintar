import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Demo from "@/components/pages/Demo";
import { DEMO_CATALOG, DEMO_PUBLIC_ROLES } from "@/lib/demo-catalog";
import { isDemoModeEnabled } from "@/lib/demo-mode";

export const metadata: Metadata = { title: "Coba demo | Schoolio" };

export default function Page() {
  if (!isDemoModeEnabled()) {
    notFound();
  }

  return (
    <Demo
      roles={DEMO_PUBLIC_ROLES.map(({ role, label }) => ({ role, label }))}
      schoolName={DEMO_CATALOG.templateSchool.name}
    />
  );
}
