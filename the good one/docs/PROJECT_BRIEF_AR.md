# SmartHire AI — Frontend handoff

## الهدف
مشروع تخرج SaaS متعدد الشركات لإدارة التوظيف من طلب الوظيفة إلى التعيين والإغلاق. الهدف الحالي: واجهة كاملة قابلة للاستخدام محلياً مع البيانات التجريبية الحقيقية وn8n وSupabase الموجودين، وليس إطلاقاً تجارياً أو إعادة بناء Backend. لا تستعمل بيانات مرشحين حقيقية. لا تعدل الداتابيز أو Workflows دون تقرير واضح وموافقة الفريق.

## مصادر الحقيقة بالترتيب
1. تصدير النسخ الحالية من n8n وschema dump حديثة إن أضيفا إلى live/ (التعديلات اليدوية بعد 4 ديسمبر ليست موجودة بالضرورة في الحزمة).
2. reference/v32/workflows: 16 قالب V3.2 بتاريخ 4 ديسمبر 2026، وليست نسخ محرر n8n الحية؛ تحتوي placeholders واعتمادات غير مربوطة. لا تعيد استيرادها في n8n الحالي.
3. docs/api-contracts.json وapi-contracts.md: استخراج آلي من هذه القوالب، 28 مسار POST مميز، يتضمن الكود والاستجابات، لا يعد OpenAPI أو اختباراً حياً.
4. reference/test-console/SmartHire_Test_Console: خادم Node وواجهة اختبار سابقة؛ اقرأ server.mjs وpublic/catalog.js وpublic/app.js لفهم API proxy وحقول الطلبات وقراءة البيانات. ليست المنتج النهائي ولا تغطي كل سلوك النظام.
5. backend/: SQL تاريخية للهيكل الأساسي والتوافق والأمان. لا تنفذها مجدداً على المشروع العامل. backend/SmartHire_AI_17_Tables.sql بديل تاريخي، وليس خطوة إضافية في ترتيب migrations.

## البيئة الحالية
Supabase project ref: ozmdftyonxydqdzbcawx
Supabase URL: https://ozmdftyonxydqdzbcawx.supabase.co
n8n production webhook base: https://dinner-coexist-devourer.ngrok-free.dev/webhook (يتطلب تشغيل ngrok وn8n ونشر المسارات). استخدم /webhook-test فقط مع Listen for test event.
Frontend local: http://localhost:3000 (أوقف Test Console القديمة عند تشغيل الجديدة على نفس البورت).
PostgreSQL pooler: aws-1-eu-west-1.pooler.supabase.com:5432, database postgres, username n8n_worker.ozmdftyonxydqdzbcawx; استخدم سر الاتصال محلياً فقط. تحقق من صلاحيات read-only إن استخدمته لطبقة القراءة. TLS verification مع شهادة CA الرسمية. لا تعطّل التحقق من الشهادة.
Gmail staging mailbox: smart.hire.ai.test@gmail.com. SMTP credential في n8n؛ لا تضع App Password في Frontend. Google Calendar OAuth في n8n. FreeLLMAPI/Anthropic-compatible endpoint وGotenberg خدمات مستقلة؛ الاتصال الفعلي والموديلات غير مثبتة بالكامل. Power BI يستخدم analytics views؛ لا تخترع تقارير مدمجة أو credentials غير موجودة.

