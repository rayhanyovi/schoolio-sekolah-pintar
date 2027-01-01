"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import "@/components/landing/base.css";
import "@/components/landing/entry.css";
import "@/components/dash/dash.css";
import { Bell } from "@/components/dash/Bell";
import { PERSON } from "@/components/dash/menu";
import { TabBar } from "@/components/dash/TabBar";
import { TONES } from "@/components/landing/EntrySide";
import { landingFonts } from "@/components/landing/fonts";
import { Sidebar } from "./Sidebar";
import { DebugPanel } from "./DebugPanel";
import { Role, ROLES } from "@/lib/constants";
import { RoleProvider } from "@/hooks/useRoleContext";
import { HelpMenu } from "@/components/help/HelpMenu";
import { apiGet } from "@/lib/api-client";
import { isDemoModeEnabled } from "@/lib/demo-mode";
import { DemoWaitlistRibbon } from "./DemoWaitlistRibbon";

type SessionResponse = {
  userId: string;
  name: string;
  role: Role;
  canUseDebugPanel: boolean;
  isDemo: boolean;
  demoInstanceId: string | null;
};

interface DashboardLayoutProps {
  initialRole?: Role;
  userName?: string;
  /** Beberapa panduan di Bantuan berbeda untuk sekolah di Schoolio sendiri. */
  isSaas?: boolean;
  children?: React.ReactNode;
}

export function DashboardLayout({
  initialRole = ROLES.STUDENT,
  userName = "Pengguna Demo",
  isSaas,
  children,
}: DashboardLayoutProps) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(initialRole);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedUserName, setSelectedUserName] = useState<string>(userName);
  const shouldShowDemoRibbon = isDemoModeEnabled() && isDemoSession;

  useEffect(() => {
    let isMounted = true;

    const loadSession = async () => {
      try {
        const session = await apiGet<SessionResponse>("/api/auth/session");
        if (!isMounted) return;
        setRole(session.role);
        setShowDebugPanel(session.canUseDebugPanel);
        setIsDemoSession(session.isDemo);
        setSelectedUserId(session.userId);
        setSelectedUserName(session.name);
        setIsSessionReady(true);
      } catch {
        if (isMounted) router.replace("/auth");
      }
    };

    loadSession();
    return () => {
      isMounted = false;
    };
  }, [router]);

  // On the root element, so dialogs and menus drawn outside this tree have them.
  useEffect(() => {
    const names = landingFonts.split(" ");
    document.documentElement.classList.add(...names);
    return () => document.documentElement.classList.remove(...names);
  }, []);

  const handleRoleChange = (nextRole: Role) => {
    setRole(nextRole);
    setSelectedUserId("");
    setSelectedUserName(userName);
  };

  const handleUserChange = (id: string, name: string) => {
    setSelectedUserId(id);
    setSelectedUserName(name);
  };

  if (!isSessionReady) {
    return (
      <main className={`lp entry waiting ${landingFonts}`}>
        <p role="status">Sebentar...</p>
      </main>
    );
  }

  return (
    <div
      className="dash"
      style={{ "--tone": TONES[PERSON[role]] } as CSSProperties}
    >
      <a href="#dashboard-main" className="skip">
        Lewati ke isi halaman
      </a>
      <Sidebar role={role} userName={selectedUserName} />

      <div className="page">
        {showDebugPanel && (
          <DebugPanel
            currentRole={role}
            onRoleChange={handleRoleChange}
            selectedUserId={selectedUserId}
            onUserChange={handleUserChange}
          />
        )}

        <header className="lp topbar">
          <Link className="logo" href="/dashboard">
            schoolio
          </Link>
          <p>{format(new Date(), "EEEE, d MMMM", { locale: indonesian })}</p>
          {shouldShowDemoRibbon && <DemoWaitlistRibbon />}
          <HelpMenu role={role} isSaas={isSaas} />
          <Bell role={role} userId={selectedUserId} />
        </header>

        <RoleProvider
          role={role}
          userId={selectedUserId}
          userName={selectedUserName}
          rename={setSelectedUserName}
        >
          <main id="dashboard-main" tabIndex={-1}>
            <div className="inner">{children}</div>
          </main>
        </RoleProvider>
      </div>
      <TabBar role={role} />
    </div>
  );
}
