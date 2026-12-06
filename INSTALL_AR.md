# دليل التثبيت والتشغيل المحلي على Windows — SmartHire AI

هذا الدليل مخصص لتشغيل نفس نسخة تطبيق **SmartHire AI** محلياً على أي جهاز Windows بدون الحاجة لـ Antigravity أو Gemini أو خبرة برمجية مسبقة.

> **ملاحظة مهمة:** التثبيت المحلي لا يعدّل قاعدة البيانات ولا يعيد استيراد Workflows في n8n. الاتصال بالإنترنت مطلوب فقط لتثبيت المكتبات والتواصل مع خدمات Staging القائمة (Supabase و n8n).

---

## المتطلبات المسبقة

1. **Node.js (الإصدار الموصى به: Node.js 22 LTS — الحد الأدنى `>= 20.18.0`)**
   - التحميل الرسمي: https://nodejs.org/
   - للتأكد في PowerShell:
     ```powershell
     node -v
     npm.cmd -v
     ```
2. **شهادة Supabase SSL الرسمية (`prod-ca-2021.crt`)**
   - تُحمّل من لوحة Supabase: `Project Settings -> Database -> SSL Configuration -> Download Certificate`.
   - احفظها بجانب ملف `package.json` باسم `prod-ca-2021.crt`.
   - **ممنوع تعطيل التحقق من شهادة TLS (`rejectUnauthorized`) كحل بديل.**
3. **القيم السرية المصرح بها من قائد المشروع** (تُرسل بشكل خاص خارج ZIP و GitHub).

---

## خطوات التثبيت والتشغيل (3 خطوات)

### الخطوة 1: فك الضغط (أو الاستنساخ من GitHub)
- فك ضغط ملف `SmartHire_AI_Local_Setup.zip` في مجلد مثل:
  `C:\SmartHire_AI_Local_Setup` (يعمل أيضاً داخل مسارات تحتوي مسافات).

### الخطوة 2: تشغيل سكربت التثبيت وضبط الإعدادات
1. انقر مرتين على **`INSTALL_WINDOWS.cmd`** (أو في PowerShell شغّل `npm.cmd ci`).
   - سيتحقق السكربت من إصدار Node.js، ويثبّت المكتبات الدقيقة من `package-lock.json`، وينشئ `.env.local` فقط إذا لم يكن موجوداً (لن يمسح إعداداتك السابقة).
2. افتح ملف **`.env.local`** ببرنامج Notepad وعدّل القيم المطلوبة:
   - `DATABASE_URL`: رابط pooler لـ `n8n_worker.ozmdftyonxydqdzbcawx` مع كلمة المرور بترميز URL-encoded.
   - `PG_CA_FILE=./prod-ca-2021.crt` (وتأكد من وجود الشهادة في المجلد).
   - `N8N_WEBHOOK_BASE`: رابط webhooks المنشورة (ينتهي بـ `/webhook` وليس `/webhook-test`).
   - `N8N_INTERNAL_HEADER_NAME` و `N8N_INTERNAL_KEY` (مطابقان لـ n8n).
   - `N8N_PORTAL_HEADER_NAME` و `N8N_PORTAL_KEY` (مطابقان لـ n8n لكي يعمل التقديم WF-02).
   - اترك `ENABLE_INTERNAL_TESTS=false` حتى تتأكد من توجيه البريد والتقويم لحساب الاختبار `smart.hire.ai.test@gmail.com`.

### الخطوة 3: تشغيل التطبيق
1. أوقف أي نسخة قديمة من Test Console تعمل على المنفذ `3000` (اضغط `Ctrl+C` في نافذتها).
2. انقر مرتين على **`START_WINDOWS.cmd`**.
3. افتح المتصفح على:
   - التطبيق: `http://localhost:3000` (أو `http://127.0.0.1:3000`)
   - فحص الإعدادات: `http://localhost:3000/health`
   - بوابة الوظائف العامة: `http://localhost:3000/careers`

