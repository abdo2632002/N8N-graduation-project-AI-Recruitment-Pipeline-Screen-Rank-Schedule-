# دليل إعداد بيانات الاعتماد والمفاتيح — SmartHire AI (`CREDENTIAL_SETUP_AR.md`)

**الإصدار:** `0.2.0-staging` · **تاريخ التحديث:** `2026-12-07`  
**قاعدة أمان صارمة:** هذا الدليل لا يحتوي على أي كلمات مرور أو مفاتيح سرية فعلية. لا ترفع ملف `.env.local` أو شهادة `prod-ca-2021.crt` إلى GitHub أو داخل ملفات ZIP أبدًا.

---

## أولًا: حل مشكلة `HTTP 403` الحالية (`__n8n_BLANK_VALUE_...`) فورًا

### سبب المشكلة الفعلي (تم التحقق منه)
عند فتح بيانات الاعتماد **`SmartHire Internal Auth`** داخل واجهة n8n، لا يُرسل n8n القيمة السرية الحقيقية إلى المتصفح، بل يعرض مكانها سلسلة تمويه داخلية طولها 54 حرفًا تبدأ بـ:
`__n8n_BLANK_VALUE_...`

نسخ هذه القيمة المموّهة إلى `frontend/.env.local` يؤدي إلى رفض n8n لجميع الطلبات برسالة:
`HTTP 403 Authorization data is wrong!`
(وتظهر في واجهة التقديم `/careers/[postingId]` كرسالة `Submission Failed (HTTP 403)`).

### خطوات الإصلاح النهائي (اختر الخيار أ أو الخيار ب)

#### الخيار (أ): إذا كانت القيمة النصية الأصلية للمفتاح محفوظة لديك
1. افتح الملف `D:\front end smart hire\frontend\.env.local`.
2. ضع القيمة النصية الحقيقية (بدون علامات تنصيص وبدون مسافات) في الحقلين معًا:
   ```env
   N8N_INTERNAL_HEADER_NAME=X-SmartHire-Internal-Key
   N8N_INTERNAL_KEY=PUT_REAL_PLAIN_TEXT_SECRET_HERE
   N8N_PORTAL_HEADER_NAME=X-SmartHire-Internal-Key
   N8N_PORTAL_KEY=PUT_REAL_PLAIN_TEXT_SECRET_HERE
   ```
3. أعد تشغيل سيرفر الواجهة الأمامية (`Ctrl+C` ثم تشغيل من جديد) لأن Next.js يقرأ `.env.local` عند بدء التشغيل.

#### الخيار (ب): إذا لم تكن القيمة الأصلية معروفة (إسناد مفتاح جديد مصرّح به)
بما أن جميع الـ 13 مسارًا في n8n (`WF-02` + الـ 12 مسارًا داخليًا) مرتبطة بنفس سجل الاعتماد الواحد **`SmartHire Internal Auth`** (`ID: HcjtRnmNFIDqSUbX`)، فإن تحديث قيمته في شاشة Credentials يطبّقه تلقائيًا على كل الـ Workflows دفعة واحدة دون تعديل أي Workflow:

1. ولّد مفتاحًا عشوائيًا قويًا في PowerShell (على جهازك محليًا فقط):
   ```powershell
   -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 40 | ForEach-Object {[char]$_})
   ```
2. انسخ النص الناتج في الحافظة (واحتفظ به في مدير كلمات المرور الخاص بك).
3. افتح n8n في المتصفح (`https://dinner-coexist-devourer.ngrok-free.dev/home/credentials`).
4. افتح **`SmartHire Internal Auth`** (النوع: `Header Auth`).
5. تأكد أن حقل **Name** هو بالضبط:
   `X-SmartHire-Internal-Key`
6. امسح محتوى حقل **Value** بالكامل، والصق المفتاح الجديد الذي ولّدته، ثم اضغط **Save**.
7. افتح `D:\front end smart hire\frontend\.env.local` والصق **نفس المفتاح بالضبط** في الحقلين:
   ```env
   N8N_INTERNAL_HEADER_NAME=X-SmartHire-Internal-Key
   N8N_INTERNAL_KEY=<نفس المفتاح الجديد>
   N8N_PORTAL_HEADER_NAME=X-SmartHire-Internal-Key
   N8N_PORTAL_KEY=<نفس المفتاح الجديد>
   ```
8. (اختياري وموصى به أثناء الاختبار اليدوي الشامل): اضبط `ENABLE_INTERNAL_TESTS=true` إذا رغبت في تشغيل أزرار الفحص/الجدولة/تسليم العرض يدويًا من واجهة الموظفين بالإضافة إلى التسلسل التلقائي داخل n8n.
9. أعد تشغيل تطبيق الواجهة الأمامية على المنفذ `3005`.

---

## ثانيًا: إعداد جميع الخدمات التسع بالتفصيل

