"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { dictionaries, type Dictionary, type Locale } from "@/lib/i18n/translations";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";

type Theme = "light" | "dark";

interface ToastItem {
  id: string;
  tone: "success" | "warning" | "error" | "info";
  title: string;
  description?: string;
}

interface AppContextValue {
  locale: Locale;
  dir: "ltr" | "rtl";
  t: Dictionary;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
  theme: Theme;
  toggleTheme: () => void;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [theme, setTheme] = useState<Theme>("light");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const savedLoc = localStorage.getItem("smarthire_locale");
    if (savedLoc === "ar" || savedLoc === "en") {
      setLocaleState(savedLoc);
    }
    const savedTheme = localStorage.getItem("smarthire_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setTheme("dark");
    }
  }, []);

  useEffect(() => {
    const dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    localStorage.setItem("smarthire_locale", locale);
  }, [locale]);

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("smarthire_theme", theme);
  }, [theme]);

  const setLocale = useCallback((loc: Locale) => setLocaleState(loc), []);
  const toggleLocale = useCallback(
    () => setLocaleState((prev) => (prev === "en" ? "ar" : "en")),
    []
  );
  const toggleTheme = useCallback(
    () => setTheme((prev) => (prev === "light" ? "dark" : "light")),
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
      setTimeout(() => dismissToast(id), 6500);
    },
    [dismissToast]
  );

  return (
    <AppContext.Provider
      value={{
        locale,
        dir: locale === "ar" ? "rtl" : "ltr",
        t: dictionaries[locale],
        setLocale,
        toggleLocale,
        theme,
        toggleTheme,
        pushToast,
      }}
    >
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur ${
              item.tone === "success"
                ? "border-emerald-200 bg-emerald-50/95 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/95 dark:text-emerald-100"
                : item.tone === "warning"
                ? "border-amber-200 bg-amber-50/95 text-amber-950 dark:border-amber-800 dark:bg-amber-950/95 dark:text-amber-100"
                : item.tone === "error"
                ? "border-rose-200 bg-rose-50/95 text-rose-950 dark:border-rose-800 dark:bg-rose-950/95 dark:text-rose-100"
                : "border-slate-200 bg-white/95 text-navy-900 dark:border-navy-700 dark:bg-navy-900/95 dark:text-slate-100"
            }`}
          >
            {item.tone === "success" && (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            {item.tone === "warning" && (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            {item.tone === "error" && (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            {item.tone === "info" && (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-teal-600 dark:text-teal-400" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-xs opacity-90">{item.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProviders");
  }
  return ctx;
}