### الإيقاف وإعادة التشغيل والتحقق من البناء
- **الإيقاف:** اضغط `Ctrl+C` داخل نافذة التشغيل.
- **إعادة التشغيل بعد تعديل `.env.local`:** أوقف السيرفر ثم شغّل `START_WINDOWS.cmd` مجدداً.
- **فحص الجودة والبناء (`lint + typecheck + test + build`):** شغّل `BUILD_WINDOWS.cmd`.
- **التشغيل المحلي بوضع الإنتاج (للتجربة المحلية فقط، ليس نشراً عاماً):** بعد `BUILD_WINDOWS.cmd` شغّل `START_PRODUCTION_WINDOWS.cmd`.

---

## الأوامر اليدوية البديلة (PowerShell)

> في Windows PowerShell استخدم دائماً **`npm.cmd`** بدلاً من `npm` لتفادي قيود Execution Policy دون الحاجة لتغيير سياسة النظام.

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd run dev
```

---

## استكشاف الأخطاء وإصلاحها (Troubleshooting)

| المشكلة / الخطأ | السبب والحل |
|---|---|
| `npm.ps1 cannot be loaded because running scripts is disabled` | استخدم `npm.cmd` بدلاً من `npm` (مثل `npm.cmd ci` و `npm.cmd run dev`) أو استخدم ملفات `.cmd` الجاهزة. |
| `Port 3000 is already in use` / `EADDRINUSE` | يوجد سيرفر آخر (غالباً Test Console القديمة) يعمل على 3000. أوقفه بـ `Ctrl+C` أو افحص بـ `netstat -ano \| findstr :3000`. |
| `SELF_SIGNED_CERT_IN_CHAIN` أو `MISSING_CA_CERT` | ملف `prod-ca-2021.crt` غير موجود أو مسار `PG_CA_FILE` خاطئ. حمّل الشهادة الرسمية من Supabase وضعها في مجلد التطبيق. لا تعطّل TLS أبداً. |
| `DATABASE_READ_FAILED (28P01)` | كلمة مرور قاعدة البيانات غير صحيحة أو تحتوي رموزاً خاصة غير مرمّزة بـ URL encoding (مثل `@` -> `%40`، `#` -> `%23`). |
| خطأ `MISSING_PORTAL_AUTH` أو فشل WF-02 (403/503) | تأكد من تعبئة `N8N_PORTAL_HEADER_NAME` و `N8N_PORTAL_KEY` بنفس القيمة المضبوطة في Credential داخل n8n. |
| خطأ `INTERNAL_TESTS_DISABLED` | المتغير `ENABLE_INTERNAL_TESTS` مضبوط على `false` افتراضياً للحماية. غيّره إلى `true` فقط بعد التأكد من إعادة توجيه البريد والتقويم. |
| `HTTP 401` / انتهاء الجلسة | أعد تسجيل الدخول من `/login` (التطبيق يجدد الجلسة تلقائياً ولا يتطلب نسخ JWT). |
| `HTTP 403` / `FORBIDDEN` أو `SELF_APPROVAL` | دور حسابك في `operational.company_members` لا يسمح بالإجراء، أو تحاول اعتماد طلب/عرض أنشأته بنفسك. |
| `HTTP 404` من n8n (`WEBHOOK_NOT_FOUND`) | تأكد أن الـ Workflow منشور (Active/Published) في n8n وأن `N8N_WEBHOOK_BASE` ينتهي بـ `/webhook`. |
| `HTTP 422` (`OVER_BUDGET`, `INVALID_INPUT`, `JOB_NOT_OPEN`) | تحقق من سقف الميزانية والعملة وصيغة التواريخ والأعداد الصحيحة للـ `headcount` ودرجات التقييم. |
| `HTTP 500` أو `502` / `HTML_UPSTREAM_RESPONSE` | n8n أو ngrok غير مشغّل أو النفق منقطع. شغّل n8n و ngrok ثم تحقق من `/health`. |
| نتيجة غير متزامنة (`Accepted Async / Pending`) | المسارات الداخلية مثل WF-03/WF-05/WF-09/WF-13 ترد بـ 200 فوراً قبل انتهاء التنفيذ. اضغط **Refresh DB State** وتابع شاشة **Staging Diagnostics** و n8n Executions. |
