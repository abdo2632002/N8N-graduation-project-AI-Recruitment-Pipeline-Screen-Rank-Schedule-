"use client";

import React, { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, Shield, X, ChevronRight, Loader2 } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useApp } from "@/components/providers/AppProviders";

function CompanyFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t, pushToast } = useApp();
  const dir = locale === "ar" ? "rtl" : "ltr";
  
  const isPostLogin = searchParams.get("post_login") === "true";

  const [adminFullName, setAdminFullName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [employeeCount, setEmployeeCount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"form" | "success">("form");
  const [newCompanyId, setNewCompanyId] = useState<string | null>(null);
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const [requestId] = useState<string>(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  );

  // Know whether a session exists, so the admin account fields can be required
  // for a visitor who is not signed in. This never gates the page: /company/new
  // must work for a completely signed-out visitor.
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch("/api/auth/me");
        setSignedIn(res.ok);
      } catch {
        setSignedIn(false);
      }
    };
    checkAuth();

    if (isPostLogin) {
      setShowSignInPrompt(true);
      setTimeout(() => setShowSignInPrompt(false), 5000);
    }
  }, [isPostLogin]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const res = await fetch("/api/company/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: companyName.trim(),
          employeeCount: employeeCount ? parseInt(employeeCount, 10) : null,
          requestId,
          admin:
            adminEmail.trim() && adminPassword
              ? {
                  fullName: adminFullName.trim() || adminEmail.trim(),
                  email: adminEmail.trim(),
                  password: adminPassword,
                }
              : undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        setError(data.message || "Failed to create company");
        return;
      }

      setNewCompanyId(data.companyId);
      setStep("success");
      
      pushToast({
        tone: "success",
        title: t.common.save,
        description: `${t.common.startCompany} "${companyName}" ${locale === "ar" ? "تم بنجاح" : "created successfully"}`,
      });
      
      // Auto-redirect after short delay
      setTimeout(() => {
        router.push(data.redirectTo || "/dashboard");
        router.refresh();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setBusy(false);
    }
  }

  function handleGoToDashboard() {
    if (newCompanyId) {
      router.push(`/dashboard?company=${newCompanyId}`);
      router.refresh();
    } else {
      router.push("/dashboard");
      router.refresh();
    }
  }

  return (
    <div dir={dir} lang={locale}>
      <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
        <PublicHeader />
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          {/* Back link */}
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-teal-600 hover:underline"
          >
            <ChevronRight className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
            {locale === "ar" ? "العودة للرئيسية" : "Back to Home"}
          </Link>

          {showSignInPrompt && (
            <div
              className="mb-6 rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
              role="status"
            >
              {locale === "ar"
                ? "تم تسجيل الدخول بنجاح. يمكنك الآن إنشاء شركتك الجديدة."
                : "Signed in successfully. You can now create your new company."}
            </div>
          )}

          {step === "form" ? (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="card-surface p-6 sm:p-8">
                <div className="mb-6">
                  <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                    <Building2 className="h-3.5 w-3.5" />
                    {t.common.startCompany}
                  </div>
                  <h1 className="mt-3 text-2xl font-bold text-navy-900 dark:text-white">
                    {locale === "ar" ? "إنشاء شركة جديدة" : "Create a New Company"}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {locale === "ar"
                      ? "أدخل معلومات الشركة الأساسية. سيتم تعيينك كمدير للشركة تلقائياً."
                      : "Enter basic company information. You will be assigned as Company Admin automatically."}
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                  >
                    <X className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Admin Account Section */}
                <fieldset className="mb-6 space-y-4 rounded-xl border border-slate-200 p-4 dark:border-navy-800">
                  <legend className="flex items-center gap-2 px-1 text-base font-semibold text-navy-900 dark:text-white">
                    <Shield className="h-5 w-5 text-teal-600" />
                    {locale === "ar" ? "حساب مدير الشركة" : "Your Admin Account"}
                  </legend>
                  <p className="text-xs text-slate-500">
                    {locale === "ar"
                      ? "إذا لم تكن مسجلاً الدخول، أدخل بريدك وكلمة المرور وسننشئ حسابك ونسجّل دخولك مباشرة. إذا كنت مسجلاً الدخول بالفعل فاتركها فارغة."
                      : "If you are not signed in, enter your email and a password: we create your account, make you Company Admin, and sign you in. If you are already signed in, leave these empty."}
                  </p>
                  <div>
                    <label
                      htmlFor="adminFullName"
                      className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
                    >
                      {locale === "ar" ? "اسمك الكامل" : "Your Full Name"}
                    </label>
                    <input
                      id="adminFullName"
                      type="text"
                      maxLength={100}
                      value={adminFullName}
                      onChange={(e) => setAdminFullName(e.target.value)}
                      placeholder={locale === "ar" ? "مثال: محمد أحمد" : "e.g., Mona Adel"}
                      className="input-base"
                      autoComplete="name"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="adminEmail"
                        className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
                      >
                        {locale === "ar" ? "بريدك الإلكتروني" : "Your Email"}
                      </label>
                      <input
                        id="adminEmail"
                        type="email"
                        maxLength={254}
                        required={!signedIn}
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="you@company.test"
                        className="input-base"
                        autoComplete="email"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="adminPassword"
                        className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
                      >
                        {locale === "ar" ? "كلمة المرور (٨ أحرف على الأقل)" : "Password (min 8 chars)"}
                      </label>
                      <input
                        id="adminPassword"
                        type="password"
                        minLength={8}
                        maxLength={72}
                        required={!signedIn}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder={locale === "ar" ? "كلمة مرور للدخول لاحقاً" : "Password you will use to sign in"}
                        className="input-base"
                        autoComplete="new-password"
                      />
                    </div>
                  </div>
                </fieldset>

                {/* Company Info Section */}
                <fieldset className="space-y-4">
                  <legend className="flex items-center gap-2 text-base font-semibold text-navy-900 dark:text-white">
                    <Building2 className="h-5 w-5 text-teal-600" />
                    {locale === "ar" ? "معلومات الشركة" : "Company Information"}
                  </legend>

                  <div>
                    <label
                      htmlFor="companyName"
                      className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
                    >
                      {locale === "ar" ? "اسم الشركة *" : "Company Name *"}
                    </label>
                    <input
                      id="companyName"
                      type="text"
                      required
                      maxLength={120}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder={locale === "ar" ? "مثال: شركة التقنية الحديثة" : "e.g., Modern Tech Solutions"}
                      className="input-base"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="employeeCount"
                      className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
                    >
                      {locale === "ar" ? "عدد الموظفين" : "Employee Count"}
                    </label>
                    <input
                      id="employeeCount"
                      type="number"
                      min="1"
                      max="1000000"
                      value={employeeCount}
                      onChange={(e) => setEmployeeCount(e.target.value)}
                      placeholder={locale === "ar" ? "مثال: 50" : "e.g., 50"}
                      className="input-base"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      {locale === "ar"
                        ? "اختياري. سيساعدنا هذا في تخصيص التجربة لشركتك."
                        : "Optional. Helps us tailor the experience for your company size."}
                    </p>
                  </div>
                </fieldset>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary w-full py-3 text-base"
                >
                  {busy
                    ? locale === "ar"
                      ? "جاري إنشاء الشركة..."
                      : "Creating company..."
                    : locale === "ar"
                    ? "إنشاء الشركة"
                    : "Create Company"}
                  {!busy && (
                    <ChevronRight
                      className={`h-4 w-4 ml-2 ${dir === "rtl" ? "rotate-180" : ""}`}
                    />
                  )}
                </button>

                <p className="text-center text-xs text-slate-500">
                  {locale === "ar"
                    ? "بإنشاء الشركة، فإنك توافق على شروط الخدمة وسياسة الخصوصية."
                    : "By creating a company, you agree to the Terms of Service and Privacy Policy."}
                </p>
              </div>
            </form>
          ) : (
            /* Success State */
            <div className="card-surface p-8 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40">
                <Shield className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h2 className="text-2xl font-bold text-navy-900 dark:text-white">
                {locale === "ar" ? "تم إنشاء الشركة بنجاح!" : "Company Created Successfully!"}
              </h2>
              <p className="mt-2 text-slate-600 dark:text-slate-400">
                {locale === "ar"
                  ? `تم إنشاء "${companyName}" وتعيينك كمدير للشركة.`
                  : `"${companyName}" has been created and you've been assigned as Company Admin.`}
              </p>
              {newCompanyId && (
                <p className="mt-1 text-xs font-mono text-slate-500">
                  Company ID: {newCompanyId}
                </p>
              )}
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  onClick={handleGoToDashboard}
                  className="btn-primary px-6 py-2.5"
                >
                  {locale === "ar" ? "الذهاب للوحة التحكم" : "Go to Dashboard"}
                  <ChevronRight className={`h-4 w-4 ml-2 ${dir === "rtl" ? "rotate-180" : ""}`} />
                </button>
                <Link href="/" className="btn-secondary px-6 py-2.5">
                  {locale === "ar" ? "العودة للرئيسية" : "Back to Home"}
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LoadingFallback() {
  const { locale } = useApp();
  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
      <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
        <PublicHeader />
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="card-surface p-8 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-teal-600" />
            <p className="mt-4 text-slate-600 dark:text-slate-400">
              {locale === "ar" ? "جاري التحميل..." : "Loading..."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewCompanyPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <CompanyFormContent />
    </Suspense>
  );
}
