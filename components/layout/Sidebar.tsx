"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, PanelLeft } from "lucide-react";
import { isOn, MENU } from "@/components/dash/menu";
import { useSignOut } from "@/components/dash/useSignOut";
import { ROLE_LABELS, type Role } from "@/lib/constants";

interface SidebarProps {
  role: Role;
  userName: string;
}

/** The menu beside the page. Phones get the TabBar instead. */
export function Sidebar({ role, userName }: SidebarProps) {
  const pathname = usePathname();
  const [isFolded, setIsFolded] = useState(false);
  const { isSigningOut, signOut } = useSignOut();

  return (
    <aside className={`lp rail${isFolded ? " folded" : ""}`}>
      <div className="top">
        <Link className="logo" href="/dashboard" aria-label="schoolio, beranda">
          <span>schoolio</span>
        </Link>
        <button
          type="button"
          className="fold"
          onClick={() => setIsFolded(!isFolded)}
          aria-expanded={!isFolded}
          aria-label={isFolded ? "Lebarkan menu" : "Kecilkan menu"}
        >
          <PanelLeft aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Menu utama">
        {MENU[role].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            title={item.label}
            aria-current={isOn(pathname, item.href) ? "page" : undefined}
          >
            <item.icon aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="me">
        <Link
          href="/dashboard/profile"
          title="Profil"
          aria-current={
            isOn(pathname, "/dashboard/profile") ? "page" : undefined
          }
        >
          <b aria-hidden="true">{userName.trim().charAt(0).toUpperCase()}</b>
          <span>
            {userName}
            <small>{ROLE_LABELS[role]}</small>
          </span>
        </Link>
        <button
          type="button"
          title="Keluar"
          onClick={signOut}
          disabled={isSigningOut}
        >
          <LogOut aria-hidden="true" />
          <span>{isSigningOut ? "Sebentar..." : "Keluar"}</span>
        </button>
      </div>
    </aside>
  );
}
