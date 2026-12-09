# SmartHire AI — نظام توظيف ذكي

**عبد الرحمن محمد** — مشروع ضمن مبادرة DEPI (Digital Egypt Pioneers Initiative).

العرض التقديمي للمشروع: [docs/smarthire-presentation.pdf](docs/smarthire-presentation.pdf)

منصة توظيف متعددة الشركات: الشركة تنشر وظيفة، المرشح يقدّم، والنظام يفرز السير الذاتية آليًا، يرتب المرشحين، يجدول المقابلات، يجمع التقييمات، ويوصل لقرار وعرض عمل. الواجهة عربية بالكامل.

المشروع نسخة تجريبية عاملة، والبيانات الحالية بيانات تجريبية وليست إنتاجية.

## إيه اللي بيعمله المشروع

1. الشركة تنشر وظيفة بشروطها.
2. المرشح يسجّل ويقدّم على الوظيفة.
3. النظام يقرأ السيرة الذاتية ويفرزها بالذكاء الاصطناعي ويحسب درجة مطابقة.
4. المرشحين المؤهلين يترتبوا، ومسؤول التوظيف يختار اللي يكمل.
5. النظام يجدول المقابلات ويجمع التقييمات.
6. في الآخر قرار، وعرض عمل، ومتابعة لحد ما الوظيفة تتقفل.

## اللي جوه الريبو

| المسار | إيه اللي فيه |
| --- | --- |
| `src/` | تطبيق Next.js كامل: الصفحات ومسارات الـAPI والمكونات وملف `middleware.ts` |
| `SmartHire_Backend_SQL/` | سكربتات قاعدة البيانات على Supabase، من 00 لـ05، ومعاهم `README.txt` بترتيب التشغيل |
| `n8n-workflows/` | الـ16 ووركفلو النهائيين بصيغة JSON، ومعاهم أدلة PDF وmd وسجل التعديلات |
| `tests/` | اختبارات الحماية والصلاحيات والمدخلات |
| `scripts/` | سكربت مساعد للتغليف المحلي |
| `INSTALL_AR.md` و`CREDENTIAL_SETUP_AR.md` و`TEAM_SETUP_AR.md` | أدلة التنصيب والإعداد بالعربي |
| `*.cmd` | سكربتات ويندوز: تنصيب، بناء، تشغيل |

## المتطلبات قبل ما تبدأ

1. Node.js إصدار 20.18 أو أحدث، ومعاه npm 10 أو أحدث.
2. حساب Supabase (قاعدة البيانات والتخزين والمصادقة).
3. n8n شغّال عندك، نسخة حديثة.
4. Git (اختياري، لو هتنزّل بـ clone).

## 1. نزّل المشروع

فيه طريقتين، اختار واحدة:

1. من صفحة الريبو اضغط زر **Code** الأخضر، وبعدين **Download ZIP**، وفك الضغط في أي مجلد.
2. أو من الـ terminal:

```
git clone https://github.com/abdo2632002/N8N-graduation-project-AI-Recruitment-Pipeline-Screen-Rank-Schedule-.git
cd N8N-graduation-project-AI-Recruitment-Pipeline-Screen-Rank-Schedule-
```

## 2. إعداد قاعدة البيانات على Supabase

1. اعمل مشروع جديد على Supabase، واستنى لحد ما يخلص التجهيز.
2. افتح **SQL Editor** في المشروع.
3. شغّل ملفات مجلد `SmartHire_Backend_SQL/` بالترتيب، كل ملف لوحده، واقرأ `README.txt` اللي جواه الأول لأنه بيشرح الترتيب والأرقام المتوقعة:
   - `01_remaining_tables.sql`
   - `02_functions_triggers_events.sql`
   - `03_reporting_analytics.sql`
   - `04_verify_and_smoke_test.sql` (اختبار، بيعمل rollback في الآخر)
   - `05_catalog_report.sql` (تقرير فقط)
4. ملف `00_baseline_fresh_database_only.sql` لقاعدة فاضية جديدة بس. لو عندك جداول موجودة بالفعل متشغّلوش.
5. لو أي ملف رجّع خطأ، وقف عنده وصلّحه قبل اللي بعده.

## 3. متغيرات البيئة

1. انسخ ملف المثال:

```
cp .env.example .env.local
```

2. افتح `.env.local` واملأ القيم من مشروعك على Supabase. المتغيرات اللي في الملف:

| المتغير | إيه اللي تحطه فيه |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | رابط مشروعك على Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | المفتاح العام (publishable) من إعدادات الـAPI |
| `DATABASE_URL` | رابط اتصال Postgres من Supabase، بكلمة سر مستخدم `n8n_worker` |
| `PG_CA_FILE` | مسار شهادة SSL، الافتراضي `./prod-ca-2021.crt` |
| `N8N_WEBHOOK_BASE` | رابط الـwebhook بتاع n8n، لازم ينتهي بـ`/webhook` |
| `N8N_INTERNAL_HEADER_NAME` و`N8N_INTERNAL_KEY` | اسم الهيدر الداخلي وقيمته، اللي التطبيق بيبعتها لـn8n |
| `N8N_PORTAL_HEADER_NAME` و`N8N_PORTAL_KEY` | نفس الفكرة للبوابة |
| `APP_URL` | عنوان التطبيق، محليًا `http://localhost:3000` |
| `TEST_COMPANY_IDS` | معرّفات الشركات التجريبية |
| `ENABLE_INTERNAL_TESTS` و`ENABLE_TEST_WEBHOOKS` | خليهم `false` لحد ما تتأكد من الإعداد |
| `SUPABASE_SERVICE_ROLE_KEY` | اختياري، لتحميل الملفات من الـStorage |
| `N8N_EDITOR_URL` | اختياري، رابط محرر n8n |

