# الدليل العملي الكامل للاختبار اليدوي — SmartHire AI (`MANUAL_TESTING_GUIDE_AR.md`)

**الإصدار:** `0.2.0-staging` · **تاريخ التحديث:** `2026-12-07`  
**مسار التطبيق المعتمد:** `D:\front end smart hire\frontend`  
**رابط التشغيل المحلي:** `http://localhost:3005`  
**شركة الاختبار المسموح بها فقط:** **NovaTech Egypt** (`78ccc173-460a-4014-b0aa-212ce9de2de7`)  
**البريد والتقويم المركزي للاختبار:** `smart.hire.ai.test@gmail.com`

> [!IMPORTANT]
> **تنبيه مهم:** أداة `SmartHire_Test_Console` القديمة ملغاة تمامًا ولا تُستخدم في أي اختبار وظيفي. تُنفَّذ جميع العمليات التجارية عبر تطبيق Next.js الجديد فقط (`http://localhost:3005`)، وتُستخدم أمثلة `curl`/Postman في نهاية هذا الدليل حصريًا لتشخيص الخدمات الداخلية التي ليس لها واجهة مستخدم مباشرة (`WF-SVC-01`, `WF-SYS-01`, وإعادة تشغيل `WF-03`/`WF-13` المعزولة).

---

## 0. التجهيز المسبق قبل بدء الاختبار (5 دقائق)

1. **إصلاح مفتاح الهيدر في `.env.local` (`ERR-004`):**
   طبّق خطوات القسم الأول في `CREDENTIAL_SETUP_AR.md` لوضع القيمة الحقيقية لمفتاح `SmartHire Internal Auth` في `N8N_PORTAL_KEY` و`N8N_INTERNAL_KEY` داخل `D:\front end smart hire\frontend\.env.local`.
   - يُنصح أيضًا بضبط `ENABLE_INTERNAL_TESTS=true` أثناء الاختبار الشامل لتتمكن من ضغط أزرار الخطوات الداخلية يدويًا من الواجهة عند الحاجة.
2. **استيراد نسخة `WF-03` ذات الـ 21 عقدة (`ERR-007`):**
   افتح `WF-03` (`V2JyLP4DJRwuIS5Q`) في n8n ← قائمة `...` ← **Import from File** ← اختر:
   `D:\front end smart hire\frontend\workflows_latest\fixes\WF-03___CV_Parsing_AI_Screening_WITH_CALL_WF04.json`
   ثم اضغط **Save** ثم **Publish** (ليعمل الربط التلقائي `WF-03 -> WF-04`).
3. **تشغيل التطبيق على المنفذ `3005`:**
   ```powershell
   Set-Location "D:\front end smart hire\frontend"
   npx.cmd next start -H 127.0.0.1 -p 3005
   ```
   *(أو للتطوير الحي: `npx.cmd next dev -p 3005`)*.
4. **استخدام متصفح واحد ونطاق واحد:**
   افتح **Google Chrome** على `http://localhost:3005` واستمر على `localhost:3005` في كل الخطوات (لا تخلط بين `localhost` و`127.0.0.1` لأن ملفات تعريف الارتباط منفصلة بينهما).
5. **حسابات NovaTech Egypt المعتمدة للاختبار:**
   | الدور | البريد الإلكتروني | المعرّف (`user_id`) | الاستخدام الأساسي |
   |---|---|---|---|
   | **Admin** (`company_admin`) | `admin@example.test` | `189ad91c-8587-426d-a5de-821ea70c3bc6` | إنشاء الوظائف، اعتماد العروض (لغير منشئها)، التشخيص، الإغلاق القسري |
   | **HR Manager** (`hr_manager`) | `hr@example.test` | `340925ba-6896-4ecb-8fd2-2fd75ccfe5cf` | اعتماد طلبات الوظائف، المقابلات، قرار التعيين، إنشاء العرض، التحقق، تأكيد التوظيف، التقارير |
   | **Recruiter** (`recruiter`) | `recruiter@example.test` | `5eba656a-e0e6-4c24-b7a5-4114fb71a643` | إنشاء طلبات الوظائف، فرز القائمة المختصرة، جدولة المقابلات، رفع مستندات التحقق |
   | **Candidate** (مرشح خارجي) | بدون تسجيل دخول | — | التقديم من `/careers/[postingId]` والرد على العرض من `/offer/[token]` |

---

