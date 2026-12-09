"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  FileCheck2,
  FileSignature,
  Globe,
  Kanban,
  Languages,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Terminal,
  Users,
  X,
} from "lucide-react";
import type { CompanyMembership, CompanyRole, SessionUser } from "@/types/domain";
import { useApp } from "@/components/providers/AppProviders";
import { isAdmin, isHrOrAdmin, isRecruitingStaff } from "@/lib/auth/permissions";

interface NavItem {
  href: string;
  key: keyof ReturnType<typeof useApp>["t"]["nav"];
  icon: React.ComponentType<{ className?: string }>;
  visible: (role: CompanyRole) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", key: "dashboard", icon: LayoutDashboard, visible: () => true },
  { href: "/jobs", key: "jobs", icon: Briefcase, visible: () => true },
  { href: "/candidates", key: "candidates", icon: Users, visible: () => true },
  { href: "/applications", key: "applications", icon: Kanban, visible: () => true },
  { href: "/shortlist", key: "shortlist", icon: ListChecks, visible: isRecruitingStaff },
  { href: "/interviews", key: "interviews", icon: Calendar, visible: () => true },
  { href: "/decisions", key: "decisions", icon: Scale, visible: isHrOrAdmin },
  { href: "/offers", key: "offers", icon: FileSignature, visible: isHrOrAdmin },
  { href: "/background-checks", key: "backgroundChecks", icon: ShieldCheck, visible: isRecruitingStaff },
  { href: "/ready-to-hire", key: "readyToHire", icon: CheckCircle2, visible: isHrOrAdmin },
  { href: "/notifications", key: "notifications", icon: Bell, visible: () => true },
  { href: "/reports", key: "reports", icon: BarChart3, visible: isHrOrAdmin },
  { href: "/settings", key: "settings", icon: Settings, visible: () => true },
  { href: "/diagnostics", key: "diagnostics", icon: Terminal, visible: isAdmin },
];

