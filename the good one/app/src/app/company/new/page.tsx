"use client";

import React, { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, Users, Mail, Shield, UserPlus, X, ChevronRight, Lock, Loader2 } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useApp } from "@/components/providers/AppProviders";

interface TeamMember {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

const ROLE_OPTIONS = [
  { value: "hr_manager", label: { en: "HR Manager", ar: "مدير الموارد البشرية" } },
  { value: "recruiter", label: { en: "Recruiter", ar: "مسؤول توظيف" } },
  { value: "company_admin", label: { en: "Company Admin", ar: "مدير الشركة" } },
] as const;

type RoleValue = (typeof ROLE_OPTIONS)[number]["value"];

function CompanyFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t, pushToast } = useApp();
  const dir = locale === "ar" ? "rtl" : "ltr";
  
  const isPostLogin = searchParams.get("post_login") === "true";

  const [companyName, setCompanyName] = useState("");
  const [employeeCount, setEmployeeCount] = useState("");
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"form" | "success" | "auth_required">("form");
  const [newCompanyId, setNewCompanyId] = useState<string | null>(null);
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [requestId] = useState<string>(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  );

  // Check authentication on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          setStep("auth_required");
        }
      } catch {
        setStep("auth_required");
      }
    };
    checkAuth();

    if (isPostLogin) {
      setShowSignInPrompt(true);
      setTimeout(() => setShowSignInPrompt(false), 5000);
    }
  }, [isPostLogin]);

  function addTeamMember() {
    setTeamMembers((prev) => [
      ...prev,
      { id: crypto.randomUUID(), fullName: "", email: "", role: "recruiter" },
    ]);
  }

  function removeTeamMember(id: string) {
    setTeamMembers((prev) => prev.filter((m) => m.id !== id));
  }

  function updateTeamMember(id: string, field: keyof TeamMember, value: string) {
    setTeamMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, [field]: value } : m))
    );
  }

  function handleSignIn() {
    router.push(`/login?redirect=${encodeURIComponent("/company/new")}`);
  }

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
          teamMembers: teamMembers
            .filter(
              (m) => m.fullName.trim() || m.email.trim()
            )
            .map((m) => ({
              fullName: m.fullName.trim(),
              email: m.email.trim().toLowerCase() || null,
              role: m.role as RoleValue,
            })),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        if (res.status === 401) {
          setStep("auth_required");
          return;
        }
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

  // Auth Required State
  if (step === "auth_required") {
    return (
      <div dir={dir} lang={locale}>
        <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
          <PublicHeader />
          <div className="mx-auto max-w-md px-4 py-12 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-teal-600 hover:underline"
            >
              <ChevronRight className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
              {locale === "ar" ? "العودة للرئيسية" : "Back to Home"}
            </Link>

            <div className="card-surface p-8 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/40">
                <Lock className="h-8 w-8 text-amber-600 dark:text-amber-400" />
              </div>
              <h2 className="text-2xl font-bold text-navy-900 dark:text-white">
                {locale === "ar" ? "يتطلب تسجيل الدخول" : "Sign In Required"}
              </h2>
              <p className="mt-2 text-slate-600 dark:text-slate-400">
                {locale === "ar"
                  ? "يجب تسجيل الدخول لإنشاء شركة جديدة. سيتم إعادتك إلى هذه الصفحة بعد تسجيل الدخول."
                  : "You must sign in to create a new company. You'll be redirected back here after signing in."}
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  onClick={handleSignIn}
                  className="btn-primary px-6 py-2.5"
                >
                  <Lock className="h-4 w-4 mr-2" />
                  {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
                </button>
                <Link href="/" className="btn-secondary px-6 py-2.5">
                  {locale === "ar" ? "العودة للرئيسية" : "Back to Home"}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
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
                      ? "أدخل معلومات الشركة الأساسية وأضف أعضاء الفريق الاختياريين. سيتم تعيينك كمدير للشركة تلقائياً."
                      : "Enter basic company information and optionally add team members. You will be assigned as Company Admin automatically."}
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

                {/* Team Members Section */}
                <fieldset className="space-y-4">
                  <div className="flex items-center justify-between">
                    <legend className="flex items-center gap-2 text-base font-semibold text-navy-900 dark:text-white">
                      <Users className="h-5 w-5 text-teal-600" />
                      {locale === "ar" ? "أعضاء الفريق (اختياري)" : "Team Members (Optional)"}
                    </legend>
                    {teamMembers.length < 5 && (
                      <button
                        type="button"
                        onClick={addTeamMember}
                        className="btn-secondary text-xs"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {locale === "ar" ? "إضافة عضو" : "Add Member"}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {locale === "ar"
                      ? "يمكنك إضافة ما يصل إلى 5 أعضاء فريق. ستحفظ كدعوات معلقة في بيئة التجربة دون إرسال رسائل بريد إلكتروني."
                      : "Add up to 5 team members. In staging, these are saved as pending invitations without sending emails."}
                  </p>

                  {teamMembers.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center dark:border-navy-700 dark:bg-navy-800">
                      <Users className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {locale === "ar"
                          ? "لا يوجد أعضاء فريق مضافين بعد"
                          : "No team members added yet"}
                      </p>
                      <button
                        type="button"
                        onClick={addTeamMember}
                        className="mt-2 btn-secondary text-xs"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {locale === "ar" ? "إضافة أول عضو" : "Add First Member"}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {teamMembers.map((member, index) => (
                        <div
                          key={member.id}
                          className="rounded-lg border border-slate-200 bg-white p-4 dark:border-navy-700 dark:bg-navy-800"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-medium text-navy-900 dark:text-white">
                              {locale === "ar" ? "عضو الفريق" : "Team Member"} #{index + 1}
                            </span>
                            {teamMembers.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeTeamMember(member.id)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-navy-700"
                                aria-label={locale === "ar" ? "إزالة العضو" : "Remove member"}
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                          <div className="mt-3 grid gap-3 sm:grid-cols-3">
                            <div>
                              <label
                                htmlFor={`fullName-${member.id}`}
                                className="mb-1.5 block text-xs font-medium text-navy-800 dark:text-slate-200"
                              >
                                {locale === "ar" ? "الاسم الكامل *" : "Full Name *"}
                              </label>
                              <input
                                id={`fullName-${member.id}`}
                                type="text"
                                required
                                maxLength={100}
                                value={member.fullName}
                                onChange={(e) => updateTeamMember(member.id, "fullName", e.target.value)}
                                placeholder={locale === "ar" ? "أحمد محمد" : "Ahmed Mohamed"}
                                className="input-base"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`email-${member.id}`}
                                className="mb-1.5 block text-xs font-medium text-navy-800 dark:text-slate-200"
                              >
                                {locale === "ar" ? "البريد الإلكتروني" : "Email"}
                              </label>
                              <div className="relative">
                                <Mail className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
                                <input
                                  id={`email-${member.id}`}
                                  type="email"
                                  maxLength={254}
                                  value={member.email}
                                  onChange={(e) => updateTeamMember(member.id, "email", e.target.value)}
                                  placeholder={locale === "ar" ? "ahmed@company.com" : "ahmed@company.com"}
                                  className="input-base ps-9"
                                />
                              </div>
                              <p className="mt-1 text-[10px] text-slate-500">
                                {locale === "ar"
                                  ? "اختياري. في التجربة، البريد الوهمي محفوظ كدعوة معلقة."
                                  : "Optional. In staging, fictional emails are saved as pending invitations."}
                              </p>
                            </div>
                            <div>
                              <label
                                htmlFor={`role-${member.id}`}
                                className="mb-1.5 block text-xs font-medium text-navy-800 dark:text-slate-200"
                              >
                                {locale === "ar" ? "الدور *" : "Role *"}
                              </label>
                              <select
                                id={`role-${member.id}`}
                                required
                                value={member.role}
                                onChange={(e) => updateTeamMember(member.id, "role", e.target.value)}
                                className="input-base"
                              >
                                {ROLE_OPTIONS.map((r) => (
                                  <option key={r.value} value={r.value}>
                                    {r.label[locale]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {teamMembers.length >= 5 && (
                    <p className="text-xs text-slate-500 text-center">
                      {locale === "ar"
                        ? "تم الوصول للحد الأقصى (5 أعضاء)"
                        : "Maximum limit reached (5 members)"}
                    </p>
                  )}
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