## الخطوة 1: فحص الصحة وتسجيل الدخول وعزل الشركات
- **الحساب:** بدون حساب أولًا، ثم `admin@example.test`
- **الصفحة:** `http://localhost:3005/health` ثم `http://localhost:3005/login`
- **الإجراء:**
  1. تحقق في `/health` أن `PostgreSQL Read Connection (TLS + CA)` و`Portal Header Auth` و`Internal Header Auth` كلها بحالة **Present / Configured** وأن قاعدة البيانات **Connected**.
  2. افتح `/login`، اضغط زر الملء السريع **Admin** (أو اكتب `admin@example.test`)، أدخل كلمة المرور، واضغط **Sign In / تسجيل الدخول**.
- **النتيجة المتوقعة:** التوجيه إلى `/dashboard` مع ظهور اسم الشركة النشطة **NovaTech Egypt** والدور `company_admin` وإحصائيات الشركة الحقيقية (`5` طلبات وظائف، `4` وظائف منشورة).

---

## الخطوة 2: إنشاء طلب توظيف جديد (`WF-01` — Create Requisition)
- **الحساب:** `admin@example.test` (`189ad91c-8587-426d-a5de-821ea70c3bc6`)
- **الصفحة:** `http://localhost:3005/jobs/new`
- **البيانات المدخلة:**
  - **Department:** `Data Analytics` (`2df5f154-9109-434b-ba7d-a0ee7b07cdd4`)
  - **Job Title:** `Senior BI & Data Analyst (Staging Test)`
  - **Employment Type:** `full_time` · **Work Mode:** `hybrid` · **Location:** `Cairo, Egypt`
  - **Headcount:** `1` · **Budget:** `45000` · **Currency:** `EGP`
  - **Description:** وصف لا يقل عن 30 حرفًا (مثلًا: `Responsible for SQL analytics, Power BI executive dashboards, Python ETL pipelines, and KPI modeling for NovaTech Egypt.`)
  - **Approvers:** اختر **Test HR Manager** (`340925ba-6896-4ecb-8fd2-2fd75ccfe5cf`) — *ممنوع اختيار نفس المنشئ*.
- **الزر:** **Submit Requisition / إرسال طلب الوظيفة**
- **الـ Workflow والعقد المنفّذة (`WF-01` — `32XGyvml4OtiJx3x`):**
  `A Webhook` → `A Validate` → `A JWT` → `A Create Requisition` (`operational.fn_create_requisition`) → `A Notify Approver` (`POST /webhook/wf-13-notify`) → `A Respond`
- **التغييرات المتوقعة في قاعدة البيانات:**
  ```sql
  SELECT id, title, status, budget, salary_currency, created_by
  FROM operational.job_requisitions
  WHERE company_id = '78ccc173-460a-4014-b0aa-212ce9de2de7'
  ORDER BY created_at DESC LIMIT 3;

  SELECT requisition_id, approver_user_id, status
  FROM operational.requisition_approvals
  ORDER BY created_at DESC LIMIT 3;
  ```
  - سجل جديد في `job_requisitions` بحالة `pending_approval`، وسجل في `requisition_approvals` بحالة `pending` للموافق `340925ba-...`، وإشعار `approval.requested` يصل إلى `smart.hire.ai.test@gmail.com`.
- **تشخيص الأعطال:**
  - `SELF_APPROVAL (409/422)`: تم اختيار نفس المستخدم المنشئ كموافق.
  - `UNAUTHORIZED (401)`: انتهت جلسة الدخول في المتصفح.

---

## الخطوة 3: اعتماد طلب الوظيفة ونشر الإعلان (`WF-01` — Decide Requisition)
- **الحساب:** سجّل الخروج من `admin@example.test` وسجّل الدخول بحساب **`hr@example.test`** (`Test HR Manager`)!
  *(ملاحظة: يمكنك أيضًا اعتماد الطلب المعلّق مسبقًا `1a5e9548-7f95-4bef-b950-152c1fdfa3aa` بالإضافة إلى الطلب الجديد).*
- **الصفحة:** `http://localhost:3005/jobs` ثم اضغط على طلب الوظيفة ذي الحالة `pending_approval` لفتح `/jobs/[id]`.
- **البيانات المدخلة:** تعليق اختياري: `Approved for immediate Q4 staging recruitment.`
- **الزر:** **Approve & Publish / موافقة ونشر**
- **الـ Workflow والعقد المنفّذة (`WF-01`):**
  `B Webhook` → `B Validate` → `B JWT` → `B Decide Requisition` (`operational.fn_decide_requisition`) → `B Approved?` → `B Notify Requester` (`WF-13`) → `B Respond`
