/**
 * Seed a demo tenant for the WF-01 -> WF-02 -> WF-03 demo.
 *
 * Usage:
 *   node seed-demo-approver.mjs <companyId> <approverEmail> [role]
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local (server-only, never commit).
 * If the approver Auth user does not exist, set DEMO_APPROVER_PASSWORD in the
 * environment so the script can create a confirmed user. The password is never
 * printed.
 *
 * This script is idempotent:
 *   - ensures an active "Engineering" department for the company
 *   - ensures an existing Auth user is an active member with an approver role
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

const env = {};
for (const line of readFileSync(path.resolve('.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2];
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  env[m[1]] = v;
}

const companyId = process.argv[2];
const approverEmail = (process.argv[3] || '').trim().toLowerCase();
const role = (process.argv[4] || 'hr_manager').trim();
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

if (!uuidRe.test(companyId || '')) {
  console.error('Usage: node seed-demo-approver.mjs <companyId> <approverEmail> [role]');
  process.exit(1);
}
if (!approverEmail) {
  console.error('Missing approverEmail.');
  process.exit(1);
}
if (!['company_admin', 'hr_manager', 'hiring_manager'].includes(role)) {
  console.error('role must be company_admin, hr_manager, or hiring_manager');
  process.exit(1);
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!serviceKey) {
  console.error('BLOCKED: SUPABASE_SERVICE_ROLE_KEY is empty in .env.local.');
  console.error('Add the service_role secret from Supabase Dashboard > Project Settings > API, then rerun.');
  process.exit(2);
}

const adminHeaders = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  'Content-Type': 'application/json',
};

async function admin(pathname, init = {}) {
  const res = await fetch(`${supabaseUrl}${pathname}`, {
    ...init,
    headers: { ...adminHeaders, ...(init.headers || {}) },
  });
  const text = await res.text();
  const body = text ? safeJson(text) : null;
  if (!res.ok) {
    const msg = body && typeof body === 'object' ? body.message || body.error : text;
    throw new Error(`${pathname} HTTP ${res.status}: ${String(msg).slice(0, 240)}`);
  }
  return body;
}

function safeJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

async function findAuthUserByEmail(email) {
  for (let page = 1; page <= 10; page += 1) {
    const body = await admin(`/auth/v1/admin/users?page=${page}&per_page=1000`);
    const users = Array.isArray(body) ? body : body?.users || [];
    const hit = users.find((u) => (u.email || '').toLowerCase() === email);
    if (hit) return hit;
    if (users.length < 1000) break;
  }
  return null;
}

async function main() {
  // 1) Department
  const existingDept = await admin(
    `/rest/v1/departments?company_id=eq.${companyId}&name=eq.Engineering&select=id&limit=1`,
    { headers: { 'Accept-Profile': 'operational' } }
  );
  let departmentId = Array.isArray(existingDept) && existingDept[0]?.id;
  if (!departmentId) {
    const created = await admin('/rest/v1/departments', {
      method: 'POST',
      headers: { 'Content-Profile': 'operational', 'Accept-Profile': 'operational', Prefer: 'return=representation' },
      body: JSON.stringify({
        company_id: companyId,
        name: 'Engineering',
        description: 'Demo department seeded for the main demo.',
        is_active: true,
      }),
    });
    departmentId = Array.isArray(created) ? created[0]?.id : created?.id;
  }
  console.log('DEPARTMENT_ID', departmentId);

  // 2) Approver Auth user
  let user = await findAuthUserByEmail(approverEmail);
  if (!user) {
    const password = process.env.DEMO_APPROVER_PASSWORD;
    if (!password) {
      throw new Error(
        `Auth user ${approverEmail} does not exist. Set DEMO_APPROVER_PASSWORD and rerun (password is not printed).`
      );
    }
    user = await admin('/auth/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email: approverEmail, password, email_confirm: true }),
    });
  }
  if (!user?.id) throw new Error('Could not resolve approver user id.');
  console.log('APPROVER_USER_ID', user.id);

  // 3) Active membership (idempotent)
  const existingMember = await admin(
    `/rest/v1/company_members?company_id=eq.${companyId}&user_id=eq.${user.id}&select=id&limit=1`,
    { headers: { 'Accept-Profile': 'operational' } }
  );
  if (Array.isArray(existingMember) && existingMember.length > 0) {
    console.log('MEMBERSHIP_ID', existingMember[0].id, '(already present)');
  } else {
    const createdMember = await admin('/rest/v1/company_members', {
      method: 'POST',
      headers: { 'Content-Profile': 'operational', 'Accept-Profile': 'operational', Prefer: 'return=representation' },
      body: JSON.stringify({
        company_id: companyId,
        user_id: user.id,
        role,
        is_active: true,
      }),
    });
    const id = Array.isArray(createdMember) ? createdMember[0]?.id : createdMember?.id;
    console.log('MEMBERSHIP_ID', id, `(role=${role})`);
  }

  // 4) Read-back verification
  const members = await admin(
    `/rest/v1/company_members?company_id=eq.${companyId}&is_active=eq.true&select=user_id,role,is_active`,
    { headers: { 'Accept-Profile': 'operational' } }
  );
  const departments = await admin(
    `/rest/v1/departments?company_id=eq.${companyId}&is_active=eq.true&select=id,name`,
    { headers: { 'Accept-Profile': 'operational' } }
  );
  console.log('ACTIVE_MEMBERS', JSON.stringify(members));
  console.log('ACTIVE_DEPARTMENTS', JSON.stringify(departments));
}

main().catch((err) => {
  console.error('SEED_ERROR:', err.message);
  process.exit(1);
});
