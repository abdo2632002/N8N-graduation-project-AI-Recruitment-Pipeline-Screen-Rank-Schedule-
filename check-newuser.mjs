import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://n8n_worker.ozmdftyonxydqdzbcawx:K9%23vP4%24mQ8%40xL2%21z@aws-1-eu-west-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    // Check profiles for specific user IDs
    const profiles = await pool.query(`
      SELECT * FROM operational.profiles 
      WHERE id IN ('7a6064ea-74de-458d-a253-b7c36f82d78b', 'dc8d986c-3943-4594-ba90-1db58e018f72')
    `);
    console.log('Profiles:', JSON.stringify(profiles.rows, null, 2));
    
    // Check all profiles
    const allProfiles = await pool.query(`
      SELECT id, full_name, created_at 
      FROM operational.profiles 
      ORDER BY created_at
    `);
    console.log('All profiles:', JSON.stringify(allProfiles.rows, null, 2));
    
  } catch(e) {
    console.error('Error:', e.message);
  } finally {
    await pool.end()
  }
}

test();