### 1. Supabase (Auth + Storage)
- **في `frontend/.env.local`:**
  - `NEXT_PUBLIC_SUPABASE_URL=https://ozmdftyonxydqdzbcawx.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<مفتاح Publishable العام للمشروع>` (آمن للمتصفح).
  - `SUPABASE_SERVICE_ROLE_KEY=` *(اختياري — خادم فقط)*: اتركه فارغًا في الوضع العادي، أو ضع مفتاح `service_role` من `Supabase Dashboard -> Project Settings -> API` إذا أردت تفعيل تنزيل ملفات السير الذاتية والمستندات الخاصة عبر `/api/documents/[id]/download`. **لا تضع بادئة `NEXT_PUBLIC_` عليه أبدًا.**
- **في n8n:**
  - بيانات الاعتماد الحالية: **`SmartHire Supabase`** (`ID: tucevQyPPWwne04P`، النوع: `Supabase API`)، وتُستخدم لرفع وتنزيل ملفات Storage (`cvs`, `offers`, `docs`) في `WF-02` و`WF-03` و`WF-09` و`WF-10`.
  - عقد التحقق من الجلسة (`A JWT`, `B JWT`, `C JWT`, `M JWT`) تستدعي `GET https://ozmdftyonxydqdzbcawx.supabase.co/auth/v1/user` مع تمرير ترويسة `Authorization` القادمة من المستخدم وترويسة `apikey` العامة (`role: "anon"`).

---

### 2. اتصال PostgreSQL (`DATABASE_URL`)
- **في `frontend/.env.local`:**
  ```env
  DATABASE_URL=postgresql://n8n_worker.ozmdftyonxydqdzbcawx:<URL_ENCODED_PASSWORD>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
  ```
  - **ملاحظة مهمة:** إذا كانت كلمة المرور تحتوي على رموز خاصة (`@`, `#`, `:`, `/`, `%`, `?`) فيجب ترميزها بصيغة URL-encoding (مثل `@` ← `%40`).
  - يستخدم الخادم مكتبة `pg` لقراءة المخططات الخاصة (`operational`, `reporting`, `analytics`, `automation`) لأن هذه المخططات غير معروضة عبر PostgREST لأسباب أمنية.
- **في n8n:**
  - بيانات الاعتماد الحالية: **`SmartHire Postgres`** (`ID: Tjf9GCIP0dlgxiAQ`، النوع: `Postgres`) وتعمل بصلاحيات `n8n_worker` مع SSL مفعّل.

---

### 3. شهادة جذر قاعدة البيانات الموثوقة (`CA Certificate`)
- **الملف المطلوب:** `prod-ca-2021.crt` (شهادة جذر Supabase الرسمية).
- **المكان الصحيح:** `D:\front end smart hire\frontend\prod-ca-2021.crt`.
- **الإعداد في `frontend/.env.local`:**
  ```env
  PG_CA_FILE=./prod-ca-2021.crt
  ```
- **التحقق الأمني:** يفرض الكود في `src/lib/db/pool.ts` الخيار `ssl: { rejectUnauthorized: true, ca }` ولا يقبل تعطيل التحقق من الشهادة. يمكنك التأكد من نجاح الاتصال بفتح `http://localhost:3005/health` ورؤية `Database Connected (TLS)`.

---

### 4. مصادقة n8n الداخلية (`n8n Internal Header Auth`)
- **الاسم في n8n:** `SmartHire Internal Auth` (`ID: HcjtRnmNFIDqSUbX`، النوع: `Header Auth`).
- **اسم الترويسة (Header Name):** `X-SmartHire-Internal-Key`.
- **المسارات المحمية بها (12 مسارًا داخليًا):**
  `wf-03-screen-cv`, `wf-04-prepare`, `wf-05-propose`, `wf-06-request`, `wf-07-prepare`, `wf-08-draft`, `wf-09-deliver`, `wf-10-start`, `wf-11-check`, `wf-12-evaluate`, `wf-13-notify`, `svc-01-transition`.
- **متغيرات `.env.local`:**
  - `N8N_INTERNAL_HEADER_NAME=X-SmartHire-Internal-Key`
  - `N8N_INTERNAL_KEY=<القيمة السرية الحقيقية>`

---

### 5. مصادقة بوابة المرشحين (`n8n Portal Header Auth`)
- **الحقيقة المؤكدة من n8n الحي:** عقدة `WF-02 / A Webhook` (`/webhook/wf-02-candidate-apply`) تستخدم نفس بيانات الاعتماد **`SmartHire Internal Auth`** (`HcjtRnmNFIDqSUbX`) وتفحص الترويسة `X-SmartHire-Internal-Key` (لا توجد بيانات اعتماد منفصلة باسم Portal في n8n الحي).
- **متغيرات `.env.local`:**
  - `N8N_PORTAL_HEADER_NAME=X-SmartHire-Internal-Key`
  - `N8N_PORTAL_KEY=<نفس قيمة N8N_INTERNAL_KEY>`