- **التغييرات في قاعدة البيانات:**
  - تحديث `requisition_approvals.status = 'approved'`.
  - تحديث `job_requisitions.status = 'published'`.
  - إنشاء سجل جديد تلقائيًا في `operational.job_postings` بحالة `status = 'published'`، وظهوره فورًا في `/careers`.
- **تشخيص الأعطال:**
  - `NOT_PENDING_APPROVER (403)`: الحساب الحالي ليس الموافق المعيّن لهذا الطلب.

---

## الخطوة 4: تقديم مرشح خارجي مع سيرة ذاتية PDF (`WF-02` + تشغيل `WF-03` التلقائي)
- **الحساب:** **مرشح عام (Candidate)** — افتح نافذة تصفح خفي (Incognito) أو تبويبًا عامًا بدون الحاجة لتسجيل الدخول.
- **الصفحة:** `http://localhost:3005/careers` ثم اضغط على الوظيفة المنشورة لفتح `/careers/[postingId]` (مثلًا `http://localhost:3005/careers/4616aec0-d9fe-4a35-973d-1ddf0735cba1` أو إعلان الوظيفة الجديدة).
- **البيانات المدخلة:**
  - **Full Name:** `Omar Khaled Mostafa`
  - **Email:** `smart.hire.ai.test+omar1@gmail.com` *(غيّر الرقم عند كل تجربة جديدة لتجنب `duplicate: true`)*
  - **Phone:** `+201000000123`
  - **CV File:** ملف PDF نصي واضح (حجم أقل من 5MB) يحتوي على مهارات `SQL, Python, Power BI, Statistics, Cairo University`.
  - فعّل مربع الموافقة (**Consent**).
- **الزر:** **Submit Application / إرسال طلب التوظيف**
- **الـ Workflow والعقد المنفّذة (`WF-02` — `AuTD7s5CrucMlN4x`):**
  `A Webhook` → `A Validate` → `A Register Candidate & App` (`operational.fn_register_application`) → `A Upload CV to Storage` (bucket `cvs`) → `A Attach Document` (`operational.fn_attach_document`) → `A Call WF-03` (`/webhook/wf-03-screen-cv`) + `A Notify Recruiters` (`/webhook/wf-13-notify`) → `A Respond`
- **التغييرات في قاعدة البيانات والتخزين:**
  ```sql
  SELECT a.id AS application_id, a.candidate_id, a.stage, a.ai_match_score,
         a.ai_match_details->>'band' AS band, a.ai_match_details->>'model' AS model,
         a.ai_match_details->>'failure_reason' AS failure_reason
  FROM operational.applications a
  JOIN operational.candidates c ON c.id = a.candidate_id
  WHERE a.company_id = '78ccc173-460a-4014-b0aa-212ce9de2de7'
  ORDER BY a.created_at DESC LIMIT 5;
  ```
  - سجل في `operational.candidates`، سجل في `operational.applications` (`stage = 'under_review'` بعد الفحص)، ملف فعلي في Supabase Storage (`cvs`), وسجل في `operational.candidate_documents` (`document_type = 'resume'`).
- **تشخيص الأعطال:**
  - `HTTP 403`: مفتاح `N8N_PORTAL_KEY` في `.env.local` لا يطابق `SmartHire Internal Auth` في n8n، أو لم يتم عمل Restart لسيرفر Next.js.
  - `CV_UPLOAD_FAILED (502)`: تحقق من بيانات اعتماد `SmartHire Supabase` في n8n.

---

## الخطوة 5: التحقق من الفحص الذكي للسيرة الذاتية (`WF-03` — FreeLLMAPI)
- **الحساب:** `hr@example.test` أو `admin@example.test`
- **الصفحة:** `http://localhost:3005/applications` ثم افتح صفحة تفاصيل الطلب `/applications/[id]`
- **الإجراء:**
  - يعمل `WF-03` تلقائيًا فور انتهاء `WF-02` (يستغرق عادةً 10–45 ثانية عبر FreeLLMAPI).
  - حدّث الصفحة (أو اضغط زر **Run AI Screening / تشغيل الفحص الذكي** داخل `/applications/[id]` إذا أردت إعادة فحص طلب `Mariam Hassan` ذي المعرّف `e8da408a-04e0-4160-8721-2a85f5cea6cc` بشرط `ENABLE_INTERNAL_TESTS=true`).
