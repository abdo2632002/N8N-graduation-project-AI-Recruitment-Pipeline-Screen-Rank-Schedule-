# SmartHire AI — وثيقة التسليم الشاملة ونقطة التوقف التطويرية (`SMART_HIRE_FINAL_HANDOVER_AR.md`)

**اسم المشروع:** SmartHire AI — منصة توظيف سحابية متعددة الشركات مدعومة بالذكاء الاصطناعي (مشروع تخرج)  
**الإصدار الحالي:** `0.2.0-staging`  
**تاريخ ووقت نقطة التوقف:** `2026-12-07 04:36+02:00`  
**المستودع الخاص (GitHub):** `https://github.com/abdo2632002/smarthire-ai` (الفرع: `main`)  
**شركة الاختبار المعتمدة حصريًا:** **NovaTech Egypt** (`78ccc173-460a-4014-b0aa-212ce9de2de7`)  
**البريد والتقويم المركزي للاختبار:** `smart.hire.ai.test@gmail.com`

---

## فهرس الوثائق المرتبطة

| الملف | المسار | الغرض |
|---|---|---|
| **وثيقة التسليم الرئيسية (هذا الملف)** | `frontend/SMART_HIRE_FINAL_HANDOVER_AR.md` | المرجع الكامل للمعمارية، الـ 16 workflow، قاعدة البيانات، ونقطة الاستئناف مع ChatGPT |
| **دليل الاختبار اليدوي خطوة بخطوة** | `frontend/MANUAL_TESTING_GUIDE_AR.md` | خطوات اختبار دورة التوظيف الكاملة عبر الواجهة الجديدة فقط |
| **دليل إعداد بيانات الاعتماد وحل 403** | `frontend/CREDENTIAL_SETUP_AR.md` | إعداد جميع الخدمات التسع وحل مشكلة `__n8n_BLANK_VALUE_...` |
| **سجل الأخطاء التفصيلي** | `frontend/ERROR_TRACKER.md` | جميع الأخطاء المكتشفة (`ERR-001` حتى `ERR-014`) وحالتها |
| **المشكلات والقيود المعمارية** | `frontend/KNOWN_ISSUES.md` | القيود التصميمية لـ SQL/n8n والخدمات غير المختبرة |
| **نتائج الاختبار الفعلية** | `frontend/TEST_RESULTS.md` | نتائج البناء والاتصال الحي وتصنيف الـ 16 workflow |
| **أحدث تعريفات الـ Workflows المنقّحة** | `frontend/workflows_latest/` و`workflows_latest/` | الـ 16 workflow المحدثة بدون أسرار + ملف إصلاح `WF-03` ذو الـ 21 عقدة |
| **النسخ الاحتياطية الأصلية (غير معدّلة)** | `backups/n8n_live_2026-12-07/` | النسخ الحية الأصلية المسحوبة قبل أي تعديل في n8n |
| **حزمة التوزيع المحلية للفريق** | `dist/SmartHire_AI_Local_Setup.zip` | حزمة جاهزة ومفحوصة خالية من الأسرار لسيد وسمير |

---

## أولًا: المعمارية العامة ومواقع الملفات ونقطة التوقف الدقيقة

### 1. معمارية النظام
يعمل النظام وفق نمط **Frontend + Server API Gateway + n8n Orchestration + Supabase PostgreSQL/Auth/Storage**:
1. **واجهة Next.js 15 App Router (`D:\front end smart hire\frontend`):**
   - **القراءة (Reads):** تتم حصريًا على الخادم عبر مكتبة `pg` باتصال مشفر (`TLS + prod-ca-2021.crt` مع `rejectUnauthorized: true`) من المخططات `operational` و`reporting` و`analytics` و`automation` (غير المعروضة عبر PostgREST).
   - **الكتابة والعمليات (Writes / Business Actions):** تمر حصريًا عبر بوابة الخادم (`/api/workflows/[path]`, `/api/public/apply`, `/api/public/offer/respond`) التي تتحقق من الجلسة، عضوية الشركة، الدور الوظيفي، ومخطط المدخلات (`Zod` + فحص بصمة الملفات Magic Bytes)، ثم تستدعي الـ Webhook الموافق في n8n دون كشف أي مفاتيح للمتصفح.
2. **طبقة الأتمتة (`n8n` على `https://dinner-coexist-devourer.ngrok-free.dev`):**
   - تضم **16 workflow** (`28` مسار `POST /webhook/*` + معالج الأخطاء `WF-SYS-01`).
   - تنفّذ دوال PostgreSQL المخزنة (`operational.fn_*`, `reporting.fn_*`, `automation.fn_*`) وتتصل بـ **FreeLLMAPI** (`http://host.docker.internal:3001/v1/messages`) و**Gmail SMTP** و**Google Calendar** و**Gotenberg** و**Supabase Storage**.

### 2. مواقع الملفات المحلية
- **جذر مساحة العمل:** `D:\front end smart hire`
- **تطبيق الواجهة الأمامية ومستودع Git:** `D:\front end smart hire\frontend`
- **ملف البيئة المحلي (غير متتبع في Git):** `D:\front end smart hire\frontend\.env.local`
- **شهادة CA الموثوقة (غير متتبعة في Git):** `D:\front end smart hire\frontend\prod-ca-2021.crt`
- **النسخ الاحتياطية الأصلية لـ n8n (محفوظة دون لمس):** `D:\front end smart hire\backups\n8n_live_2026-12-07\`
- **الـ Workflows المحدثة والمنقّحة:** `D:\front end smart hire\frontend\workflows_latest\` (ومنسوخة أيضًا في `D:\front end smart hire\workflows_latest\`)
- **حزمة التثبيت للفريق:** `D:\front end smart hire\dist\SmartHire_AI_Local_Setup.zip`
- *(ملاحظة: أداة `SmartHire_Test_Console` القديمة خارج هذا المشروع تمامًا، لم تُستخدم في الاختبار الوظيفي ولم تُدرج في الحزمة).*

### 3. نقطة التوقف الدقيقة (Exact Stopping Point)
توقف التنفيذ مباشرة عند **أول خطوة عملية في اختبار دورة التوظيف عبر الواجهة الجديدة**:
1. تم تشغيل السيرفر على `http://127.0.0.1:3005`، واكتشاف الـ **54 نموذجًا** الحية في FreeLLMAPI عبر n8n، وضبط النموذج **`claude-sonnet-4-5`** في `WF-03` و`WF-07` ونشرهما، والتأكد من اختفاء جميع قيم `__SMARTHIRE_*__`.
2. فُتحت صفحة التقديم الحقيقية `http://127.0.0.1:3005/careers/4616aec0-d9fe-4a35-973d-1ddf0735cba1` (`Data Analyst` — `NovaTech Egypt`) وتم إرسال مرشح اصطناعي (`Omar Khaled Mostafa` مع ملف `Omar_Khaled_CV.pdf`).
3. أعاد المسار `POST /api/public/apply` الخطأ **`HTTP 403`** لأن القيمة الموضوعة في `N8N_PORTAL_KEY` و`N8N_INTERNAL_KEY` داخل `frontend/.env.local` كانت القيمة المموّهة التي يعرضها n8n في واجهته (`__n8n_BLANK_VALUE_...` بطول 54 حرفًا) وليست المفتاح الحقيقي، فردّ n8n بـ `403 Authorization data is wrong!`.
4. وفي نفس اللحظة، تبيّن أن جلسة تسجيل دخول الموظف على التطبيق كانت في متصفح Chrome الخارجي بينما المتصفح المدمج كان معزول الكوكيز (`307 -> /login`). عند هذه النقطة طلب المالك إيقاف الاختبارات الآلية وإعداد هذا التسليم الشامل لاستئناف الاختبار يدويًا مع ChatGPT.

