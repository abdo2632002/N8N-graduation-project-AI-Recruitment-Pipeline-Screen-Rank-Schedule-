"use client";

import React from "react";
import Link from "next/link";
import { Activity, Briefcase, Languages, LogIn, Moon, Plus, Sun } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export function PublicHeader() {
  const { locale, t, toggleLocale, theme, toggleTheme } = useApp();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-navy-800 dark:bg-navy-900/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-navy-800 to-teal-600 text-sm font-bold text-white shadow">
              SH
            </div>
            <span className="text-base font-bold text-navy-900 dark:text-white">
              {t.brand}
            </span>
          </Link>
          <span className="hidden rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300 sm:inline-flex">
            {t.stagingBadge}
          </span>
        </div>

        <nav className="flex items-center gap-2">
          <Link
            href="/careers"
            className="btn-secondary hidden px-3 py-1.5 text-xs sm:inline-flex"
          >
            <Briefcase className="h-3.5 w-3.5 text-teal-600" />
            {t.nav.careers}
          </Link>
          <Link
            href="/health"
            className="btn-secondary hidden px-3 py-1.5 text-xs md:inline-flex"
          >
            <Activity className="h-3.5 w-3.5 text-teal-600" />
            {t.nav.health}
          </Link>
          <button
            type="button"
            onClick={toggleLocale}
            className="btn-secondary px-2.5 py-1.5 text-xs"
            title="Switch Language"
          >
            <Languages className="h-3.5 w-3.5" />
            {locale === "en" ? "العربية" : "EN"}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-secondary p-2"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
          <Link href="/company/new" className="btn-secondary px-3.5 py-1.5 text-xs hidden sm:inline-flex">
            <Plus className="h-3.5 w-3.5" />
            {t.common.startCompany}
          </Link>
          <Link href="/login" className="btn-primary px-3.5 py-1.5 text-xs">
            <LogIn className="h-3.5 w-3.5" />
            {t.common.signIn}
          </Link>
        </nav>
      </div>
    </header>
  );
}
