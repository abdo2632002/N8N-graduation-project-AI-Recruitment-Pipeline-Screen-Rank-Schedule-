import pg from 'pg';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const { Pool } = pg;

// Minimal .env.local loader (no dependency needed)
const envPath = path.resolve(process.cwd(), '.env.local');
for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2];
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1);
  }
  if (process.env[m[1]] === undefined) process.env[m[1]] = v;
}

const ca = readFileSync(path.resolve(process.cwd(), process.env.PG_CA_FILE || './prod-ca-2021.crt'), 'utf8');
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { ca, rejectUnauthorized: true },
  max: 2,
});

const arg = process.argv[2] || 'functions';

try {
  if (arg === 'functions') {
    const r = await pool.query(`
      SELECT n.nspname AS schema, p.proname AS name,
             pg_get_function_arguments(p.oid) AS args,
             pg_get_function_result(p.oid) AS result
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE p.proname ILIKE '%smarthire%'
         OR p.proname ILIKE '%create_company%'
         OR p.proname ILIKE '%invite_member%'
      ORDER BY n.nspname, p.proname
    `);
    console.log(JSON.stringify(r.rows, null, 2));
  } else if (arg === 'companies') {
    const r = await pool.query(`SELECT id, name, status, created_at FROM operational.companies ORDER BY created_at DESC LIMIT 50`);
    console.log(JSON.stringify(r.rows, null, 2));
  } else if (arg === 'newuser') {
    const r = await pool.query(`SELECT u.id, u.email, u.email_confirmed_at, cm.company_id, cm.role, cm.is_active
      FROM auth.users u
      LEFT JOIN operational.company_members cm ON cm.user_id = u.id
      WHERE u.email = 'newuser@example.test'`);
    console.log(JSON.stringify(r.rows, null, 2));
  } else if (arg === 'query' && process.argv[3]) {
    const r = await pool.query(process.argv[3]);
    console.log(JSON.stringify(r.rows, null, 2));
  }
} catch (e) {
  console.error('DB_ERROR:', e.code || '', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