## Snapshot حي للهيكل (6 ديسمبر 2026، استعلام قراءة فقط)
18 جدولاً مخصصاً: operational (15)، automation (3). RLS مفعّل على كل الـ18. 14 view: reporting (4)، analytics (10). 45 function عبر operational (33)، automation (10)، reporting (1)، smarthire_private (1). لا يشمل هذا العد دوال Supabase المدارة أو public event trigger. Storage buckets: cvs, offers, docs وكلها private.
- operational: profiles, companies, company_members, departments, job_requisitions, requisition_approvals, job_postings, candidates, candidate_documents, applications, application_stage_history, interviews, interview_feedback, offers, background_checks.
- automation: audit_logs, workflow_events, notification_delivery.
- reporting: vw_application_details, vw_candidate_360, vw_company_overview, vw_job_overview.
- analytics: dim_candidate, dim_company, dim_date, dim_department, dim_requisition, fact_applications, fact_interviews, fact_job_postings, fact_offers, fact_stage_transitions.
- NovaTech Egypt: 78ccc173-460a-4014-b0aa-212ce9de2de7 (3 active members).
- Nile Solutions: a630db77-7ece-4e0f-b11b-15aaec94dfda (3 active members).
- Delta Analytics: b7b3b929-9cda-45b6-bc2e-a3215a913b60 (0 active members عند الفحص؛ لا تنشئ عضويات تلقائياً).
- Existing test logins: admin@example.test, hr@example.test, recruiter@example.test. Passwords not included. Role is determined by company_members, not JWT role=authenticated. Other role types: hiring_manager, interviewer. Membership must be active and company-scoped.

## دورة التوظيف
WF-01 طلب التوظيف والموافقة ونشر الوظيفة. creator cannot self-approve; assigned approvers only.
WF-02 تقديم المرشح عبر posting_id منشور + PDF/DOCX + consent؛ لا تثق في company_id من المتقدم.
WF-03 استخراج وتحليل CV؛ fallback/manual review إذا فشل AI.
WF-04 ترتيب المرشحين واختيارهم/استبعادهم.
WF-05 المقابلات والتقويم وإعادة الجدولة والإلغاء.
WF-06 التقييم البشري للمقابلات.
WF-07 اقتراح وقرار التوظيف البشري، لا قرار تلقائي من AI.
WF-08 إعداد العرض المالي وموافقته.
WF-09 تسليم العرض ورابط الرد الخاص بالمرشح.
WF-10 رفع مستندات التحقق ومراجعتها.
WF-11 فحص الجاهزية وتأكيد التعيين.
WF-12 تقييم وإغلاق طلب التوظيف.
WF-13 الإشعارات والتذكيرات؛ استدعاءات داخلية وليس مجرد نجاح HTTP.
WF-14 تقارير الإدارة.
WF-SVC-01 انتقال مراحل الطلب؛ internal فقط.
WF-SYS-01 Error Trigger؛ ليس HTTP endpoint.

Application stages (لا تخلط مع requisition status أو offer status): applied → pre_screening → under_review → shortlisted → interview → offer → offer_accepted → background_check → ready_to_hire → hired. rejected/withdrawn حالات نهائية حسب الدالة. تحقق من الانتقالات الفعلية في SQL؛ لا تفرض ترتيب UI يتجاوز الدالة.

## حالة الاختبار
WF-01 إنشاء وموافقة ونشر تم التحقق منها من DB. آخر موافقة يدوية سجلت posting_id=4616aec0-d9fe-4a35-973d-1ddf0735cba1. لم نثبت نجاح كل Workflows. آخر فحص للإشعارات خلال الاختبار وجد 8 failed و0 sent لشركة NovaTech. خطأ WF-02 في Test Console: Portal Header Auth name/key missing in .env؛ رفع الملف وتحليل CV لم يثبتا بعد. قد توجد placeholders في روابط n8n أو إعدادات AI/Calendar/Storage. راجع Executions وDB قبل أي إعادة محاولة ذات آثار جانبية. لا تستخدم الـ UI لتزوير نجاح.

## تسليم الفريق وإدارة الإصدارات
يُبنى تطبيق Next.js واحد قابل للتشغيل محلياً، ويُسلّم كـ Source Code كامل وZIP للتثبيت على Windows، بالإضافة إلى مستودع GitHub خاص لمشاركة الكود والتحديثات. GitHub ليس استضافة للموقع؛ كل عضو يشغّل localhost:3000 ويضبط إعداداته المصرح بها في .env.local. لا تُرفع الأسرار أو بيانات الاختبار الخاصة. لا يُنشر الموقع للعامة في هذه المرحلة.
