# بيان ملفات `workflows_latest/` — SmartHire AI

تاريخ الإنشاء: `2026-12-07`  
المسار الأصلي للنسخ الاحتياطية قبل التعديل (محفوظ دون أي تغيير): `D:\front end smart hire\backups\n8n_live_2026-12-07\`

---

## 1. ملخص حالة الملفات الـ 16 المصدّرة

جميع الملفات الـ 16 في هذا المجلد:
- خالية من أي مفاتيح سرية أو كلمات مرور أو `pinData` مضمّنة (`"pinData": {}`).
- تحتفظ بمراجع بيانات الاعتماد (`credentials: { id, name }`) ومفتاح Supabase العام (`role: "anon"` في عقد التحقق من JWT فقط).
- مضبوطة على `active: true` و`settings.errorWorkflow: "BeQNft77lg4s782u"` (في الـ 15 workflow التشغيلية).
- خالية تمامًا من أي عناصر نائبة من نوع `__SMARTHIRE_*__` (`0` متبقية).

---

## 2. تصنيف مصدر كل ملف (شفافية كاملة)

### أ) ملفات مصدّرة مباشرة من واجهة n8n الحية بعد النشر النهائي (`2026-12-07 04:24–04:27`) — 5 ملفات
هذه الملفات تم تنزيلها مباشرة عبر `Download` من محرر n8n بعد حفظ ونشر جميع تعديلات FreeLLMAPI والتقويم والروابط:
1. `WF-03___CV_Parsing_AI_Screening.json` (`V2JyLP4DJRwuIS5Q`) — يطابق النسخة المنشورة حاليًا على n8n (20 عقدة؛ انظر الملاحظة المهمة أدناه حول عقدة `Call WF-04`).
2. `WF-05___Interview_Scheduling.json` (`MEEmBEztUXgNsJEJ`) — 36 عقدة.
3. `WF-06___Interview_Evaluation.json` (`EvsD3jxHm1MyyubY`) — 17 عقدة.
4. `WF-07___Candidate_Decision.json` (`9cMBw3cFN86yXOTE`) — 22 عقدة.
5. `WF-09___Offer_Delivery_Acceptance.json` (`pwXgsWmnE9nncalz`) — 27 عقدة.

### ب) ملفات مبنية حتميًا من النسخة الحية لـ n8n (`2026-12-07 02:26`) مع نفس التعديلات المنشورة — 11 ملفًا
نظرًا لإيقاف أتمتة المتصفح بناءً على تعليمات التسليم النهائي، تم إنتاج هذه الملفات الـ 11 من النسخ الحية المسحوبة من n8n (وليست ملفات V3.2 القديمة) مع تطبيق التعديلات المنشورة فعليًا على n8n فقط (`settings.errorWorkflow = "BeQNft77lg4s782u"` واستبدال `__SMARTHIRE_N8N_WEBHOOK_BASE__` و`__SMARTHIRE_MAIL_FROM__`/`__SMARTHIRE_TEST_MAILBOX__`/`__SMARTHIRE_ADMIN_EMAIL__`). يمكن اختياريًا إعادة تنزيلها يدويًا من واجهة n8n (`... -> Download`) إذا رغبت في مطابقة حقل `versionId` الداخلي لـ n8n:
1. `WF-01___Job_Requisition_Management.json` (`32XGyvml4OtiJx3x`)
2. `WF-02___Candidate_Registration.json` (`AuTD7s5CrucMlN4x`)
3. `WF-04___Candidate_Shortlisting.json` (`0beHKDVxI6Rgx5Xi`)
4. `WF-08___Offer_Management.json` (`pGQbae9bdL7r9BlJ`)
5. `WF-10___Background_Verification.json` (`i33Hp1aUSMlefueQ`)
6. `WF-11___Ready_To_Hire.json` (`rw9XoxueKhhhlCyS`)
7. `WF-12___Job_Closure.json` (`9rw8Toa8RoicMnUi`)
8. `WF-13___Notifications_Reminders.json` (`GerQh3xUHS9PHJkF`)
9. `WF-14___Management_Reports.json` (`GDG7cqMEKkQ28EZn`)
10. `WF-SVC-01___Application_Stage_Transition.json` (`9DTeFeN9uWH03LHz`)
11. `WF-SYS-01___Global_Error_Handler.json` (`BeQNft77lg4s782u`)

---

## 3. ملاحظة مهمة حول `fixes/WF-03___CV_Parsing_AI_Screening_WITH_CALL_WF04.json`

أثناء مطابقة عدد العقد بين النسخة الاحتياطية الأصلية (`21` عقدة) والتصدير الحي الحالي لـ `WF-03` (`20` عقدة)، تبيّن أن النسخة المنشورة حاليًا من `WF-03` على n8n لا تحتوي على عقدة `Call WF-04` المتصلة بعد `Get Requisition` (بسبب استعادة الإصدار `09869bf8` ذي الـ 20 عقدة داخل n8n).

- الملف `WF-03___CV_Parsing_AI_Screening.json` في الجذر يمثّل الحالة الحية الفعلية الحالية على n8n بأمانة (`20` عقدة).
- الملف الجاهز للاستيراد `fixes/WF-03___CV_Parsing_AI_Screening_WITH_CALL_WF04.json` يحتوي على نفس إعدادات `claude-sonnet-4-5` وFreeLLMAPI كاملة **مع إعادة وصل عقدة `Call WF-04`** (`21` عقدة) لاستدعاء `/webhook/wf-04-prepare` تلقائيًا بعد نجاح الفحص الذكي.
