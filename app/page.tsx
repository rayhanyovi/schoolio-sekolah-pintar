import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";
import { isDemoModeEnabled } from "@/lib/demo-mode";

export const metadata: Metadata = {
  title: "Schoolio | Get the whole school on the same page",
  description:
    "Schoolio keeps attendance, timetables, homework, grades and report cards in one place, for Indonesian SMP, SMA and SMK.",
};

export default function Page() {
  return <Landing isDemo={isDemoModeEnabled()} />;
}
