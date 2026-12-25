import type { Metadata } from "next";
import ForceChangePassword from "@/components/pages/ForceChangePassword";

export const metadata: Metadata = { title: "Ganti kata sandi | Schoolio" };

export default function Page() {
  return <ForceChangePassword />;
}
