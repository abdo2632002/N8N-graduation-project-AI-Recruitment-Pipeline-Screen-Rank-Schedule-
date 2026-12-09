import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    const users = await pool.query('SELECT id, email, created_at FROM auth.users ORDER BY created_at DESC LIMIT 20');
    console.log('Users:', JSON.stringify(users.rows, null, 2));
    
    const members = await pool.query('SELECT cm.*, u.email FROM operational.company_members cm JOIN auth.users u ON cm.user_id = u.id ORDER BY cm.created_at');
    console.log('Members:', JSON.stringify(members.rows, null, 2));
    
    const companies = await pool.query('SELECT * FROM operational.companies');
    console.log('Companies:', JSON.stringify(companies.rows, null, 2));
  } catch(e) {
    console.error('Error:', e instanceof Error ? e.message : String(e));
  } finally {
    await pool.end();
  }
}

test();