- **الـ Workflow والعقد المنفّذة (`WF-03` — `V2JyLP4DJRwuIS5Q`):**
  `A Webhook` → `Context` → `Download CV` → `Is DOCX?` → `Extract PDF Text` → `Prepare AI Input` (`claude-sonnet-4-5`) → `Claude Extract & Match` (`http://host.docker.internal:3001/v1/messages`) → `Score & Validate` → `Save Screening` (`fn_save_screening`) + `Save Parsed Document` → `Get Requisition` → `Call WF-04`
- **النتيجة المتوقعة في الواجهة وقاعدة البيانات:**
  - ظهور درجة مطابقة رقمية حقيقية `ai_match_score` (بين `0` و`100` وليست `null`).
  - ظهور تفاصيل التقييم الستة (`required_skills`, `experience`, `education`, `extra_skills`, `language`, `certifications`) ونقاط القوة والملاحظات باللغة العربية في `/applications/[id]`.
  - في `candidate_documents.ai_extracted_data`: بيانات المهارات والخبرة والتعليم المستخرجة.
- **تشخيص الأعطال:**
  - إذا ظهر `ai_match_score = null` و`failure_reason = 'ai_output_invalid'`: افتح تنفيذ `WF-03` في n8n وافحص مخرجات عقدة `Claude Extract & Match`. إذا كان مزود `claude-sonnet-4-5` المجاني مزدحمًا أو أعاد نصًا فارغًا، غيّر `MODEL` في `Prepare AI Input` إلى `"qwen3.6-27b"` أو `"llama-3.3-70b"`.
  - إذا فشل ملف `.docx`: تأكد من تشغيل حاوية Gotenberg (`ERR-009`) أو اختبر بملف `.pdf`.

---

## الخطوة 6: فرز القائمة المختصرة واعتماد المرشح (`WF-04` — Shortlisting)
- **الحساب:** `hr@example.test` أو `recruiter@example.test`
- **الصفحة:** `http://localhost:3005/shortlist`
- **الإجراء:**
  1. اختر الوظيفة من القائمة المنسدلة واضغط **Load Ranked Candidates / عرض المرشحين المرتبين** (يستدعي `wf-04-list`).
  2. بجوار المرشح `Omar Khaled Mostafa` (أو `Mariam Hassan`)، اضغط زر **Approve to Shortlist / قبول في القائمة المختصرة** (أو **Exclude** مع كتابة سبب لا يقل عن 3 أحرف لتجربة الاستبعاد على مرشح آخر).
- **الـ Workflow والعقد المنفّذة (`WF-04` — `0beHKDVxI6Rgx5Xi`):**
  - العرض: `B Webhook` → `B JWT` → `B Fetch Candidates` → `B Respond`
  - القرار: `C Webhook` → `C JWT` → `C Review Shortlist` (`operational.fn_review_shortlist`) → `C Approved?` → `C Notify Candidate` (`WF-13`) + `C Call WF-05` (`/webhook/wf-05-propose`) → `C Respond`
- **التغييرات في قاعدة البيانات:**
  - تحوّل `operational.applications.stage` إلى `'shortlisted'`، وإضافة سجل انتقال في `operational.application_stage_history`.
  - إطلاق `WF-05` تلقائيًا لجدولة المقابلة!

---

## الخطوة 7: جدولة المقابلة وإدارتها وإكمالها (`WF-05` — Google Calendar)
- **الحساب:** `hr@example.test` أو `recruiter@example.test`
- **الصفحة:** `http://localhost:3005/interviews`
- **الإجراء:**
  1. تحقق من ظهور المقابلة المجدولة تلقائيًا بعد الخطوة 6 (أو من `/applications/[id]` اضغط **Propose Interview Slot** إذا كانت `ENABLE_INTERNAL_TESTS=true`).
  2. تحقق في Google Calendar لحساب `smart.hire.ai.test@gmail.com` من إنشاء حدث المقابلة الفعلي.
  3. في `/interviews`: جرّب **Reschedule / إعادة جدولة** (اختر تاريخًا مستقبليًا وسببًا) للتحقق من تحديث حدث Google Calendar، ثم اضغط **Mark Completed / تحديد كمكتملة** لتجهيز المقابلة للتقييم.