3. ممنوع ترفع `.env.local` على GitHub. الملف مستبعد في `.gitignore`، وخلي أي مفتاح سرّي بره الريبو.

## 4. شهادة SSL للاتصال بقاعدة البيانات

1. من Supabase: **Project Settings** ثم **Database** ثم نزّل شهادة SSL.
2. سمّي الملف `prod-ca-2021.crt` وحطه في جذر المشروع، جنب `package.json`.
3. الملف ده مش موجود في الريبو ومستبعد في `.gitignore`، لازم تجيبه بنفسك، وإلا الاتصال بقاعدة البيانات هيفشل.

## 5. التنصيب والتشغيل

1. نصّب الحزم:

```
npm ci
```

2. شغّل التطبيق في وضع التطوير:

```
npm run dev
```

3. افتح المتصفح على `http://127.0.0.1:3000`.

أوامر تانية موجودة في `package.json`:

| الأمر | بيعمل إيه |
| --- | --- |
| `npm run build` | بناء نسخة الإنتاج |
| `npm run start` | تشغيل نسخة الإنتاج على 127.0.0.1:3000 |
| `npm run test` | اختبارات vitest |
| `npm run typecheck` | فحص أنواع TypeScript |
| `npm run lint` | فحص الكود |

على ويندوز تقدر تستخدم السكربتات الجاهزة بدل الأوامر: `INSTALL_WINDOWS.cmd` للتنصيب، `BUILD_WINDOWS.cmd` للفحص والبناء، `START_WINDOWS.cmd` للتشغيل، و`START_PRODUCTION_WINDOWS.cmd` لتشغيل نسخة الإنتاج.

## 6. استيراد الووركفلو في n8n

مجلد `n8n-workflows/` فيه 16 ووركفلو، أسماءهم بتبدأ بـ`WF-` وبعدها رقم الووركفلو واسمه، مثال `WF-01-job-requisition-management.json`:

- من `WF-01-job-requisition-management.json` (طلب وظيفة) لحد `WF-14-management-reports.json` (تقارير).
- ومعاهم `WF-SVC-01-application-stage-transition.json` (تغيير مرحلة الطلب) و`WF-SYS-01-global-error-handler.json` (معالج الأخطاء العام).

خطوات الاستيراد:

1. افتح n8n، ومن القائمة اختار **Import from File**، واختار ملف JSON من المجلد.
2. كرر الخطوة مع كل الووركفلو الـ16.
3. راجع كل ووركفلو بعد الاستيراد واربط الكريدنشالز بتاعته. الووركفلو بتستخدم الأنواع دي:
   - Postgres: لقاعدة بيانات Supabase، نفس بيانات `DATABASE_URL`.
   - Supabase: لمشروع Supabase بتاعك.
   - Header Auth: للهيدر الداخلي بين التطبيق وn8n، نفس `N8N_INTERNAL_HEADER_NAME` و`N8N_INTERNAL_KEY`.
   - Google Calendar OAuth2: لجدولة المقابلات.
   - SMTP: لإرسال الإيميلات.
   - OpenRouter وAnthropic: لمفاتيح نماذج الذكاء الاصطناعي المستخدمة في الفرز والتقييم.
4. فعّل الووركفلو بعد ما تربط الكريدنشالز، وخد رابط الـwebhook بتاع كل ووركفلو وحطه في `N8N_WEBHOOK_BASE` في `.env.local`.

## 7. الوثائق

1. `n8n-workflows/` فيه دليل الباك اند (`SmartHire_Backend_Guide_AR.pdf`) بالجداول والـAPI والصلاحيات، ودليل المشروع (`smarthire-guide-ar.pdf` و`smarthire-guide-ar.md`)، و`README-AR.md` لشرح المجلد، وسجل التعديلات (`smarthire-all-patches-1-6.txt` و`smarthire-patch-6.txt`).
2. `INSTALL_AR.md` للتنصيب خطوة بخطوة.
3. `CREDENTIAL_SETUP_AR.md` لإعداد المفاتيح والكريدنشالز.
4. `TEAM_SETUP_AR.md` لإعداد فريق العمل وبيئات كل واحد.
5. `MANUAL_TESTING_GUIDE_AR.md` لاختبار النظام يدويًا.
6. `N8N_BACKEND_FIX_GUIDE.md` و`WORKFLOW_INTEGRATION.md` لربط الووركفلو بالباك اند.
7. `API_INTEGRATION_GUIDE.md` لمسارات الـAPI.

## ملاحظات

1. البيانات اللي بتيجي مع قاعدة البيانات تجريبية، مفيش بيانات حقيقية.
2. تعريفات دوال الـRPC وسياسات الـRLS مش موجودة في الريبو، هي موجودة في قاعدة البيانات نفسها.
3. مفيش أي مفاتيح أو كلمات مرور حقيقية في الريبو. أي مفتاح بتحتاجه بيتحط في `.env.local` عندك بس.
