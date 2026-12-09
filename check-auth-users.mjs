import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://n8n_worker.ozmdftyonxydqdzbcawx:K9%23vP4%24mQ8%40xL2%21z@aws-1-eu-west-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    // Check if auth.users has the test accounts (this may fail due to permissions)
    try {
      const users = await pool.query(`
        SELECT id, email, email_confirmed_at, created_at 
        FROM auth.users 
        WHERE email IN ('admin@example.test', 'hr@example.test', 'recruiter@example.test')
        ORDER BY email
      `);
      console.log('Auth users:', JSON.stringify(users.rows, null, 2));
    } catch(e) {
      console.log('Cannot query auth.users (permission denied):', e.message);
    }
    
    // Check profiles for those user_ids
    const profiles = await pool.query(`
      SELECT * FROM operational.profiles 
      WHERE id IN ('189ad91c-8587-426d-a5de-821ea70c3bc6', '340925ba-6896-4ecb-8fd2-2fd75ccfe5cf', '5eba656a-e0e6-4c24-b7a5-4114fb71a643')
    `);
    console.log('Profiles:', JSON.stringify(profiles.rows, null, 2));
    
  } catch(e) {
    console.error('Error:', e.message);
  } finally {
    await pool.end();
  }
}

test();