- **الـ Workflow والعقد المنفّذة (`WF-05` — `MEEmBEztUXgNsJEJ`):**
  - المقترح التلقائي: `A Webhook` → `Build Slots & FreeBusy Request` → `Google FreeBusy` → `Pick First Available Slot` → `Create Calendar Event` → `Save Interview` (`fn_schedule_interview`) → `Notify Candidate` + `Notify Interviewer`
  - الإدارة: `B Webhook` → `B JWT` → `B Manage Interview` (`fn_manage_interview`) → `B Update Event` / `B Request Feedback` (`/webhook/wf-06-request`)
- **التغييرات في قاعدة البيانات:**
  ```sql
  SELECT id, application_id, interviewer_user_id, status, scheduled_start, calendar_event_id, meeting_url
  FROM operational.interviews
  WHERE company_id = '78ccc173-460a-4014-b0aa-212ce9de2de7'
  ORDER BY created_at DESC LIMIT 5;
  ```
  - سجل في `operational.interviews` يحتوي على `calendar_event_id` حقيقي غير فارغ، ثم تتحول `status` إلى `'completed'`، وتتحول مرحلة الطلب إلى `'interviewing'`.
- **تشخيص الأعطال:**
  - خطأ OAuth في عقدة `Google FreeBusy` أو `Create Calendar Event`: أعد تسجيل الدخول بحساب Google داخل Credential `Google Calendar account` في n8n.

---

## الخطوة 8: تقييم المقابلة (`WF-06` — Interview Evaluation)
- **الحساب:** **المُقابل المعيّن للمقابلة** (`interviewer_user_id` الظاهر في بطاقة المقابلة — غالبًا `hr@example.test` لأنه مدير القسم `manager_user_id` في NovaTech).
- **الصفحة:** `http://localhost:3005/interviews/[id]/feedback` (بالضغط على **Submit Feedback / إرسال التقييم** بجوار المقابلة المكتملة في `/interviews`).
- **البيانات المدخلة:**
  - درجات من `1` إلى `5` للمحاور الخمسة (`Technical`, `Communication`, `Problem Solving`, `Culture Fit`, `Experience` — مثلًا: `5, 4, 5, 4, 5`).
  - **Recommendation:** `strong_hire` أو `hire`
  - **Comments:** `Strong SQL, Python, and Power BI portfolio demonstrated clearly.`
- **الزر:** **Submit Evaluation / إرسال التقييم**
- **الـ Workflow والعقد المنفّذة (`WF-06` — `EvsD3jxHm1MyyubY`):**
  `B Webhook` → `B Validate` → `B JWT` → `B Submit Feedback` (`operational.fn_submit_feedback`) → `B Check All Feedback` (`fn_aggregate_feedback`) → `B Call WF-07` (`/webhook/wf-07-prepare`) → `B Respond`
- **التغييرات في قاعدة البيانات:**
  - سجل جديد في `operational.interview_feedback`، وانطلاق `WF-07` تلقائيًا لتوليد ملخص دعم القرار بالذكاء الاصطناعي.

---

## الخطوة 9: مراجعة توصية الذكاء الاصطناعي وتسجيل قرار التوظيف البشري (`WF-07`)
- **الحساب:** `hr@example.test` أو `admin@example.test` (`HR_ROLES` فقط)
- **الصفحة:** `http://localhost:3005/decisions`
- **الإجراء:**
  1. انتظر 15–30 ثانية بعد إرسال التقييم (أو اضغط **Prepare AI Summary** إن رغبت)، وحدّث `/decisions` لرؤية توصية الذكاء الاصطناعي المسجّلة من FreeLLMAPI (`claude-sonnet-4-5`).
  2. اختر القرار البشري **Hire / تعيين** (مع ملاحظة اختيارية)، واضغط **Confirm Decision / تأكيد القرار**.
- **الـ Workflow والعقد المنفّذة (`WF-07` — `9cMBw3cFN86yXOTE`):**
  - التحضير الذكي: `A Webhook` → `A Gather Context` → `A Prepare AI Input` (`claude-sonnet-4-5`) → `A Claude Decision Support` (`:3001/v1/messages`) → `A Parse Suggestion` → `A Log Suggestion` (`automation.fn_log_event('decision.ai_suggestion')`) → `A Notify Decision Maker`
  - القرار البشري: `B Webhook` → `B JWT` → `B Decide Candidate` (`operational.fn_decide_candidate`) → `B Call WF-08` (`/webhook/wf-08-draft`)
