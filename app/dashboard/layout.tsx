import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { isSaasMode } from "@/lib/app-mode";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardRootLayout({ children }: DashboardLayoutProps) {
  return <DashboardLayout isSaas={isSaasMode()}>{children}</DashboardLayout>;
}
