import { readFileSync } from 'node:fs';
import pg from 'pg';

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2];
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  env[m[1]] = v;
}

const ca = readFileSync(env.PG_CA_FILE || './prod-ca-2021.crt', 'utf8');
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, ssl: { ca, rejectUnauthorized: true }, max: 1 });

const applicationId = '60f971d2-a883-4e54-9292-04edbcad72ec';
const docId = 'ad299ff8-0aaf-4f52-8ca8-c3ef10684304';
const companyId = '78ccc173-460a-4014-b0aa-212ce9de2de7';

const base = env.N8N_WEBHOOK_BASE.replace(/\/$/, '');
const key = env.N8N_INTERNAL_KEY;
const header = env.N8N_INTERNAL_HEADER_NAME;

const res = await fetch(`${base}/wf-03-screen-cv`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', [header]: key, 'ngrok-skip-browser-warning': '1' },
  body: JSON.stringify({ company_id: companyId, application_id: applicationId, document_id: docId }),
  signal: AbortSignal.timeout(30000),
});
console.log('trigger HTTP', res.status, await res.text());

const started = Date.now();
for (let i = 0; i < 40; i++) {
  await new Promise((r) => setTimeout(r, 10000));
  const q = await pool.query(
    `select ai_match_score, ai_match_details->>'band' as band, stage, updated_at
     from operational.applications where id = $1`,
    [applicationId]
  );
  const row = q.rows[0];
  console.log(`${Math.round((Date.now() - started) / 1000)}s`, JSON.stringify(row));
  if (row.ai_match_score !== null) {
    console.log('SCORED', row.ai_match_score, row.band);
    break;
  }
}
await pool.end();
