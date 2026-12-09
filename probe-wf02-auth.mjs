import { readFileSync } from 'node:fs';

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2];
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  env[m[1]] = v;
}

const base = env.N8N_WEBHOOK_BASE.replace(/\/$/, '');
const header = env.N8N_PORTAL_HEADER_NAME || env.N8N_INTERNAL_HEADER_NAME;

for (const [label, key] of [
  ['portal', env.N8N_PORTAL_KEY],
  ['internal', env.N8N_INTERNAL_KEY],
]) {
  const res = await fetch(`${base}/wf-02-candidate-apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [header]: key, 'ngrok-skip-browser-warning': '1' },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(20000),
  });
  console.log(`WF-02 ${label}-key => HTTP ${res.status} | ${(await res.text()).slice(0, 160).replace(/\s+/g, ' ')}`);
}
