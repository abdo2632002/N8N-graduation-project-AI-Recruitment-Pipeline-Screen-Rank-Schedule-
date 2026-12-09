import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://n8n_worker.ozmdftyonxydqdzbcawx:K9%23vP4%24mQ8%40xL2%21z@aws-1-eu-west-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    // Check company members
    const members = await pool.query(`
      SELECT cm.id, cm.company_id, cm.user_id, cm.role, cm.is_active, c.name as company_name
      FROM operational.company_members cm
      JOIN operational.companies c ON cm.company_id = c.id
      ORDER BY cm.created_at
    `);
    console.log('Company members:', JSON.stringify(members.rows, null, 2));
    
    // Check all companies
    const companies = await pool.query('SELECT id, name, status FROM operational.companies');
    console.log('Companies:', JSON.stringify(companies.rows, null, 2));
    
    // Check profiles
    const profiles = await pool.query('SELECT * FROM operational.profiles');
    console.log('Profiles:', JSON.stringify(profiles.rows, null, 2));
    
  } catch(e) {
    console.error('Error:', e.message);
  } finally {
    await pool.end();
  }
}

test();