### 4. التمييز الصارم بين الحقائق المُثبتة والوظائف غير المختبرة بعد
- **حقائق مُثبتة فعليًا (Verified Facts):**
  - بناء تطبيق Next.js الكامل (37 مسارًا)، نجاح `lint` و`typecheck` و`27/27` اختبار وحدة و`next build`.
  - اتصال PostgreSQL المشفر (`TLS + prod-ca-2021.crt`) وعمل 11 استعلامًا ودالة وعرضًا حيًا على بيانات `NovaTech Egypt`.
  - عمل صفحات الواجهة العامة (`/`, `/login`, `/health`, `/careers`, `/careers/[postingId]`, `/offer/[token]`) وحراس الأمان (`401`/`404`) بدون أخطاء.
  - نشر وتفعيل جميع الـ **28 POST webhooks** على n8n الحي (`0` مسارات تعيد `404`).
  - نجاح **`WF-13`** فعليًا من البداية للنهاية: تحديث قاعدة البيانات (`status = 'sent'` للسجل `04e5e4b0-c99a-4518-ae73-71c7d269e777`) ووصول **5 رسائل تذكير عربية حقيقية** إلى `smart.hire.ai.test@gmail.com` الساعة 03:00.
  - دعم FreeLLMAPI على المنفذ `3001` لمسارات `/v1/messages` و`/v1/models` و`/v1/chat/completions` واسترجاع قائمة من **54 نموذجًا** حيًا عبر `SmartHire FreeLLM AI`.
- **إعدادات مطبّقة ومنشورة لكنها لم تُختبر تشغيليًا بعد (Configured, Untested Live):**
  - الاستدلال الفعلي للنموذج `claude-sonnet-4-5` وإخراج الـ JSON على سيرة ذاتية حقيقية في `WF-03` وملخص القرار في `WF-07`.
  - صلاحية توكن Google Calendar OAuth وإنشاء حدث فعلي في `WF-05`.
  - الوصول إلى حاوية Gotenberg (`http://gotenberg:3000`) لتوليد PDF العرض في `WF-09` أو تحويل ملفات DOCX في `WF-03`.
  - تنفيذ بقية خطوات دورة التوظيف (`WF-01`, `WF-02`, `WF-04`, `WF-06`, `WF-08`, `WF-09`, `WF-10`, `WF-11`, `WF-12`, `WF-14`, `WF-SVC-01`, `WF-SYS-01`) من خلال الواجهة بعد إصلاح المفتاح السري في `.env.local`.

---

## ثانيًا: حالة الواجهة الأمامية التفصيلية (Section 1 — Frontend Status)

### 1. جميع الصفحات المنفذة (24 صفحة)
- **الصفحات العامة (6 صفحات):**
  1. `/` (`src/app/page.tsx`): الصفحة الرئيسية التعريفية وروابط البوابة ولوحة التحكم.
  2. `/login` (`src/app/login/page.tsx`): تسجيل الدخول عبر Supabase Auth مع أزرار ملء سريع لحسابات الاختبار (`Admin`, `HR`, `Recruiter`) ودعم الوضع الليلي والعربية RTL.
  3. `/health` (`src/app/health/page.tsx`): لوحة فحص جاهزية البيئة واتصال TLS بقاعدة البيانات دون كشف أي أسرار.
  4. `/careers` (`src/app/careers/page.tsx`): بوابة الوظائف العامة (تعرض الوظائف المنشورة الحية ضمن نطاق `TEST_COMPANY_IDS`).
  5. `/careers/[postingId]` (`src/app/careers/[postingId]/page.tsx` + `ApplyForm.tsx`): تفاصيل الوظيفة ونموذج التقديم ورفع السيرة الذاتية (`PDF`/`DOCX` حتى 5MB) عبر `WF-02`.
  6. `/offer/[token]` (`src/app/offer/[token]/page.tsx` + `OfferResponseClient.tsx`): بوابة المرشح لقبول أو رفض عرض العمل برمز `64-hex` عبر `WF-09`.
- **صفحات مساحة العمل المحمية (18 صفحة تحت `src/app/(workspace)/`):**
  7. `/dashboard`: لوحة المؤشرات التنفيذية والرسوم البيانية (`Recharts`) لمراحل القمع الوظيفي وأحدث الطلبات.
  8. `/jobs`: قائمة طلبات الوظائف وحالاتها وعدد المتقدمين والشواغر.
  9. `/jobs/new`: نموذج إنشاء طلب توظيف جديد وتعيين الموافقين (`WF-01`).
  10. `/jobs/[id]`: تفاصيل طلب الوظيفة، سجل الموافقات، اعتماد/رفض الطلب (`WF-01`)، وفحص/إغلاق الوظيفة (`WF-12`).
  11. `/candidates`: دليل المرشحين الشامل (`reporting.vw_candidate_360`) مع البحث والتصفية.
  12. `/candidates/[id]`: ملف المرشح 360 درجة، جميع طلباته، ومستنداته المرفوعة مع زر التنزيل المحمي.
  13. `/applications`: خط أنابيب الطلبات (Pipeline) مع فلاتر المرحلة ودرجة مطابقة الذكاء الاصطناعي.
  14. `/applications/[id]`: صفحة تفاصيل الطلب الكاملة، بطاقة تحليل السيرة الذاتية بالذكاء الاصطناعي (المعايير الستة، نقاط القوة، المخاوف، المهارات الناقصة)، سجل انتقال المراحل، وشريط الإجراءات السياقي (`WF-03`, `WF-04`, `WF-05`, `WF-10`, `WF-11`).
  15. `/shortlist`: إدارة القوائم المختصرة مرتبة حسب درجة الذكاء الاصطناعي واعتماد/استبعاد المرشحين (`WF-04`).
  16. `/interviews`: جدول المقابلات، روابط الاجتماعات، وإدارة إعادة الجدولة/الإلغاء/الإكمال (`WF-05`) وطلب التقييم (`WF-06`).
  17. `/interviews/[id]/feedback`: استمارة التقييم المعيارية من 5 محاور (`1–5`) والتوصية والتعليقات (`WF-06`).
  18. `/decisions`: لوحة قرارات التوظيف، عرض توصية الذكاء الاصطناعي المسجّلة في `workflow_events`، وتسجيل القرار البشري النهائي (`WF-07`).
  19. `/offers`: إدارة عروض العمل، التحقق من سقف الميزانية والعملة، إنشاء العرض واعتماده (`WF-08`)، وتسليمه بالبريد مع رصد أحداث فشل التسليم (`WF-09`).
  20. `/background-checks`: متابعة فحوص الخلفية، قائمة المتطلبات الخمسة، رفع المستندات (`identity`, `education`, إلخ)، وحسم النتيجة (`WF-10`).
  21. `/ready-to-hire`: التحقق من شروط الجاهزية للتعيين وتأكيد التوظيف النهائي (`WF-11`).
  22. `/notifications`: مركز المهام المعلّقة وسجل توصيل الإشعارات (`automation.notification_delivery`) وأداة اختبار `WF-13`.
  23. `/reports`: التقارير الإدارية الحية (`WF-14`)، تصدير `CSV`، ودليل ربط Power BI بعروض `analytics.*`.
  24. `/settings` و`/diagnostics`: إعدادات الشركة وأعضاء الفريق (للقراءة فقط)، ولوحة التشخيص الإدارية الحصرية لـ `company_admin` (`WF-SVC-01` و`WF-SYS-01`).