- إذا قررت مستقبلًا إنشاء Credential منفصل لبوابة التوظيف باسم `X-SmartHire-Portal-Key` على `WF-02 / A Webhook`، غيّر `N8N_PORTAL_HEADER_NAME` و`N8N_PORTAL_KEY` في `.env.local` فقط ليطابقاه.

---

### 6. خدمة الذكاء الاصطناعي المحلية (`FreeLLMAPI`)
- **واجهة الإدارة (المتصفح):** `http://localhost:5173`
- **عنوان الـ API الفعلي:**
  - من نظام Windows المضيف: `http://127.0.0.1:3001`
  - من داخل حاوية Docker الخاصة بـ n8n: `http://host.docker.internal:3001`
- **المسارات المدعومة (تم التحقق منها):**
  - `POST /v1/messages` (متوافق أصليًا مع Anthropic Messages API)
  - `GET /v1/models` (أعاد 54 نموذجًا متاحًا)
  - `POST /v1/chat/completions` (متوافق مع OpenAI)
- **بيانات الاعتماد في n8n:**
  - الاسم: **`SmartHire FreeLLM AI`** (`ID: VxFY1x4af6Eophlx`)
  - النوع: `Anthropic` (`anthropicApi`)
  - `Base URL`: `http://host.docker.internal:3001`
  - `API Key`: مفتاح FreeLLMAPI المولّد من لوحة `http://localhost:5173`
- **النموذج المضبوط حاليًا في `WF-03` و`WF-07`:** `claude-sonnet-4-5` (مع مهلة `120000` مللي ثانية ومحلل JSON مزدوج يدعم استجابات Anthropic وOpenAI).
- **بدائل جاهزة إن واجه المزود المجاني ضغطًا:** `qwen3.6-27b` أو `llama-3.3-70b` أو `gemma-4-31b` (تُعدّل من سطر `const MODEL = "...";` في عقدتي `Prepare AI Input` و`A Prepare AI Input`).

---

### 7. البريد الإلكتروني (`Gmail SMTP`)
- **بيانات الاعتماد في n8n:** **`SmartHire Gmail SMTP`** (`ID: 2P9zLGxsdZY4uSfy`، النوع: `SMTP`).
- **الإعدادات:**
  - Host: `smtp.gmail.com`
  - Port: `465` (SSL/TLS مفعّل)
  - User: `smart.hire.ai.test@gmail.com`
  - Password: Gmail App Password مكوّن من 16 حرفًا (من إعدادات أمان حساب Google مع تفعيل التحقق بخطوتين — لا تضع كلمة مرور الحساب العادية).
- **أمان بيئة الاختبار (Staging):** جميع رسائل `WF-09` و`WF-13` و`WF-14` و`WF-SYS-01` موجّهة حصريًا من وإلى `smart.hire.ai.test@gmail.com` لمنع مراسلة أي أشخاص حقيقيين.

---

### 8. تقويم جوجل (`Google Calendar OAuth2`)
- **بيانات الاعتماد في n8n:** **`Google Calendar account`** (`ID: dfgFYpjtBkFF9OU2`، النوع: `Google Calendar OAuth2 API`).
- **الإعداد في `WF-05`:**
  - التقويم: `primary`
  - المدعوون (Attendees) في بيئة الاختبار: `smart.hire.ai.test@gmail.com` فقط.
- **كيفية إعادة ربط OAuth إذا انتهت صلاحية التوكن (`invalid_grant` / `401`):**
  1. افتح n8n → **Credentials** → **`Google Calendar account`**.
  2. اضغط زر **Sign in with Google**.
  3. اختر حساب الاختبار `smart.hire.ai.test@gmail.com` ووافق على صلاحيات Calendar، ثم احفظ.

---

### 9. مستودع GitHub الخاص (`GitHub CLI & Git`)
- **المستودع الرسمي الخاص:** `https://github.com/abdo2632002/smarthire-ai` (الحساب: `abdo2632002`، الفرع: `main`).
- **التحقق من الجلسة في PowerShell:**
  ```powershell
  gh auth status
  ```
- **إعادة تسجيل الدخول الآمن عبر المتصفح عند الحاجة (دون لصق رموز PAT في المحادثات أو الكود):**
  ```powershell
  gh auth login --hostname github.com --git-protocol https --web
  gh auth setup-git
  ```
- **قواعد النشر الآمن قبل أي `git push`:**
  - راجع `git status` وتأكد من عدم تتبع `.env.local` أو `*.crt` أو `node_modules/` أو `.next/`.
  - شغّل فحص الأسرار للتأكد من خلو الكود والـ Workflows المصدّرة من أي مفاتيح سرية.
