# دليل مستودع GitHub الخاص وتحديثات الفريق — SmartHire AI

يُستخدم مستودع GitHub الخاص (`smarthire-ai`) لمشاركة السورس كود وإدارة الإصدارات بين أعضاء الفريق فقط — **وليس لاستضافة الموقع أو نشره للعامة**. التشغيل يتم دائماً محلياً على `http://localhost:3000`.

> **بديل بدون Git:** إذا لم يرغب أحد أعضاء الفريق في تثبيت Git، يمكنه استخدام ملف `SmartHire_AI_Local_Setup.zip` مباشرة واتباع [INSTALL_AR.md](./INSTALL_AR.md).

---

## 1. إعداد المستودع الخاص لأول مرة (لقائد المشروع)

1. ثبّت **Git for Windows** (https://git-scm.com/download/win) ويفضل أيضاً **GitHub CLI (`gh`)** (https://cli.github.com/).
2. سجّل دخولك عبر المتصفح الرسمي (لا تشارك كلمة المرور أو التوكن أو أكواد MFA في أي محادثة):
   ```powershell
   gh auth login
   ```
   اختر: `GitHub.com` -> `HTTPS` -> `Login with a web browser`.
3. افتح PowerShell داخل مجلد التطبيق النظيف `frontend\`:
   ```powershell
   git init -b main
   git status
   ```
   **مراجعة أمنية إلزامية قبل الـ Commit:** تأكد أن القائمة لا تحتوي على `.env.local` أو `prod-ca-2021.crt` أو `node_modules/` أو `.next/` أو أي كلمات مرور.
4. أنشئ المستودع الخاص وارفع الإصدار:
   ```powershell
   git add .
   git commit -m "feat: initial SmartHire AI staging SaaS frontend (v0.1.0-staging)"
   gh repo create smarthire-ai --private --source=. --remote=origin --push
   git tag v0.1.0-staging
   git push origin v0.1.0-staging
   ```
5. دعوة الفريق (`Sayed`, `Samir`, وأي عضو معتمد) بعد الحصول على أسماء حساباتهم الرسمية في GitHub:
   - من GitHub: `Repository Settings -> Collaborators -> Add people`.
   - كل عضو يقبل الدعوة بحسابه الشخصي (ممنوع مشاركة حساب قائد المشروع).

---

## 2. تثبيت المشروع لأول مرة (لأعضاء الفريق عبر GitHub)

1. ثبّت **Git for Windows** (أو **GitHub Desktop**) و **Node.js 22 LTS**.
2. اقبل دعوة المستودع الخاص من بريدك أو إشعارات GitHub.
3. انسخ المستودع الخاص الفعلي (سيطلب منك المتصفح تسجيل الدخول بحسابك في GitHub):
   ```powershell
   git clone https://github.com/abdo2632002/smarthire-ai.git
   cd smarthire-ai
   ```
4. شغّل **`INSTALL_WINDOWS.cmd`** (أو `npm.cmd ci`).
5. ضع شهادة `prod-ca-2021.crt` وعدّل **`.env.local`** بإعداداتك المصرح بها (راجع [TEAM_SETUP_AR.md](./TEAM_SETUP_AR.md)).
6. شغّل **`START_WINDOWS.cmd`** (أو `npm.cmd run dev`) وافتح `http://localhost:3000`.

---

## 3. تحديث النسخة بأمان دون فقدان `.env.local` أو التعديلات

ملف `.env.local` وشهادة `prod-ca-2021.crt` مستبعدان في `.gitignore`؛ لذلك لن يُمسحا عند السحب من GitHub. للتحديث بأمان:

```powershell
git status
git pull --ff-only
npm.cmd ci
```
- إذا ظهرت تعديلات محلية لم ترفعها في `git status`، احفظها في فرع مستقل قبل السحب:
  ```powershell
  git checkout -b feat/my-change
  ```
- للتعديلات المشتركة، استخدم **Feature Branch + Pull Request** ولا تعمل `force-push` على `main`.
- التحديث لا يشغّل أي SQL migrations ولا يعدّل n8n تلقائياً.
