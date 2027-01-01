import type { ReactNode } from "react";
import Image from "next/image";
import "@/components/landing/base.css";
import "@/components/landing/entry.css";
import { POSES } from "@/components/landing/art";
import { landingFonts } from "@/components/landing/fonts";

/** What stands where a page could not be shown: not found, or something broke. */
export function LostPage({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <main className={`lp entry lost ${landingFonts}`}>
      <Image src={POSES.teacherSick.src} alt="" unoptimized />
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="go">{children}</div>
    </main>
  );
}
