import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://n8n_worker.ozmdftyonxydqdzbcawx:K9%23vP4%24mQ8%40xL2%21z@aws-1-eu-west-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    // Check if test accounts exist in auth.users
    const users = await pool.query(`
      SELECT id, email, email_confirmed_at, created_at 
      FROM auth.users 
      WHERE email IN ('admin@example.test', 'hr@example.test', 'recruiter@example.test')
      ORDER BY email
    `);
    console.log('Auth users:', JSON.stringify(users.rows, null, 2));
    
    // Check company members
    const members = await pool.query(`
      SELECT cm.id, cm.company_id, cm.user_id, cm.role, cm.is_active, u.email, c.name as company_name
      FROM operational.company_members cm
      JOIN auth.users u ON cm.user_id = u.id
      JOIN operational.companies c ON cm.company_id = c.id
      WHERE u.email IN ('admin@example.test', 'hr@example.test', 'recruiter@example.test')
      ORDER BY u.email
    `);
    console.log('Company members:', JSON.stringify(members.rows, null, 2));
    
    // Check all companies
    const companies = await pool.query('SELECT id, name, status FROM operational.companies');
    console.log('Companies:', JSON.stringify(companies.rows, null, 2));
    
  } catch(e) {
    console.error('Error:', e.message);
  } finally {
    await pool.end();
  }
}

test();