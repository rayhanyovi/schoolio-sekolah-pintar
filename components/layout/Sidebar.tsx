"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Face } from "@/components/dash/Face";
import { LeaveIcon } from "@/components/dash/icons";
import { isOn, MENU, PERSON } from "@/components/dash/menu";
import { useSignOut } from "@/components/dash/useSignOut";
import { ROLE_LABELS, type Role } from "@/lib/constants";

interface SidebarProps {
  role: Role;
  userName: string;
}

/** The menu beside the page. Phones get the TabBar instead. */
export function Sidebar({ role, userName }: SidebarProps) {
  const pathname = usePathname();
  const { isSigningOut, signOut } = useSignOut();

  return (
    <aside className="lp rail">
      <Link className="logo" href="/dashboard" aria-label="schoolio, beranda">
        <span>schoolio</span>
      </Link>

      <nav aria-label="Menu utama">
        {MENU[role].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            title={item.label}
            aria-current={isOn(pathname, item.href) ? "page" : undefined}
          >
            <item.icon />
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
          <Face who={PERSON[role]} />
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
          <LeaveIcon />
          <span>{isSigningOut ? "Sebentar..." : "Keluar"}</span>
        </button>
      </div>
    </aside>
  );
}