- **التغييرات في قاعدة البيانات:**
  - سجل `event_type = 'decision.ai_suggestion'` في `automation.workflow_events`.
  - انتقال `operational.applications.stage` إلى `'offer'`.

---

## الخطوة 10: إنشاء عرض العمل واعتماده مع فصل الصلاحيات (`WF-08` — Offer Management)
- **الجزء (أ) — إنشاء العرض:**
  - **الحساب:** **`hr@example.test`** (`Test HR Manager` — مهم جدًا أن تنشئه بحساب HR حتى يتمكن `admin@example.test` من اعتماده لاحقًا لأن الموافقة الذاتية ممنوعة!).
  - **الصفحة:** `http://localhost:3005/offers`
  - **البيانات المدخلة:**
    - **Application:** طلب المرشح في مرحلة `offer`
    - **Job Title:** `Data Analyst`
    - **Base Salary:** `38000` *(يجب أن يكون أقل من أو يساوي سقف ميزانية الوظيفة `budget`!)*
    - **Currency:** `EGP` *(يجب أن يطابق عملة الوظيفة بالضبط)*
    - **Start Date:** تاريخ مستقبلي بعد أسبوعين (بصيغة `YYYY-MM-DD`)
    - **Valid Days:** `14`
    - **Benefits:** `Medical insurance, annual bonus, hybrid allowance`
    - **Terms:** `Standard NovaTech Egypt full-time employment contract`
  - **الزر:** **Create Offer / إنشاء العرض** (`wf-08-create` → ينشئ سجلًا في `operational.offers` بحالة `pending_approval`).

- **الجزء (ب) — اعتماد العرض:**
  - **الحساب:** سجّل الدخول بحساب **`admin@example.test`** (`company_admin` مختلف عن منشئ العرض!).
  - **الصفحة:** `http://localhost:3005/offers`
  - **الزر:** اضغط **Approve Offer / اعتماد العرض** بجوار العرض المعلّق.
- **الـ Workflow والعقد المنفّذة (`WF-08` — `pGQbae9bdL7r9BlJ`):**
  `C Webhook` → `C JWT` → `C Decide Offer` (`operational.fn_decide_offer`) → `C Approved?` → `C Call WF-09` (`/webhook/wf-09-deliver`) → `C Respond`
- **التغييرات في قاعدة البيانات:**
  - تحوّل `operational.offers.offer_status` إلى `'approved'` ثم تلقائيًا إلى `'sent'` عند انطلاق `WF-09`.
- **تشخيص الأعطال:**
  - `OVER_BUDGET`: الراتب أكبر من `budget` المحدد للوظيفة.
  - `SELF_APPROVAL`: محاولة اعتماد العرض بنفس حساب `admin@example.test` الذي أنشأه.

---

## الخطوة 11: تسليم عرض العمل PDF بالبريد وقبوله من المرشح (`WF-09`)
- **الجزء (أ) — التحقق من إرسال العرض (`WF-09` — Deliver):**
  - ينطلق `WF-09` تلقائيًا بعد اعتماد العرض (أو بزر **Deliver Offer** في `/offers` مع `ENABLE_INTERNAL_TESTS=true`).
  - **عقد `WF-09` (`pwXgsWmnE9nncalz`):** `A Webhook` → `A Mark Sent & Token` (`fn_mark_offer_sent`) → `A Render Offer HTML` → `A Gotenberg PDF` (`http://gotenberg:3000`) → `A Upload PDF` (bucket `offers`) → `A Attach PDF` → `A Send Offer Email` (`smart.hire.ai.test@gmail.com`).
  - **التحقق:** افتح بريد `smart.hire.ai.test@gmail.com`، ستجد إيميل عرض العمل مرفقًا بملف PDF وبداخله رابط الرد:
    `http://127.0.0.1:3005/offer/<64-hex-token>` (يمكنك فتحه على `http://localhost:3005/offer/<64-hex-token>`).
  - *تشخيص مهم:* إذا لم تكن حاوية Gotenberg تعمل، ستنبّهك صفحة `/offers` بوجود حدث `offer.delivery_failed` في `workflow_events`؛ شغّل حاوية Gotenberg (`ERR-009`) وأعد الإرسال.

