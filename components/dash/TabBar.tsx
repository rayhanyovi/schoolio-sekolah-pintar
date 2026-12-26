"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { Role } from "@/lib/constants";
import { LeaveIcon, MenuIcon, PersonIcon } from "./icons";
import { barItems, isOn, MENU } from "./menu";
import { useSignOut } from "./useSignOut";

/** The menu on phones: four pages at the bottom, and a sheet with all of them. */
export function TabBar({ role }: { role: Role }) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { isSigningOut, signOut } = useSignOut();
  const items = barItems(role);
  const isElsewhere = !items.some((item) => isOn(pathname, item.href));

  return (
    <nav className="lp tabbar" aria-label="Menu utama">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isOn(pathname, item.href) ? "page" : undefined}
        >
          <item.icon />
          {item.label}
        </Link>
      ))}
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger className={isElsewhere ? "on" : undefined}>
          <MenuIcon />
          Menu
        </SheetTrigger>
        <SheetContent side="bottom" className="lp allmenu">
          <SheetTitle>Semua menu</SheetTitle>
          <SheetDescription className="vh">
            Pilih halaman yang mau dibuka.
          </SheetDescription>
          <div className="grid">
            {MENU[role].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isOn(pathname, item.href) ? "page" : undefined}
                onClick={() => setIsOpen(false)}
              >
                <item.icon />
                {item.label}
              </Link>
            ))}
            <Link href="/dashboard/profile" onClick={() => setIsOpen(false)}>
              <PersonIcon />
              Profil
            </Link>
            <button type="button" onClick={signOut} disabled={isSigningOut}>
              <LeaveIcon />
              {isSigningOut ? "Sebentar..." : "Keluar"}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
