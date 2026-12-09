import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://n8n_worker.ozmdftyonxydqdzbcawx:K9%23vP4%24mQ8%40xL2%21z@aws-1-eu-west-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    // Check profiles with their user_ids
    const profiles = await pool.query(`
      SELECT id, full_name, created_at 
      FROM operational.profiles 
      WHERE id IN ('189ad91c-8587-426d-a5de-821ea70c3bc6', '340925ba-6896-4ecb-8fd2-2fd75ccfe5cf', '5eba656a-e0e6-4c24-b7a5-4114fb71a643')
    `);
    console.log('Profiles:', JSON.stringify(profiles.rows, null, 2));
    
    // Check company members
    const members = await pool.query(`
      SELECT cm.id, cm.company_id, cm.user_id, cm.role, cm.is_active, c.name as company_name, p.full_name
      FROM operational.company_members cm
      JOIN operational.companies c ON cm.company_id = c.id
      JOIN operational.profiles p ON cm.user_id = p.id
      WHERE cm.user_id IN ('189ad91c-8587-426d-a5de-821ea70c3bc6', '340925ba-6896-4ecb-8fd2-2fd75ccfe5cf', '5eba656a-e0e6-4c24-b7a5-4114fb71a643')
      ORDER BY cm.company_id, cm.role
    `);
    console.log('Company members:', JSON.stringify(members.rows, null, 2));
    
  } catch(e) {
    console.error('Error:', e.message);
  } finally {
    await pool.end();
  }
}

test();