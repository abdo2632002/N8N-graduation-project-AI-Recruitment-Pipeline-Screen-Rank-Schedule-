import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://n8n_worker.ozmdftyonxydqdzbcawx:K9%23vP4%24mQ8%40xL2%21z@aws-1-eu-west-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    // Check companies
    const companies = await pool.query(`
      SELECT id, name, created_at 
      FROM operational.companies 
      ORDER BY created_at
    `);
    console.log('Companies:', JSON.stringify(companies.rows, null, 2));
    
    // Check company members for all companies
    const members = await pool.query(`
      SELECT cm.id, cm.company_id, cm.user_id, cm.role, cm.is_active, c.name as company_name, p.full_name
      FROM operational.company_members cm
      JOIN operational.companies c ON cm.company_id = c.id
      JOIN operational.profiles p ON cm.user_id = p.id
      ORDER BY c.name, cm.role
    `);
    console.log('All company members:', JSON.stringify(members.rows, null, 2));
    
  } catch(e) {
    console.error('Error:', e.message);
  } finally {
    await pool.end()
  }
}

test();