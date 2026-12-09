import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://n8n_worker.ozmdftyonxydqdzbcawx:K9%23vP4%24mQ8%40xL2%21z@aws-1-eu-west-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    // Check profiles for demo users
    const profiles = await pool.query(`
      SELECT * FROM operational.profiles 
      WHERE email IN ('newuser@example.test', 'approver.alnoor@example.test')
    `);
    console.log('Demo profiles:', JSON.stringify(profiles.rows, null, 2));
    
    // Check all profiles with emails
    const allProfiles = await pool.query(`
      SELECT id, full_name, email, created_at 
      FROM operational.profiles 
      WHERE email IS NOT NULL
      ORDER BY created_at
    `);
    console.log('All profiles with email:', JSON.stringify(allProfiles.rows, null, 2));
    
  } catch(e) {
    console.error('Error:', e.message);
  } finally {
    await pool.end();
  }
}

test();