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

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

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
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = body && typeof body === 'object' ? body.message || body.error : text;
    throw new Error(`${pathname} HTTP ${res.status}: ${String(msg).slice(0, 240)}`);
  }
  return body;
}

async function listUsers() {
  for (let page = 1; page <= 10; page += 1) {
    const body = await admin(`/auth/v1/admin/users?page=${page}&per_page=1000`);
    const users = Array.isArray(body) ? body : body?.users || [];
    for (const u of users) {
      console.log(u.email, u.id, u.email_confirmed_at ? 'confirmed' : 'unconfirmed');
    }
    if (users.length < 1000) break;
  }
}

listUsers().catch(console.error);