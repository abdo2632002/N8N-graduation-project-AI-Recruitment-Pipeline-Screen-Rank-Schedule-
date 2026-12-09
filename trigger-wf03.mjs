import { readFileSync } from 'node:fs';

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2];
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  env[m[1]] = v;
}

const base = (env.N8N_WEBHOOK_BASE || '').replace(/\/$/, '');
const header = env.N8N_INTERNAL_HEADER_NAME || 'X-SmartHire-Internal-Key';
const key = env.N8N_INTERNAL_KEY || '';

const appId = process.argv[2];
const docId = process.argv[3];
const companyId = process.argv[4] || '78ccc173-460a-4014-b0aa-212ce9de2de7';

const body = { company_id: companyId, application_id: appId, document_id: docId };
const started = Date.now();
const res = await fetch(`${base}/wf-03-screen-cv`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', [header]: key, 'ngrok-skip-browser-warning': '1' },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(30000),
});
console.log('HTTP', res.status, 'ms', Date.now() - started, await res.text());
