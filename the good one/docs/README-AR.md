# ملفات SmartHire - إيه هو كل ملف وفين مكانه

## أ) ملفات الـworkflows (مجلد `SmartHire_V32_Preflight_Fixes/`)

كل ملف هنا هو تصدير من الـn8n الحيّ. حطّه في `SmartHire_V32_Preflight_Fixes/` بنفس الاسم بالظبط (استبدل القديم):

| الملف | إيه هو |
| --- | --- |
| `WF-01_Job_Requisition_Management.json` | **مش موجود في التسليم ده** — تصديره من الـAPI بيرجع 404 حاليًا. صدّره من واجهة n8n (Download) وحدّثه بنفسك. |
| `WF-02_Candidate_Registration.json` | تسجيل المرشح والتقديم. |
| `WF-03_CV_Parsing_AI_Screening.json` | قراءة الـCV والفرز (فيه استخراج DOCX اللي اتضاف). |
| `WF-04_Candidate_Shortlisting.json` | الشورت ليست. |
| `WF-05_Interview_Scheduling.json` | جدولة المقابلات (فيه `Raise No Interviewer` الجديد). |
| `WF-06_Interview_Evaluation.json` | تقييم المقابلات. |
| `WF-07_Candidate_Decision.json` | قرار المرشح. |
| `WF-08_Offer_Management.json` | إدارة العروض (اتشال منه النداء التلقائي لـWF-09). |
| `WF-09_Offer_Delivery_Acceptance.json` | تسليم العرض والقبول (إصلاحات المرسل واللينك والمرفق). |
| `WF-10_Background_Verification.json` | فحص الخلفية. |
| `WF-11_Ready_To_Hire.json` | الجاهزية والتوظيف. |
| `WF-12_Job_Closure.json` | إغلاق الوظيفة. |
| `WF-13_Notifications_Reminders.json` | الإشعارات والتذكيرات. |
| `WF-14_Management_Reports.json` | تقارير الإدارة. |
| `WF-SVC-01_Application_Stage_Transition.json` | تحويل مرحلة الطلب. |
| `WF-SYS-01_Global_Error_Handler.json` | معالج الأخطاء العام. |

ملاحظة مهمة: كل ملفات الـworkflows دي فيها المفتاح `REPLACE_WITH_SUPABASE_ANON_KEY` بدل الـJWT الحقيقي (زي ما الريبو متعوّد). الـinstance الحيّ لسه فيه المفتاح مكتوب جوه الـworkflows — دي حاجة محتاجة تتظبط من ناحية الـn8n نفسه (credentials بدل القيمة المكتوبة).

## ب) ملفات الـpatch (في جذر الريبو، مش بتتحط جوه مجلد)

| الملف | إيه هو |
| --- | --- |
| `smarthire-patch-6.txt` | آخر 4 كوميتات بس (كود التطبيق + 3 ملفات workflows). استخدمه لو الـpatches 1–5 متطبّقة عندك. |
| `smarthire-all-patches-1-6.txt` | **الملف الكامل**: 7 كوميتات من `main` لآخر الشغل. لو الريبو عندك على `main` نضيف، ده اللي تعمله `git am`. |

طريقة التطبيق:
```bash
git am < smarthire-all-patches-1-6.txt
npm install && npm run build
```

## ج) الدليل

| الملف | إيه هو | مكانه |
| --- | --- | --- |
| `smarthire-guide-ar.md` | الدليل الكامل بالعربي (Markdown). | `docs/smarthire-guide-ar.md` في الريبو |
| `smarthire-guide-ar.pdf` | نفس الدليل PDF للمشاركة. | مش لازم يتكمّت، ده للتوزيع |

## د) ملفات مساعدة (مش جزء من الريبو)

| الملف | إيه هو |
| --- | --- |
| `smarthire-defense-demo.txt` | سيناريو الديمو خطوة بخطوة. |
| `smarthire-patch-6-notes.txt` | ملاحظات التغييرات ومتغيرات البيئة. |
| `smarthire-cleanup-list.txt` | الشركات والأكواد التجريبية اللي ينفع تتمسح. |
| `smarthire-wf-fixes-patch6.zip` | نفس ملفات الـworkflows في zip (اختياري). |

## هـ) متغيرات بيئة جديدة لازم تتضاف

- `OFFER_SENDER_EMAIL`: عنوان مرسل إيميل العرض، لازم يطابق حساب الـSMTP.
- `APP_URL`: لازم يكون الدومين الحقيقي في الإنتاج (هو مصدر لينك العرض في الإيميل).

مفيش أي ملف SQL في التسليم: مفيش أي تغيير في السكيما أو الدوال أو الـconstraints في كل الشغل ده.