- **الجزء (ب) — قبول العرض من المرشح (`WF-09` — Respond):**
  - **الحساب:** **مرشح عام (بدون تسجيل دخول)**
  - **الصفحة:** افتح الرابط المرسل في الإيميل `/offer/[token]`
  - **الزر:** اضغط **Accept Offer / قبول العرض** ثم أكّد القرار.
  - **عقد `WF-09`:** `B Webhook` → `B Offer Response` (`operational.fn_offer_response`) → `B Accepted?` → `B Notify Accepted` (`WF-13`) + `B Call WF-10` (`/webhook/wf-10-start`) → `B Respond`
  - **التغييرات في قاعدة البيانات:**
    - `operational.offers.offer_status = 'accepted'`
    - `operational.applications.stage = 'offer_accepted'` ثم انطلاق فحص الخلفية تلقائيًا!

---

## الخطوة 12: التحقق من الخلفية ورفع المستندات الإلزامية (`WF-10`)
- **الحساب:** `recruiter@example.test` أو `hr@example.test` للرفع، ثم `hr@example.test` أو `admin@example.test` للمراجعة النهائية.
- **الصفحة:** `http://localhost:3005/background-checks`
- **الإجراء:**
  1. تأكد من وجود سجل التحقق المفتوح تلقائيًا بعد قبول العرض (أو اضغط **Start Background Check**).
  2. ارفع مستندَين تجريبيين (PDF أو PNG أقل من 8MB) — **كلا النوعين إلزامي لاجتياز شرط `WF-11`**:
     - المستند الأول: `doc_type = identity` (بطاقة هوية تجريبية) → اضغط **Upload Document** (`wf-10-upload`).
     - المستند الثاني: `doc_type = education` (شهادة تخرج تجريبية) → اضغط **Upload Document** (`wf-10-upload`).
  3. في نموذج المراجعة (`Review Check`)، اختر الحالة **`passed`** وأدخل ملاحظة: `Identity and university degree verified in staging.` ثم اضغط **Save Review / حفظ المراجعة** (`wf-10-review`).
- **الـ Workflow والعقد المنفّذة (`WF-10` — `i33Hp1aUSMlefueQ`):**
  - الرفع: `B Webhook` → `B JWT` → `B Get Upload Target` → `B Upload to Storage` (bucket `docs`) → `B Attach Document`
  - المراجعة: `C Webhook` → `C JWT` → `C Update Check` (`fn_update_background_check`) → `C Call WF-11` (`/webhook/wf-11-check`)
- **التغييرات في قاعدة البيانات:**
  - سجلان في `operational.candidate_documents` (`identity` و`education`)، وتحديث `operational.background_checks.status = 'passed'`، ثم انتقال الطلب تلقائيًا عبر `WF-11` إلى مرحلة `'ready_to_hire'`.

---

## الخطوة 13: فحص الجاهزية وتأكيد التعيين النهائي (`WF-11` — Ready to Hire)
- **الحساب:** `hr@example.test` أو `admin@example.test`
- **الصفحة:** `http://localhost:3005/ready-to-hire`
- **الإجراء:**
  1. تحقق من ظهور المرشح في قائمة الجاهزين للتعيين مع اكتمال جميع الشروط (`Offer Accepted`, `Background Passed`, `Identity + Education Uploaded`). *(إن لزم، اضغط **Run Readiness Check** لاستدعاء `wf-11-check`)*.
  2. اضغط زر **Confirm Final Hire / تأكيد التعيين النهائي**.
- **الـ Workflow والعقد المنفّذة (`WF-11` — `rw9XoxueKhhhlCyS`):**
  `B Webhook` → `B JWT` → `B Confirm Hire` (`operational.fn_confirm_hire`) → `B Notify HR` (`WF-13`) + `B Call WF-12` (`/webhook/wf-12-evaluate`) → `B Respond`
- **التغييرات في قاعدة البيانات:**
  - تحديث `operational.applications.stage = 'hired'` و`status = 'hired'`.
  - إذا اكتمل عدد الشواغر (`headcount = 1`)، يقوم `WF-12` بتقييم أو إغلاق الوظيفة تلقائيًا!

---

## الخطوة 14: إغلاق الوظيفة (`WF-12` — Job Closure)
- **الحساب:** `hr@example.test` أو `admin@example.test` (`force = true` متاح لـ `admin@example.test` فقط عند وجود عناصر معلّقة)
- **الصفحة:** `http://localhost:3005/jobs/[id]`
- **الإجراء:**
  - إذا لم تُغلق الوظيفة تلقائيًا (مثلًا لأن `headcount = 2` وتم تعيين مرشح واحد فقط)، اختر سبب الإغلاق `filled` أو `closed` (وفعّل **Force Close** إذا كنت مسجلًا كـ `Admin`) ثم اضغط **Close Requisition / إغلاق الوظيفة**.