### 2. جميع مسارات الـ API الخلفية (13 مسارًا + `middleware.ts`)
1. `GET /api/health`: فحص جاهزية المتغيرات واتصال PostgreSQL عبر TLS دون كشف القيم.
2. `POST /api/auth/login`: تسجيل الدخول عبر Supabase SSR وضبط كوكي الشركة النشطة.
3. `POST /api/auth/logout`: إنهاء الجلسة ومسح كوكي الشركة.
4. `GET /api/auth/me`: استرجاع المستخدم الحالي، عضوياته النشطة، والشركة المختارة.
5. `POST /api/auth/switch-company`: التبديل الآمن بين الشركات المصرّح للمستخدم بعضويتها فقط.
6. `POST /api/public/apply`: استقبال طلب التوظيف العام (`multipart/form-data`)، فحص بصمة ملف `PDF`/`DOCX`، التحقق من نشر الوظيفة في قاعدة البيانات، واستدعاء `wf-02-candidate-apply`.
7. `POST /api/public/offer/respond`: التحقق من رمز العرض (`64-hex`) واستدعاء `wf-09-respond`.
8. `POST /api/workflows/[path]`: البوابة الموحدة للـ 26 مسارًا الداخلي والخاص بالموظفين مع فرض الأدوار (`permissions.ts`) والتحقق (`validators/workflows.ts`) وتنقيح الردود (`scrub.ts`).
9. `GET /api/search`: البحث الموحد داخل نطاق الشركة النشطة فقط (الوظائف، المرشحون، الطلبات).
10. `GET /api/documents/[id]/download`: تنزيل آمن لمستندات الشركة النشطة عبر `SUPABASE_SERVICE_ROLE_KEY` (إن وُجد).
11. `GET /api/reports/export`: تصدير بيانات `analytics.fact_applications` بصيغة CSV للشركة النشطة (`HR_ROLES`).
12. `GET /api/diagnostics/logs`: قراءة سجل التشخيص المؤقت في الذاكرة لـ `company_admin` فقط.
13. `src/middleware.ts`: تجديد جلسة Supabase وحماية مسارات مساحة العمل وتمرير الصفحات العامة.

### 3. المصادقة، الصلاحيات، وعزل الشركات
- لا يعتمد التطبيق على `role = authenticated` في JWT لتحديد الصلاحيات، بل يستعلم خادميًا من `operational.company_members` بشرط `is_active = true` و`c.status = 'active'` ووجود معرّف الشركة ضمن `TEST_COMPANY_IDS`.
- تُحقن قيمة `company_id` خادميًا من الشركة النشطة الموثّقة ولا يُوثق بأي `company_id` يرسله العميل.
- يمنع الكود وقاعدة البيانات معًا: الموافقة الذاتية على طلبات الوظائف (`canApproveRequisition`)، والموافقة الذاتية على العروض (`canApproveOffer`)، وتقديم تقييم المقابلة من غير المُقابل المعيّن (`canSubmitInterviewFeedback`)، والإغلاق القسري لغير `company_admin`.

### 4. المزايا المكتملة وغير المكتملة والعيوب المعروفة في الواجهة
- **مكتمل 100% في الكود:** جميع الـ 24 صفحة، الـ 13 مسار API، الثيم النهاري/الليلي، الترجمة العربية الكاملة مع RTL، الرسوم البيانية، فحص الملفات، وتصدير CSV.
- **مقصود كقراءة فقط حسب العقد:** صفحة `/settings` (لا يوجد Webhook معتمد لتعديل الشركات أو الأعضاء في V3.2).
- **اختياري بحسب البيئة:** تنزيل الملفات من `/api/documents/[id]/download` يعيد رسالة إرشادية واضحة `503 STORAGE_READ_NOT_CONFIGURED` ما لم يُضف `SUPABASE_SERVICE_ROLE_KEY` في `.env.local`.
- **ملاحظة سلوكية معروفة في الواجهة (ليست خطأ بناء):** عندما يرفض n8n مفتاح الهيدر الخاطئ بـ `HTTP 403`، تحوّله دالة `mapError` في `gateway.ts` إلى رسالة `FORBIDDEN` العامة (`Your role or company membership is not permitted...`) حتى في صفحة التقديم العامة `/careers/[postingId]`. بمجرد وضع المفتاح الصحيح في `.env.local` يختفي هذا الخطأ تمامًا (ويمكن اختياريًا تخصيص رسالة أوضح لأخطاء `portal` في `gateway.ts`).

### 5. تعليمات تشغيل التطبيق الدقيقة على Windows
```powershell
# 1. الانتقال إلى مجلد التطبيق المعتمد
Set-Location "D:\front end smart hire\frontend"

# 2. وضع التطوير الحي على المنفذ 3005 (في حال انشغال المنفذ 3000)
npx.cmd next dev -p 3005

# أو وضع الإنتاج المحلي السريع على المنفذ 3005 (يتطلب npm.cmd run build مسبقًا — وهو مبني وجاهز حاليًا)
npx.cmd next start -H 127.0.0.1 -p 3005
```
ثم افتح المتصفح على `http://localhost:3005` (أو `http://127.0.0.1:3005` مع الالتزام بنفس النطاق طوال الجلسة).

### 6. جميع متغيرات البيئة المطلوبة في `frontend/.env.local` (بدون كشف القيم السرية)

