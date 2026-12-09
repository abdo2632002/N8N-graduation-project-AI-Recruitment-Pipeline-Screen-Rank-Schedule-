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
const applicationId = process.argv[2];
const maxSeconds = Number(process.argv[3] || 600);

const started = Date.now();
let last = '';
for (;;) {
  const q = await pool.query(
    `select stage, ai_match_score, ai_match_details->>'band' as band, updated_at
     from operational.applications where id = $1`,
    [applicationId]
  );
  const row = q.rows[0];
  const stamp = JSON.stringify(row);
  if (stamp !== last) {
    console.log(`${Math.round((Date.now() - started) / 1000)}s`, stamp);
    last = stamp;
  }
  if (row && row.stage !== 'applied') {
    console.log('DONE', JSON.stringify(row));
    break;
  }
  if (Date.now() - started > maxSeconds * 1000) {
    console.log('TIMEOUT');
    break;
  }
  await new Promise((r) => setTimeout(r, 15000));
}
await pool.end();