- **الـ Workflow والعقد المنفّذة (`WF-12` — `9rw8Toa8RoicMnUi`):**
  `B Webhook` → `B JWT` → `B Close Requisition` (`operational.fn_close_requisition`) → `B Notify Report` (`WF-13`) → `B Respond`
- **التغييرات في قاعدة البيانات:**
  - تحديث `operational.job_requisitions.status = 'closed'` (أو `'filled'`) وإغلاق إعلانات `job_postings` المرتبطة بها بحيث تختفي من `/careers`.

---

## الخطوة 15: التقارير التنفيذية وتصدير CSV (`WF-14` — Management Reports)
- **الحساب:** `hr@example.test` أو `admin@example.test`
- **الصفحة:** `http://localhost:3005/reports`
- **الإجراء:**
  1. اختر الفترة الزمنية (مثلًا آخر 90 يومًا) واضغط **Generate Live Report / توليد التقرير الحي** (يستدعي `wf-14-report`).
  2. اضغط **Export CSV / تصدير CSV** لتنزيل ملف البيانات التحليلية من `/api/reports/export`.
- **الـ Workflow والعقد المنفّذة (`WF-14` — `GDG7cqMEKkQ28EZn`):**
  `M Webhook` → `M Validate` → `M JWT` → `M Fetch KPIs` (`reporting.fn_report_kpis`) → `M Respond`
- **النتيجة المتوقعة:** عرض مؤشرات الأداء المحدثة متطابقة مع أعداد الوظائف والطلبات والتعيينات الفعلية في قاعدة البيانات.

---

## الخطوة 16: اختبار الإشعارات والخدمات الداخلية ومعالج الأخطاء (`WF-13`, `WF-SVC-01`, `WF-SYS-01`)

> [!NOTE]
> يُستخدم القسم التالي للتحقق الإداري من `/diagnostics` أو عبر أوامر `curl` المباشرة للخدمات التي لا يملك المستخدم العادي واجهة لها.

### أ) من واجهة التشخيص الإدارية (`/diagnostics` — بحساب `admin@example.test` مع `ENABLE_INTERNAL_TESTS=true`):
1. افتح `http://localhost:3005/notifications` واضغط **Send Test Notification** لاختبار `wf-13-notify`، ثم تحقق من وصول البريد إلى `smart.hire.ai.test@gmail.com` وتحول السجل في `automation.notification_delivery` إلى `status = 'sent'`.
2. افتح `http://localhost:3005/diagnostics`:
   - راجع سجل الطلبات (HTTP status، زمن الاستجابة، والردود المنقّحة الخالية من الأسرار).
   - اختبر أداة **`WF-SVC-01` Stage Transition** على طلب اختباري فقط (مع سبب واضح)، وتحقق من ظهور الانتقال في `operational.application_stage_history`.

### ب) أوامر PowerShell / Postman المباشرة للتشخيص المعزول فقط (بدون كشف المفاتيح):
```powershell
# 1) فحص إعادة تشغيل WF-03 مباشرة على طلب Mariam Hassan الموجود في NovaTech
$headers = @{
  "X-SmartHire-Internal-Key" = "<PUT_YOUR_REAL_INTERNAL_KEY>"
  "Content-Type"             = "application/json"
}
$body = @{
  company_id     = "78ccc173-460a-4014-b0aa-212ce9de2de7"
  application_id = "e8da408a-04e0-4160-8721-2a85f5cea6cc"
  document_id    = "e69103b5-d560-48ad-9961-a407300aa9e2"
} | ConvertTo-Json

Invoke-RestMethod -Method Post `
  -Uri "https://dinner-coexist-devourer.ngrok-free.dev/webhook/wf-03-screen-cv" `
  -Headers $headers -Body $body
```

### ج) التحقق من `WF-SYS-01` (معالج الأخطاء العام — بدون Webhook):
- `WF-SYS-01` (`BeQNft77lg4s782u`) يعمل عبر `Error Trigger` ومرتبط بجميع الـ 15 workflow.
- للتحقق منه دون إفساد أي workflow: افتح `WF-SYS-01` في محرر n8n واضغط **Test workflow** (أو راقب تبويب **Executions** عند حدوث أي خطأ غير معالج في بيئة الاختبار) وتأكد من وصول رسالة التنبيه الإدارية إلى `smart.hire.ai.test@gmail.com`.
