# دليل إعداد الفريق والشركات المتعددة — SmartHire AI (Team Setup)

يشرح هذا الدليل كيف يشغّل كل عضو في الفريق (سيد، سعيد إن وجد، سمير، وقائد المشروع) **نفس السورس كود تماماً** على جهازه الشخصي مع إعداداته المحلية الخاصة وعضويته المصرح بها في قاعدة البيانات.

---

## مبدأ العزل والأمان بين أعضاء الفريق

- **قاعدة بيانات Staging المشتركة (Supabase):** يمكن للفريق مشاركة نفس مشروع Staging (`ozmdftyonxydqdzbcawx`) مع عزل البيانات تلقائياً حسب `company_id` وعضوية المستخدم النشطة في `operational.company_members`.
- **معرّفات الشركات (`TEST_COMPANY_IDS`) هي نطاق تهيئة فقط وليست تفويضاً:** لا يمكن لأي حساب الوصول إلى شركة ما لم يكن له سجل نشط في `operational.company_members`.
- **لا تضع أي كلمات مرور أو مفاتيح في ZIP أو GitHub أو لقطات الشاشة.** تُرسل القيم السرية لكل عضو عبر قناة خاصة.

---

## الشركات التجريبية المعتمدة (Staging Tenants)

| الشركة | `company_id` | الحالة في آخر لقطة | ملاحظة |
|---|---|---|---|
| **NovaTech Egypt** | `78ccc173-460a-4014-b0aa-212ce9de2de7` | 3 أعضاء نشطين | الشركة الأساسية لاختبارات Staging |
| **Nile Solutions** | `a630db77-7ece-4e0f-b11b-15aaec94dfda` | 3 أعضاء نشطين | شركة ثانية لاختبار العزل متعدد الشركات |
| **Delta Analytics** | `b7b3b929-9cda-45b6-bc2e-a3215a913b60` | **0 أعضاء نشطين** | **تنبيه:** لا تنشئ عضويات تلقائياً. يجب أن يضيف المالك عضويات معتمدة في DB قبل اختبار هذه الشركة. |

---

## ما الذي يختلف من جهاز لآخر في `.env.local`؟

| المتغير | مشترك أم خاص بكل عضو؟ | ملاحظات |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | مشترك | `https://ozmdftyonxydqdzbcawx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | مشترك | مفتاح النشر العام من Supabase |
| `DATABASE_URL` | مشترك (بيئة Staging) | كلمة مرور `n8n_worker` تُشارك بشكل خاص |
| `PG_CA_FILE` | مشترك (`./prod-ca-2021.crt`) | الشهادة الرسمية توضع في مجلد التطبيق |
| `N8N_WEBHOOK_BASE` | **حسب خيار n8n** | إما رابط n8n مشترك (ngrok للفريق) أو رابط n8n محلي خاص بالعضو (`http://127.0.0.1:5678/webhook`) |
| `N8N_INTERNAL_*` و `N8N_PORTAL_*` | **يطابق نسخة n8n المستخدمة** | يجب أن يطابق الـ Header Auth المضبوط داخل نسخة n8n التي يشير إليها `N8N_WEBHOOK_BASE` |
| `TEST_COMPANY_IDS` | حسب الشركة المصرح بها للعضو | يمكن حصره في شركة واحدة أو قائمة الشركات الثلاث |
| `ENABLE_INTERNAL_TESTS` | محلي (`false` افتراضياً) | يُفعّل فقط بعد تأكيد توجيه SMTP والتقويم لبريد الاختبار |

### خياران لتشغيل n8n مع الفريق
1. **نسخة n8n مشتركة (الأبسط):** يشغّل قائد المشروع n8n + ngrok، ويزوّد الفريق برابط `N8N_WEBHOOK_BASE` ومفاتيح Header Auth المطابقة (بشكل خاص).
2. **نسخة n8n مستقلة لكل عضو:** يجب على العضو أولاً استيراد وتهيئة ونشر الـ 16 Workflows على نسخة n8n الخاصة به (وربط Credentials: Postgres، Supabase Storage، SMTP، Calendar، AI) قبل استخدام `http://127.0.0.1:5678/webhook`.