export function AppShell({
  user,
  companies,
  activeCompany,
  children,
}: {
  user: SessionUser;
  companies: CompanyMembership[];
  activeCompany: CompanyMembership;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, t, toggleLocale, theme, toggleTheme, pushToast } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    jobs: Array<{ id: string; title: string; status: string }>;
    candidates: Array<{ id: string; full_name: string; email: string | null }>;
    applications: Array<{
      application_id: string;
      candidate_name: string;
      job_title: string;
      stage: string;
    }>;
  } | null>(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          setSearchResults(await res.json());
        }
      } catch {
        // ignore transient search errors
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  async function handleCompanySwitch(companyId: string) {
    if (companyId === activeCompany.id) return;
    setSwitching(true);
    try {
      const res = await fetch("/api/auth/switch-company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company_id: companyId }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        pushToast({
          tone: "error",
          title: "Company switch failed",
          description: d.message || "Unable to switch company",
        });
        return;
      }
      pushToast({
        tone: "success",
        title: "Active company updated",
        description: "Reloading tenant-scoped records…",
      });
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.visible(activeCompany.role));

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-navy-950">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 start-0 z-50 flex w-64 flex-col bg-navy-900 text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full lg:rtl:translate-x-0"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-navy-800 px-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-teal-600 font-bold text-navy-950 shadow">
              SH
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-white">
                {t.brand}
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-teal-300">
                Recruitment SaaS
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Company Switcher */}
        <div className="border-b border-navy-800 p-3">
          <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            <Building2 className="h-3.5 w-3.5 text-teal-400" />
            Active Company
          </label>
          <select
            aria-label="Switch active company"
            value={activeCompany.id}
            disabled={switching}
            onChange={(e) => handleCompanySwitch(e.target.value)}
            className="w-full rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-2 text-xs font-medium text-white focus:border-teal-400 focus:outline-none"
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({t.roles[c.role]})
              </option>
            ))}
          </select>
          <p className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Role:</span>
            <span className="rounded bg-teal-500/20 px-1.5 py-0.5 font-medium text-teal-300">
              {t.roles[activeCompany.role]}
            </span>
          </p>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="Main navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-teal-600/20 text-teal-300 ring-1 ring-teal-500/30"
                    : "text-slate-300 hover:bg-navy-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.nav[item.key]}</span>
              </Link>
            );
          })}

          <div className="my-3 border-t border-navy-800 pt-3">
            <Link
              href="/careers"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-navy-800 hover:text-white"
            >
              <Globe className="h-4 w-4 shrink-0 text-teal-400" />
              <span>{t.nav.careers}</span>
            </Link>
            <Link
              href="/health"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-navy-800 hover:text-white"
            >
              <Activity className="h-4 w-4 shrink-0 text-teal-400" />
              <span>{t.nav.health}</span>
            </Link>
          </div>
        </nav>

        {/* User Footer */}
        <div className="border-t border-navy-800 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                {user.fullName || user.email}
              </p>
              <p className="truncate text-[11px] text-slate-400">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-navy-800 hover:text-rose-300"
              title={t.common.signOut}
              aria-label={t.common.signOut}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-navy-800 dark:bg-navy-900/90 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300">
              <FileCheck2 className="h-3.5 w-3.5" />
              {t.stagingBadge}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Company-Scoped Search */}
            <div className="relative">
              <div className="flex items-center">
                <Search className="pointer-events-none absolute start-3 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={t.common.searchPlaceholder}
                  className="w-44 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pe-3 ps-9 text-xs text-navy-900 placeholder:text-slate-400 focus:w-64 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-navy-700 dark:bg-navy-950 dark:text-slate-100 sm:w-64"
                />
              </div>

              {searchOpen && searchResults && (
                <div className="card-surface absolute end-0 top-11 z-50 w-80 p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                    <span>Scoped to {activeCompany.name}</span>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {searchResults.jobs.length === 0 &&
                  searchResults.candidates.length === 0 &&
                  searchResults.applications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">
                      No matching records.
                    </p>
                  ) : (
                    <div className="max-h-72 space-y-3 overflow-y-auto text-xs">
                      {searchResults.jobs.length > 0 && (
                        <div>
                          <p className="mb-1 font-semibold uppercase text-slate-400">
                            Jobs
                          </p>
                          {searchResults.jobs.map((j) => (
                            <Link
                              key={j.id}
                              href={`/jobs/${j.id}`}
                              onClick={() => setSearchOpen(false)}
                              className="block rounded px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-navy-800"
                            >
                              <span className="font-medium">{j.title}</span>
                              <span className="ms-2 text-[10px] text-slate-500">
                                {j.status}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                      {searchResults.candidates.length > 0 && (
                        <div>
                          <p className="mb-1 font-semibold uppercase text-slate-400">
                            Candidates
                          </p>
                          {searchResults.candidates.map((c) => (
                            <Link
                              key={c.id}
                              href={`/candidates/${c.id}`}
                              onClick={() => setSearchOpen(false)}
                              className="block rounded px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-navy-800"
                            >
                              <span className="font-medium">{c.full_name}</span>
                              {c.email && (
                                <span className="block text-[10px] text-slate-500">
                                  {c.email}
                                </span>
                              )}
                            </Link>
                          ))}
                        </div>
                      )}
                      {searchResults.applications.length > 0 && (
                        <div>
                          <p className="mb-1 font-semibold uppercase text-slate-400">
                            Applications
                          </p>
                          {searchResults.applications.map((a) => (
                            <Link
                              key={a.application_id}
                              href={`/applications/${a.application_id}`}
                              onClick={() => setSearchOpen(false)}
                              className="block rounded px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-navy-800"
                            >
                              <span className="font-medium">{a.candidate_name}</span>
                              <span className="block text-[10px] text-slate-500">
                                {a.job_title} · {a.stage}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleLocale}
              className="btn-secondary px-2.5 py-1.5 text-xs"
              title="Switch English / Arabic"
            >
              <Languages className="h-4 w-4" />
              <span>{locale === "en" ? "العربية" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="btn-secondary p-2"
              aria-label="Toggle light/dark mode"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-navy-700" />
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