| المتغير | النطاق | الحالة الحالية في `.env.local` | الغرض |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | متصفح + خادم | مضبوط وصالح | رابط مشروع Supabase (`ozmdftyonxydqdzbcawx`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | متصفح + خادم | مضبوط وصالح | مفتاح Supabase العام لتسجيل الدخول |
| `DATABASE_URL` | خادم فقط | مضبوط ومتحقق منه | رابط اتصال PostgreSQL Pooler بدور `n8n_worker` |
| `PG_CA_FILE` | خادم فقط | مضبوط (`./prod-ca-2021.crt`) | مسار شهادة الجذر الموثوقة لاتصال TLS |
| `N8N_WEBHOOK_BASE` | خادم فقط | مضبوط (`.../webhook`) | الرابط الأساسي لـ Webhooks الإنتاج في n8n |
| `N8N_INTERNAL_HEADER_NAME` | خادم فقط | مضبوط (`X-SmartHire-Internal-Key`) | اسم ترويسة المصادقة للـ 12 مسارًا داخليًا |
| `N8N_INTERNAL_KEY` | خادم فقط | **يحتاج تصحيحًا (`__n8n_BLANK_VALUE_...`)** | القيمة السرية الحقيقية لـ `SmartHire Internal Auth` |
| `N8N_PORTAL_HEADER_NAME` | خادم فقط | مضبوط (`X-SmartHire-Internal-Key`) | اسم ترويسة مصادقة `WF-02` (يطابق n8n الحي) |
| `N8N_PORTAL_KEY` | خادم فقط | **يحتاج تصحيحًا (`__n8n_BLANK_VALUE_...`)** | نفس القيمة السرية الحقيقية لـ `SmartHire Internal Auth` |
| `TEST_COMPANY_IDS` | خادم فقط | مضبوط (NovaTech Egypt فقط) | حصر الشركات المسموح بعرضها واختبارها |
| `ENABLE_INTERNAL_TESTS` | خادم فقط | مضبوط (`false`) | بوابة أمان لتشغيل الـ 12 مسارًا داخليًا يدويًا من الواجهة |
| `ENABLE_TEST_WEBHOOKS` | خادم فقط | مضبوط (`false`) | إبقاء الاستدعاء على `/webhook` وليس `/webhook-test` |
| `APP_URL` | خادم فقط | مضبوط (`http://localhost:3005`) | الرابط المحلي للتطبيق |
| `SUPABASE_SERVICE_ROLE_KEY` | خادم فقط (اختياري) | فارغ | تفعيل تنزيل ملفات Storage الخاصة من الواجهة |
| `N8N_EDITOR_URL` | خادم فقط (اختياري) | فارغ | رابط مختصر لفتح محرر n8n من صفحة `/diagnostics` |

---

## ثالثًا: الحالة التفصيلية لجميع الـ 16 Workflows (Section 2 — Complete Workflow Status)

> **قاعدة التصنيف المطبقة:** لم يُصنَّف أي Workflow كـ `PASSED` إلا بعد إثبات تنفيذه الفعلي وتأثيره في قاعدة البيانات والخدمة الخارجية (`WF-13`).

---

### 1. `WF-01` — Job Requisition Management
- **التصنيف:** **`PARTIALLY TESTED`**
- **Workflow ID:** `32XGyvml4OtiJx3x`
- **Webhook Endpoints:** `POST /webhook/wf-01-create-requisition`، `POST /webhook/wf-01-decide-requisition`
- **المصادقة:** `Authorization: Bearer <Supabase User JWT>` (يفحصه `A JWT` و`B JWT`)
- **المدخلات المتوقعة (`Payload`):**
  - الإنشاء: `{ company_id, department_id, title, description, employment_type, work_mode, location, headcount, budget, salary_currency, approver_ids[] }`
  - القرار: `{ company_id, requisition_id, decision: "approved"|"rejected", comments? }`
- **الاستجابة المتوقعة:** `{ ok: true, requisition_id, requisition_code, status }` / `{ ok: true, status, posting_id? }`
- **صفحات الواجهة المرتبطة:** `/jobs`, `/jobs/new`, `/jobs/[id]`
- **جداول ودوال قاعدة البيانات:** `operational.fn_create_requisition`, `operational.fn_decide_requisition` → `job_requisitions`, `requisition_approvals`, `job_postings`, `workflow_events`
- **التعديلات والعقد المعدّلة:** لم تكن به عناصر `__SMARTHIRE_` نائبة؛ تم ربط `settings.errorWorkflow = "BeQNft77lg4s782u"` ونشره. (العقد المعدلة: `0` عقد، إعدادات الـ Workflow فقط).
- **الأخطاء السابقة والإصلاحات:** غياب ربط `WF-SYS-01` ← تم ربطه.
- **نتائج الاختبار الفعلية:** تم التحقق من استجابة الـ Webhooks الحية (`HTTP 422 INVALID_INPUT` على `{}` الفارغ) ووجود 5 طلبات و4 وظائف منشورة سابقة في قاعدة البيانات. لم يُختبر الإنشاء/الاعتماد من الواجهة الجديدة في هذه الجلسة لعدم وجود جلسة دخول نشطة في المتصفح المدمج.
- **المشكلات المتبقية:** لا توجد مشكلات معروفة في الـ Workflow.
- **الخطوة التالية للاختبار:** سجّل الدخول بـ `admin@example.test` وأنشئ طلب وظيفة في `/jobs/new`، ثم سجّل الدخول بـ `hr@example.test` واعتمده في `/jobs/[id]`.

---

### 2. `WF-02` — Candidate Registration
- **التصنيف:** **`BLOCKED`**
- **Workflow ID:** `AuTD7s5CrucMlN4x`
- **Webhook Endpoints:** `POST /webhook/wf-02-candidate-apply` (`multipart/form-data`)
- **المصادقة:** `Header Auth` عبر `SmartHire Internal Auth` (`HcjtRnmNFIDqSUbX` — الترويسة `X-SmartHire-Internal-Key`)
- **المدخلات المتوقعة:** حقول `multipart`: `posting_id`, `full_name`, `email`, `phone`, `consent="true"` + ملف `cv` (`PDF` أو `DOCX` ≤ 5MB)
- **الاستجابة المتوقعة:** `{ ok: true, duplicate: boolean, candidate_id, application_id, document_id }`
- **صفحات الواجهة المرتبطة:** `/careers`, `/careers/[postingId]` عبر `/api/public/apply`
- **جداول ودوال قاعدة البيانات:** `operational.fn_register_application`, `operational.fn_attach_document` → `candidates`, `applications`, `candidate_documents` + Supabase Storage bucket `cvs`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` بـ `https://dinner-coexist-devourer.ngrok-free.dev/webhook` في عقدتي **`A Call WF-03`** و**`A Notify Recruiters`**، وربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **الأخطاء السابقة والإصلاحات:** رابط Webhook غير محلول، واختلاف اسم ترويسة Portal ← تم توحيد `N8N_PORTAL_HEADER_NAME=X-SmartHire-Internal-Key`.
- **نتائج الاختبار الفعلية:** تم إرسال نموذج كامل من `/careers/4616aec0-d9fe-4a35-973d-1ddf0735cba1` مع ملف `Omar_Khaled_CV.pdf`، وردّ n8n بـ `HTTP 403 Authorization data is wrong!` بسبب وجود القيمة المموّهة `__n8n_BLANK_VALUE_...` في `N8N_PORTAL_KEY` (`ERR-004`).
- **المشكلات المتبقية:** وضع المفتاح الحقيقي في `frontend/.env.local` وإعادة تشغيل السيرفر.
- **الخطوة التالية للاختبار:** بعد تحديث `.env.local` وإعادة تشغيل السيرفر، أعد إرسال استمارة المرشح من `/careers/4616aec0-d9fe-4a35-973d-1ddf0735cba1` وتحقق من إنشاء السجل في `operational.applications` وانطلاق `WF-03`.

---

### 3. `WF-03` — CV Parsing & AI Screening
- **التصنيف:** **`BLOCKED`** *(مُصلَح ومنشور بالكامل، وبانتظار اختبار الاستدلال الحي بعد حل `ERR-004` واستيراد عقدة `Call WF-04`)*
- **Workflow ID:** `V2JyLP4DJRwuIS5Q`
- **Webhook Endpoints:** `POST /webhook/wf-03-screen-cv`
- **المصادقة:** `Header Auth` (`X-SmartHire-Internal-Key` — `SmartHire Internal Auth`)
- **المدخلات المتوقعة:** `{ company_id, application_id, document_id }`
- **الاستجابة المتوقعة:** `HTTP 200/202` متبوعة بتحديث غير متزامن لدرجة وتفاصيل الفحص في قاعدة البيانات
- **صفحات الواجهة المرتبطة:** `/applications`, `/applications/[id]`
- **جداول ودوال قاعدة البيانات:** `operational.fn_save_screening` → `applications` (`ai_match_score`, `ai_match_details`, `stage`), `candidate_documents` (`ai_extracted_data`) + Storage `cvs`
- **التعديلات والعقد المعدّلة (5 عقد + إعدادات الـ Workflow):**
  1. **`Convert DOCX to PDF`**: استبدال `__SMARTHIRE_GOTENBERG_URL__` بـ `http://gotenberg:3000`.
  2. **`Prepare AI Input`**: استبدال `"__SMARTHIRE_ANTHROPIC_MODEL__"` بـ `"claude-sonnet-4-5"`.
  3. **`Claude Extract & Match`**: ضبط العنوان `http://host.docker.internal:3001/v1/messages`، بيانات الاعتماد `SmartHire FreeLLM AI` (`VxFY1x4af6Eophlx`)، والمهلة `timeout: 120000` مللي ثانية.
  4. **`Score & Validate`**: تقوية استخراج النص لدعم كلٍ من صيغة Anthropic (`r.content[].text`) وصيغة OpenAI (`r.choices[0].message.content`).
  5. **`Notify Manual Review`**: استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` برابط الـ ngrok الحي.
  6. ربط `settings.errorWorkflow = "BeQNft77lg4s782u"`.
- **الأخطاء السابقة والإصلاحات:** فشل سابق على طلب `Mariam Hassan` (`failure_reason: "ai_output_invalid"`, `model: "__SMARTHIRE_ANTHROPIC_MODEL__"`) ← تم إصلاح النموذج والرابط والمحلل ونشر الـ Workflow.
- **نتائج الاختبار الفعلية:** تم إثبات عمل FreeLLMAPI على المنفذ `3001` واسترجاع 54 نموذجًا حيًا من داخل n8n؛ لم يُنفَّذ فحص فعلي بعد بسبب `ERR-004`.
- **المشكلات المتبقية:**
  1. `ERR-004`: مفتاح `N8N_INTERNAL_KEY` في `.env.local`.
  2. `ERR-007`: النسخة المنشورة حاليًا على n8n تضم `20` عقدة بدون عقدة `Call WF-04`؛ تم تجهيز النسخة الكاملة ذات الـ `21` عقدة في `workflows_latest/fixes/WF-03___CV_Parsing_AI_Screening_WITH_CALL_WF04.json` لاستيرادها في 10 ثوانٍ.
- **الخطوة التالية للاختبار:** استورد ملف الـ 21 عقدة في `WF-03` وانشره، ثم قدّم مرشحًا بملف PDF عبر `WF-02` (أو شغّل فحص طلب `Mariam Hassan` من `/applications/e8da408a-04e0-4160-8721-2a85f5cea6cc`) وتحقق من أن `ai_match_score IS NOT NULL`.

---

### 4. `WF-04` — Candidate Shortlisting
- **التصنيف:** **`NOT TESTED`**
- **Workflow ID:** `0beHKDVxI6Rgx5Xi`
- **Webhook Endpoints:** `wf-04-prepare` (`Internal Key`), `wf-04-list` (`User JWT`), `wf-04-decide` (`User JWT`)
- **المدخلات المتوقعة:**
  - `prepare` / `list`: `{ company_id, requisition_id }`
  - `decide`: `{ company_id, application_id, decision: "approve"|"exclude", reason? }`
- **الاستجابة المتوقعة:** قائمة المرشحين المرتبين في `list`، وتحديث المرحلة إلى `shortlisted` أو `rejected` في `decide`.
- **صفحات الواجهة المرتبطة:** `/shortlist`, `/applications/[id]`
- **جداول ودوال قاعدة البيانات:** `operational.fn_assert_member`, `operational.fn_review_shortlist` → `applications`, `application_stage_history`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` في **`A Notify Recruiters`**, **`C Notify Candidate`**, **`C Call WF-05`** + ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **نتائج الاختبار الفعلية:** التحقق من نشر المسارات الثلاثة (`403`, `422`, `422`).
- **الخطوة التالية للاختبار:** افتح `/shortlist` بحساب `hr@example.test`، استعرض المرشحين على الوظيفة `89b26bad-7109-45a4-bf8e-176356f66f03`، واعتمد المرشح للقائمة المختصرة.

---

### 5. `WF-05` — Interview Scheduling
- **التصنيف:** **`NOT TESTED`**
- **Workflow ID:** `MEEmBEztUXgNsJEJ`
- **Webhook Endpoints:** `wf-05-propose` (`Internal Key`), `wf-05-manage` (`User JWT`)
- **المدخلات المتوقعة:**
  - `propose`: `{ company_id, application_id }`
  - `manage`: `{ company_id, interview_id, action: "cancel"|"reschedule"|"complete", new_time?, reason? }`
- **الاستجابة المتوقعة:** إنشاء/تحديث سجل المقابلة وحدث Google Calendar وإرجاع `{ ok: true, interview_id, status }`.
- **صفحات الواجهة المرتبطة:** `/interviews`, `/applications/[id]`
- **جداول ودوال قاعدة البيانات:** `operational.fn_schedule_interview`, `operational.fn_manage_interview` → `interviews`, `applications` + Google Calendar API
- **التعديلات والعقد المعدّلة (12 عقدة + إعدادات الـ Workflow):**
  - استبدال `__SMARTHIRE_INTERVIEW_CALENDAR_ID__` بـ `"primary"` و`__SMARTHIRE_TEST_MAILBOX__` بـ `smart.hire.ai.test@gmail.com` في **`Build Slots & FreeBusy Request`**, **`Create Calendar Event`**, **`B Delete Event`**, **`B Update Event`**, **`Rollback Calendar Event`**.
  - استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` في **`Notify No Interviewer`**, **`Notify No Slot`**, **`Notify Candidate`**, **`Notify Interviewer`**, **`B Notify Cancelled`**, **`B Notify Rescheduled`**, **`B Request Feedback`**.
  - ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **نتائج الاختبار الفعلية:** التحقق من نشر المسارين وتصدير JSON الحي (`0` placeholders متبقية). لم يُختبر Google Calendar OAuth حيًا بعد.
- **المشكلات المحتملة:** احتمال انتهاء صلاحية توكن OAuth في `Google Calendar account` (`dfgFYpjtBkFF9OU2`) عند أول استدعاء — يُحل بإعادة الضغط على `Sign in with Google` في n8n.
- **الخطوة التالية للاختبار:** راقب انطلاق `WF-05` تلقائيًا فور اعتماد المرشح في `WF-04`، وتحقق من Google Calendar ثم اضغط **Mark Completed** من `/interviews`.

---

### 6. `WF-06` — Interview Evaluation
- **التصنيف:** **`NOT TESTED`**
- **Workflow ID:** `EvsD3jxHm1MyyubY`
- **Webhook Endpoints:** `wf-06-request` (`Internal Key`), `wf-06-submit` (`User JWT`)
- **المدخلات المتوقعة:**
  - `request`: `{ company_id, interview_id }`
  - `submit`: `{ company_id, interview_id, scores: { technical, communication, problem_solving, culture_fit, experience }, recommendation, comments }`
- **الاستجابة المتوقعة:** `{ ok: true, feedback_id, all_submitted }`
- **صفحات الواجهة المرتبطة:** `/interviews`, `/interviews/[id]/feedback`
- **جداول ودوال قاعدة البيانات:** `operational.fn_submit_feedback`, `operational.fn_aggregate_feedback` → `interview_feedback`, `interviews`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_APP_URL__` (`http://127.0.0.1:3005`) و`__SMARTHIRE_N8N_WEBHOOK_BASE__` في **`Request Feedback`** و**`B Call WF-07`** + ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **نتائج الاختبار الفعلية:** تم التحقق من المسارين وتصدير JSON الحي (`0` placeholders متبقية).
- **الخطوة التالية للاختبار:** سجّل الدخول بحساب المُقابل المعيّن (`hr@example.test`) وأرسل التقييم من `/interviews/[id]/feedback`.

---

### 7. `WF-07` — Candidate Decision
- **التصنيف:** **`NOT TESTED`** *(مُصلَح ومنشور بالكامل على FreeLLMAPI + `claude-sonnet-4-5`)*
- **Workflow ID:** `9cMBw3cFN86yXOTE`
- **Webhook Endpoints:** `wf-07-prepare` (`Internal Key`), `wf-07-decide` (`User JWT`)
- **المدخلات المتوقعة:**
  - `prepare`: `{ company_id, application_id }`
  - `decide`: `{ company_id, application_id, decision: "hire"|"reject"|"hold"|"reinterview", reason? }`
- **الاستجابة المتوقعة:** تسجيل توصية الذكاء الاصطناعي في `workflow_events` (`prepare`)، وتحديث مرحلة الطلب إلى `offer` / `rejected` / `on_hold` (`decide`).
- **صفحات الواجهة المرتبطة:** `/decisions`
- **جداول ودوال قاعدة البيانات:** `operational.fn_aggregate_feedback`, `automation.fn_log_event`, `operational.fn_decide_candidate` → `workflow_events`, `applications`
- **التعديلات والعقد المعدّلة (8 عقد + إعدادات الـ Workflow):**
  - **`A Prepare AI Input`**: ضبط `const MODEL = "claude-sonnet-4-5";`.
  - **`A Claude Decision Support`**: ضبط العنوان `http://host.docker.internal:3001/v1/messages` مع `SmartHire FreeLLM AI` والمهلة `120000` مللي ثانية.
  - **`A Parse Suggestion`**: دعم استخراج النص من صيغتي Anthropic وOpenAI.
  - **`A Notify Decision Maker`**, **`B Call WF-08`**, **`B Notify Reject`**, **`B Notify Hold`**, **`B Call WF-05`**: استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__`.
  - ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **نتائج الاختبار الفعلية:** التحقق من المسارين وتصدير JSON الحي (`0` placeholders متبقية).
- **الخطوة التالية للاختبار:** بعد إرسال تقييم المقابلة في `WF-06`، افتح `/decisions` بحساب `hr@example.test`، راجع توصية الذكاء الاصطناعي، وسجّل قرار **`hire`**.

---

### 8. `WF-08` — Offer Management
- **التصنيف:** **`NOT TESTED`**
- **Workflow ID:** `pGQbae9bdL7r9BlJ`
- **Webhook Endpoints:** `wf-08-draft` (`Internal Key`), `wf-08-create` (`User JWT`), `wf-08-decide` (`User JWT`)
- **المدخلات المتوقعة:**
  - `create`: `{ company_id, application_id, title, salary, currency, benefits, start_date, valid_days, terms }`
  - `decide`: `{ company_id, offer_id, decision: "approved"|"revise", comments? }`
- **الاستجابة المتوقعة:** `{ ok: true, offer_id, offer_status }`
- **صفحات الواجهة المرتبطة:** `/offers`
- **جداول ودوال قاعدة البيانات:** `operational.fn_create_offer`, `operational.fn_decide_offer` → `offers`, `applications`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` في **`A Notify HR`**, **`B Notify Approvers`**, **`C Call WF-09`**, **`C Notify Creator`** + ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **الخطوة التالية للاختبار:** أنشئ العرض بحساب `hr@example.test` في `/offers` (راتب ≤ الميزانية وعملة `EGP`)، ثم اعتمده بحساب `admin@example.test`.

---

### 9. `WF-09` — Offer Delivery & Acceptance
- **التصنيف:** **`PARTIALLY TESTED`**
- **Workflow ID:** `pwXgsWmnE9nncalz`
- **Webhook Endpoints:** `wf-09-deliver` (`Internal Key`), `wf-09-respond` (`Offer Token 64-hex` — بدون JWT) + جدولة فحص انتهاء الصلاحية
- **المدخلات المتوقعة:**
  - `deliver`: `{ company_id, offer_id }`
  - `respond`: `{ token: "<64-hex>", response: "accepted"|"rejected" }`
- **الاستجابة المتوقعة:** توليد PDF العرض وإرساله إلى `smart.hire.ai.test@gmail.com` (`deliver`)، وتحديث حالة العرض إلى `accepted`/`rejected` (`respond`).
- **صفحات الواجهة المرتبطة:** `/offers` (للموظفين) و`/offer/[token]` (للمرشح)
- **جداول ودوال قاعدة البيانات:** `operational.fn_mark_offer_sent`, `operational.fn_offer_response`, `operational.fn_expire_offers` → `offers`, `applications`, `workflow_events` + Storage `offers` + Gotenberg + SMTP
- **التعديلات والعقد المعدّلة (8 عقد + إعدادات الـ Workflow):**
  - **`A Gotenberg PDF`**: ضبط `http://gotenberg:3000`.
  - **`A Attach PDF`**: ضبط `http://127.0.0.1:3005` و`smart.hire.ai.test@gmail.com`.
  - **`A Send Offer Email`**: ضبط المرسل والمستقبل `smart.hire.ai.test@gmail.com`.
  - **`A Notify Recruiters`**, **`B Notify Accepted`**, **`B Call WF-10`**, **`B Notify Rejected`**, **`S Notify Expired`**: استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__`.
  - ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **نتائج الاختبار الفعلية:** التحقق من المسارين وحارس رفض الرمز غير الموجود في `/api/public/offer/respond` (`HTTP 404`) وتصدير JSON الحي (`0` placeholders). لم يُختبر توليد Gotenberg PDF حيًا بعد.
- **المشكلات المحتملة:** يلزم التأكد من عمل حاوية `gotenberg` على شبكة Docker الخاصة بـ n8n قبل تسليم العرض (`ERR-009`).
- **الخطوة التالية للاختبار:** بعد اعتماد العرض في `WF-08`، تحقق من وصول PDF العرض في `smart.hire.ai.test@gmail.com`، ثم افتح رابط `/offer/[token]` واقبل العرض.

---

### 10. `WF-10` — Background Verification
- **التصنيف:** **`NOT TESTED`**
- **Workflow ID:** `i33Hp1aUSMlefueQ`
- **Webhook Endpoints:** `wf-10-start` (`Internal Key`), `wf-10-upload` (`User JWT`, `multipart/form-data`), `wf-10-review` (`User JWT`)
- **المدخلات المتوقعة:**
  - `start`: `{ company_id, application_id }`
  - `upload`: `application_id`, `doc_type` (`identity` | `education` | `employment` | `criminal` | `reference`) + ملف `file` (`PDF`/`JPG`/`PNG` ≤ 8MB)
  - `review`: `{ company_id, check_id, status: "pending"|"needs_documents"|"passed"|"failed", notes? }`
- **صفحات الواجهة المرتبطة:** `/background-checks`, `/applications/[id]`
- **جداول ودوال قاعدة البيانات:** `operational.fn_start_background_check`, `operational.fn_get_upload_target`, `operational.fn_attach_document`, `operational.fn_update_background_check` → `background_checks`, `candidate_documents` + Storage `docs`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` في **`A Request Documents`**, **`C Notify Passed`**, **`C Call WF-11`**, **`C Notify Failed`**, **`C Notify Candidate Missing`** + ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **الخطوة التالية للاختبار:** في `/background-checks` ارفع مستندي `identity` و`education` ثم اعتمد الفحص بالحالة **`passed`**.

---

### 11. `WF-11` — Ready To Hire
- **التصنيف:** **`NOT TESTED`**
- **Workflow ID:** `rw9XoxueKhhhlCyS`
- **Webhook Endpoints:** `wf-11-check` (`Internal Key`), `wf-11-confirm` (`User JWT`)
- **المدخلات المتوقعة:** `{ company_id, application_id }`
- **الاستجابة المتوقعة:** نقل المرحلة إلى `ready_to_hire` (`check`) ثم `hired` (`confirm`).
- **صفحات الواجهة المرتبطة:** `/ready-to-hire`, `/applications/[id]`
- **جداول ودوال قاعدة البيانات:** `operational.fn_ready_to_hire_check`, `operational.fn_transition_application`, `operational.fn_confirm_hire` → `applications`, `application_stage_history`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` في **`A Notify Confirm`**, **`A Notify Blocked`**, **`B Notify HR`**, **`B Call WF-12`** + ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **نتائج الاختبار الفعلية:** تم التحقق من الدالة `fn_ready_to_hire_check` في قاعدة البيانات ونشر المسارين.
- **الخطوة التالية للاختبار:** افتح `/ready-to-hire` بحساب `hr@example.test` واضغط **Confirm Final Hire**.

---

### 12. `WF-12` — Job Closure
- **التصنيف:** **`NOT TESTED`**
- **Workflow ID:** `9rw8Toa8RoicMnUi`
- **Webhook Endpoints:** `wf-12-evaluate` (`Internal Key`), `wf-12-close` (`User JWT`)
- **المدخلات المتوقعة:**
  - `evaluate`: `{ company_id, requisition_id }`
  - `close`: `{ company_id, requisition_id, reason: "filled"|"cancelled"|"expired"|"closed", force: boolean }`
- **صفحات الواجهة المرتبطة:** `/jobs/[id]`
- **جداول ودوال قاعدة البيانات:** `operational.fn_requisition_closure_check`, `operational.fn_close_requisition` → `job_requisitions`, `job_postings`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` في **`A Notify Creator`**, **`A Notify HR`**, **`B Notify Report`** + ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **نتائج الاختبار الفعلية:** تم التحقق من الدالة `fn_requisition_closure_check` مباشرة في PostgreSQL ونشر المسارين.
- **الخطوة التالية للاختبار:** اختبر إغلاق الوظيفة من `/jobs/[id]` بعد اكتمال التعيين.

---

### 13. `WF-13` — Notifications & Reminders
- **التصنيف:** **`PASSED`** *(لمسار الجدولة وإرسال البريد الفعلي وتحديث قاعدة البيانات؛ استدعاء الـ Webhook المباشر من الواجهة ينتظر مفتاح `ERR-004` فقط)*
- **Workflow ID:** `GerQh3xUHS9PHJkF`
- **Webhook Endpoints:** `POST /webhook/wf-13-notify` (`Internal Key`) + مشغّل زمني يومي (`Schedule Reminder`)
- **المدخلات المتوقعة:** `{ company_id, event_type, entity_id, recipient_user_ids[] | role, language: "ar"|"en", data }`
- **صفحات الواجهة المرتبطة:** `/notifications`
- **جداول ودوال قاعدة البيانات:** `automation.fn_resolve_recipients`, `automation.fn_enqueue_notification`, `automation.fn_mark_notification` → `automation.notification_delivery` + Gmail SMTP (`SmartHire Gmail SMTP`, `2P9zLGxsdZY4uSfy`)
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_MAIL_FROM__` و`__SMARTHIRE_TEST_MAILBOX__` بـ `smart.hire.ai.test@gmail.com` في عقدة **`Send Email`**، وربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **الأخطاء السابقة والإصلاحات:** فشل التنفيذ `#516` بـ `No recipients defined` ووجود 8 سجلات تاريخية `failed` في قاعدة البيانات ← تم إصلاح المستقبل والمرسل ونشره.
- **نتائج الاختبار الفعلية (مُثبتة 100%):**
  1. سجّل جدول `automation.notification_delivery` لشركة NovaTech Egypt السجل `04e5e4b0-c99a-4518-ae73-71c7d269e777` (`approval.reminder:1a5e9548-7f95-4bef-b950-152c1fdfa3aa:2026-12-07:340925ba-6896-4ecb-8fd2-2fd75ccfe5cf`) بالحالة **`status = 'sent'`** بتاريخ `2026-12-07T01:01:00.581Z`.
  2. تحقّق المالك يدويًا من وصول **5 رسائل تذكير عربية حقيقية** في صندوق بريد `smart.hire.ai.test@gmail.com` الساعة 03:00 صباحًا.
- **المشكلات المتبقية:** السجلات الـ 8 القديمة ذات الحالة `failed` من يومي 5 و6 ديسمبر لها مفاتيح `dedupe_key` قديمة ولن يعاد إرسالها؛ جميع العمليات الجديدة ستنشئ مفاتيح جديدة وتُرسل بنجاح.

---

### 14. `WF-14` — Management Reports
- **التصنيف:** **`PARTIALLY TESTED`**
- **Workflow ID:** `GDG7cqMEKkQ28EZn`
- **Webhook Endpoints:** `POST /webhook/wf-14-report` (`User JWT`) + جدولة أسبوعية
- **المدخلات المتوقعة:** `{ company_id, from: "YYYY-MM-DD", to: "YYYY-MM-DD" }`
- **الاستجابة المتوقعة:** كائن مؤشرات الأداء الكامل (`requisitions`, `applications`, `hires`, `conversion_rates`, إلخ)
- **صفحات الواجهة المرتبطة:** `/reports`, `/dashboard`
- **جداول ودوال قاعدة البيانات:** `reporting.fn_report_kpis`, `reporting.vw_company_overview`, `analytics.fact_applications`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_MAIL_FROM__` و`__SMARTHIRE_TEST_MAILBOX__` بـ `smart.hire.ai.test@gmail.com` في عقدة **`S Send Report`** + ربط `errorWorkflow = "BeQNft77lg4s782u"`.
- **نتائج الاختبار الفعلية:** تم تنفيذ `reporting.fn_report_kpis` بنجاح على قاعدة البيانات الحية لـ NovaTech Egypt والتحقق من نشر الـ Webhook (`HTTP 422` على `{}`).
- **الخطوة التالية للاختبار:** سجّل الدخول بحساب `hr@example.test` أو `admin@example.test`، افتح `/reports`، واضغط **Generate Live Report**.

---

### 15. `WF-SVC-01` — Application Stage Transition
- **التصنيف:** **`BLOCKED`**
- **Workflow ID:** `9DTeFeN9uWH03LHz`
- **Webhook Endpoints:** `POST /webhook/svc-01-transition` (`Internal Key` — خدمة داخلية)
- **المدخلات المتوقعة:** `{ company_id, application_id, to_stage, actor, reason }`
- **صفحات الواجهة المرتبطة:** `/diagnostics` (`company_admin` فقط مع `ENABLE_INTERNAL_TESTS=true`)
- **جداول ودوال قاعدة البيانات:** `operational.fn_transition_application` → `applications`, `application_stage_history`
- **التعديلات والعقد المعدّلة:** `0` عقد معدّلة؛ تم ربط `settings.errorWorkflow = "BeQNft77lg4s782u"`.
- **المشكلات المتبقية:** ينتظر المفتاح الصحيح في `N8N_INTERNAL_KEY` (`ERR-004`) وتفعيل `ENABLE_INTERNAL_TESTS=true`.

---

### 16. `WF-SYS-01` — Global Error Handler
- **التصنيف:** **`PARTIALLY TESTED`**
- **Workflow ID:** `BeQNft77lg4s782u`
- **Webhook Endpoints:** لا يوجد (`n8n Error Trigger` تلقائي)
- **صفحات الواجهة المرتبطة:** معلومات قراءة فقط في `/diagnostics`
- **التعديلات والعقد المعدّلة:** استبدال `__SMARTHIRE_MAIL_FROM__`, `__SMARTHIRE_TEST_MAILBOX__`, `__SMARTHIRE_ADMIN_EMAIL__` بـ `smart.hire.ai.test@gmail.com` في عقدة **`Email Admin`**، وربطه كـ `errorWorkflow` على جميع الـ 15 workflow الأخرى.
- **الأخطاء السابقة والإصلاحات:** فشل التنفيذ `#403` سابقًا بـ `No recipients defined` ← تم إصلاح البريد ونشره.
- **الخطوة التالية للاختبار:** افتح `WF-SYS-01` في محرر n8n واضغط **Test workflow** للتأكد من وصول تنبيه الخطأ التجريبي إلى `smart.hire.ai.test@gmail.com`.

---

## رابعًا: نقطة تحقق قاعدة البيانات الموثّقة لشركة NovaTech Egypt (Section 5 — Database Checkpoint)

تم التحقق من هذه الأرقام والمعرّفات مباشرة عبر اتصال TLS القرائي (`n8n_worker`) دون إنشاء أو تعديل أو حذف أي سجل:

- **الشركة النشطة:** `NovaTech Egypt` — `id = 78ccc173-460a-4014-b0aa-212ce9de2de7` (`status = active`)
- **الأعضاء النشطون (3 أعضاء):**
  1. `Test Admin` — `user_id = 189ad91c-8587-426d-a5de-821ea70c3bc6` (`role = company_admin`)
  2. `Test HR Manager` — `user_id = 340925ba-6896-4ecb-8fd2-2fd75ccfe5cf` (`role = hr_manager`)
  3. `Test Recruiter` — `user_id = 5eba656a-e0e6-4c24-b7a5-4114fb71a643` (`role = recruiter`)
- **الأقسام النشطة (4 أقسام — جميعها يديرها `340925ba-6896-4ecb-8fd2-2fd75ccfe5cf`):**
  1. `Data Analytics` — `2df5f154-9109-434b-ba7d-a0ee7b07cdd4`
  2. `Human Resources` — `b33f9c20-4f60-4fe5-b5b5-da7962365ed0`
  3. `Software Engineering` — `ca1cdb34-cff4-4f5a-874b-9969c9af34af`
  4. `AI & Automation` — `da5e95c8-92d3-4175-85a5-94d315060fed`
- **طلبات التوظيف (`operational.job_requisitions` — الإجمالي: `5`):**
  1. `b5238753-3bb1-412f-8b7a-ff4ed49f9d32` — `data enginer` — **`published`** — الميزانية: `100000 EGP` — الشواغر: `2`
  2. `89b26bad-7109-45a4-bf8e-176356f66f03` — `Data Analyst` — **`published`** — الميزانية: `40000 EGP` — الشواغر: `2`
  3. `1a5e9548-7f95-4bef-b950-152c1fdfa3aa` — `Data Analyst` — **`pending_approval`** *(جاهز لاختبار الاعتماد في `WF-01` بحساب `hr@example.test`!)* — الميزانية: `40000 EGP`
  4. `99a4c585-a18f-4652-bd1a-af46eedc21d0` — `Data Analyst` — **`published`** — الميزانية: `40000 EGP` — الشواغر: `2`
  5. `09d21b6c-b8be-45f9-82aa-33908beb706e` — `Data Analyst` — **`published`** — الميزانية: `40000 EGP` — الشواغر: `2`
- **الوظائف المنشورة (`operational.job_postings` — الإجمالي: `4`):**
  1. `4616aec0-d9fe-4a35-973d-1ddf0735cba1` (`Data Analyst` → مرتبط بالطلب `89b26bad-...`)
  2. `e24b7d36-9150-4a50-b7ba-63fe231188d0` (`data enginer` → مرتبط بالطلب `b5238753-...`)
  3. `40806d69-21ab-4799-bf7e-4dd3c9b464a6` (`Data Analyst` → مرتبط بالطلب `09d21b6c-...`)
  4. `3b9b91ba-084d-40d8-a0c1-ffe8424c7ddf` (`Data Analyst` → مرتبط بالطلب `99a4c585-...`)
- **المرشحون والطلبات والمستندات الحالية:**
  - **المرشحون (`1`):** `Mariam Hassan` (`mariam.hassan.test@example.com`) — `candidate_id = b176ed06-a0e4-4faf-84ab-5aa517b805a5`
  - **الطلبات (`1`):** `application_id = e8da408a-04e0-4160-8721-2a85f5cea6cc` — آخر مرحلة موثّقة: **`under_review`** (`ai_match_score = null` بسبب تشغيله قبل إصلاح نموذج FreeLLMAPI).
  - **المستندات المرفوعة (`1`):** `document_id = e69103b5-d560-48ad-9961-a407300aa9e2` (`document_type = resume`, `storage_path = 78ccc173-460a-4014-b0aa-212ce9de2de7/b176ed06-a0e4-4faf-84ab-5aa517b805a5/e8da408a-04e0-4160-8721-2a85f5cea6cc.pdf`).
- **بقية مراحل التوظيف في NovaTech حاليًا:**
  - المقابلات (`operational.interviews`): **`0`**
  - تقييمات المقابلات (`operational.interview_feedback`): **`0`**
  - عروض العمل (`operational.offers`): **`0`**
  - فحوص الخلفية (`operational.background_checks`): **`0`**
  - المرشحون المعينون (`hired`): **`0`**
- **سجلات توصيل الإشعارات (`automation.notification_delivery` — الإجمالي: `9`):**
  - **`1` بحالة `sent`:** `04e5e4b0-c99a-4518-ae73-71c7d269e777` (`approval.reminder:1a5e9548-...` في `2026-12-07T01:01:00.581Z`).
  - **`8` بحالة `failed`:** سجلات تاريخية من `2026-12-05` و`2026-12-06` قبل إصلاح عناصر البريد النائبة في `WF-13`.

---

## خامسًا: خطة الإجراءات التالية مرتبة حسب الأولوية القصوى ( لاستئناف العمل فورًا مع ChatGPT )

1. **[أولوية 1 — دقيقتان] تصحيح مفتاح `X-SmartHire-Internal-Key` في `frontend/.env.local` (`ERR-004`):**
   - اتبع القسم الأول من `CREDENTIAL_SETUP_AR.md` لاستبدال قيمة `__n8n_BLANK_VALUE_...` بالمفتاح السري الحقيقي في `N8N_PORTAL_KEY` و`N8N_INTERNAL_KEY` (وضبط `ENABLE_INTERNAL_TESTS=true` للاختبار الشامل).
2. **[أولوية 2 — دقيقة واحدة] استيراد عقدة `Call WF-04` المفقودة في `WF-03` (`ERR-007`):**
   - استورد الملف الجاهز `D:\front end smart hire\frontend\workflows_latest\fixes\WF-03___CV_Parsing_AI_Screening_WITH_CALL_WF04.json` داخل `WF-03` (`V2JyLP4DJRwuIS5Q`) في n8n واضغط **Save** ثم **Publish**.
3. **[أولوية 3 — دقيقة واحدة] تشغيل تطبيق Next.js على المنفذ `3005` وفتح `http://localhost:3005/health`:**
   - شغّل `npx.cmd next start -H 127.0.0.1 -p 3005` من مجلد `D:\front end smart hire\frontend` في PowerShell.
4. **[أولوية 4 — اختبار الذكاء الاصطناعي أولًا] اختبار `WF-02` + `WF-03` عبر `/careers/4616aec0-d9fe-4a35-973d-1ddf0735cba1`:**
   - قدّم المرشح الاصطناعي بملف PDF نصي، وراقب تنفيذ `WF-02` و`WF-03` في n8n للتأكد من نجاح استدلال `claude-sonnet-4-5` وحفظ `ai_match_score` الفعلي في قاعدة البيانات.
5. **[أولوية 5 — التحقق من الخدمات الخارجية] اختبار تقويم جوجل (`WF-05`) وحاوية Gotenberg (`WF-09`):**
   - تأكد من تشغيل حاوية `gotenberg` في Docker قبل الوصول إلى خطوة تسليم عرض العمل PDF (`WF-09`)، وتأكد من فعالية توكن OAuth لتقويم جوجل عند جدولة المقابلة (`WF-05`).
6. **[أولوية 6 — إتمام الدورة الكاملة] تنفيذ الخطوات 1 إلى 16 في `MANUAL_TESTING_GUIDE_AR.md`:**
   - أكمل رحلة المرشح من `pending_approval` حتى `hired` وإغلاق الوظيفة والتقارير، وحدّث `TEST_RESULTS.md` بنتائج النجاح النهائية.