---

## قوالب جاهزة لـ `.env.local` لكل عضو (بدون كلمات مرور)

### قالب العضو 1 (مثال: قائد المشروع / NovaTech Egypt)
```env
NEXT_PUBLIC_SUPABASE_URL=https://ozmdftyonxydqdzbcawx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_9-8MPMfPRZ-WEDIzdsV9FA_cCrXV1u6
DATABASE_URL=postgresql://n8n_worker.ozmdftyonxydqdzbcawx:PUT_URL_ENCODED_PASSWORD_HERE@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
PG_CA_FILE=./prod-ca-2021.crt
N8N_WEBHOOK_BASE=https://YOUR_SHARED_OR_LOCAL_N8N/webhook
N8N_INTERNAL_HEADER_NAME=X-SmartHire-Internal-Key
N8N_INTERNAL_KEY=PUT_MATCHING_INTERNAL_KEY_HERE
N8N_PORTAL_HEADER_NAME=X-SmartHire-Portal-Key
N8N_PORTAL_KEY=PUT_MATCHING_PORTAL_KEY_HERE
TEST_COMPANY_IDS=78ccc173-460a-4014-b0aa-212ce9de2de7,a630db77-7ece-4e0f-b11b-15aaec94dfda,b7b3b929-9cda-45b6-bc2e-a3215a913b60
ENABLE_INTERNAL_TESTS=false
ENABLE_TEST_WEBHOOKS=false
APP_URL=http://localhost:3000
```

### قالب العضو 2 (مثال: Sayed — NovaTech Egypt أو Nile Solutions)
```env
NEXT_PUBLIC_SUPABASE_URL=https://ozmdftyonxydqdzbcawx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_9-8MPMfPRZ-WEDIzdsV9FA_cCrXV1u6
DATABASE_URL=postgresql://n8n_worker.ozmdftyonxydqdzbcawx:PUT_URL_ENCODED_PASSWORD_HERE@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
PG_CA_FILE=./prod-ca-2021.crt
N8N_WEBHOOK_BASE=https://SAYED_OR_SHARED_N8N/webhook
N8N_INTERNAL_HEADER_NAME=X-SmartHire-Internal-Key
N8N_INTERNAL_KEY=PUT_MATCHING_INTERNAL_KEY_HERE
N8N_PORTAL_HEADER_NAME=X-SmartHire-Portal-Key
N8N_PORTAL_KEY=PUT_MATCHING_PORTAL_KEY_HERE
TEST_COMPANY_IDS=78ccc173-460a-4014-b0aa-212ce9de2de7,a630db77-7ece-4e0f-b11b-15aaec94dfda
ENABLE_INTERNAL_TESTS=false
ENABLE_TEST_WEBHOOKS=false
APP_URL=http://localhost:3000
```

### قالب العضو 3 (مثال: Samir — Nile Solutions أو Delta Analytics بعد تفويض العضوية)
```env
NEXT_PUBLIC_SUPABASE_URL=https://ozmdftyonxydqdzbcawx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_9-8MPMfPRZ-WEDIzdsV9FA_cCrXV1u6
DATABASE_URL=postgresql://n8n_worker.ozmdftyonxydqdzbcawx:PUT_URL_ENCODED_PASSWORD_HERE@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
PG_CA_FILE=./prod-ca-2021.crt
N8N_WEBHOOK_BASE=https://SAMIR_OR_SHARED_N8N/webhook
N8N_INTERNAL_HEADER_NAME=X-SmartHire-Internal-Key
N8N_INTERNAL_KEY=PUT_MATCHING_INTERNAL_KEY_HERE
N8N_PORTAL_HEADER_NAME=X-SmartHire-Portal-Key
N8N_PORTAL_KEY=PUT_MATCHING_PORTAL_KEY_HERE
TEST_COMPANY_IDS=a630db77-7ece-4e0f-b11b-15aaec94dfda,b7b3b929-9cda-45b6-bc2e-a3215a913b60
ENABLE_INTERNAL_TESTS=false
ENABLE_TEST_WEBHOOKS=false
APP_URL=http://localhost:3000
```
