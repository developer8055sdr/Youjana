import type { ReactNode } from "react";
import { AccessGate } from "@/components/auth/access-gate";
import { AppShell } from "@/components/layout/app-shell";

export const instant = false;

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AccessGate>
      <AppShell>{children}</AppShell>
    </AccessGate>
  );
}