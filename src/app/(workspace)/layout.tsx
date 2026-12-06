import React from "react";
import { requirePageSession } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requirePageSession();

  return (
    <AppShell
      user={session.user}
      companies={session.companies}
      activeCompany={session.activeCompany}
    >
      {children}
    </AppShell>
  );
}
