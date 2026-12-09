import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://n8n_worker.ozmdftyonxydqdzbcawx:K9%23vP4%24mQ8%40xL2%21z@aws-1-eu-west-1.pooler.supabase.com:5432/postgres',
  ssl: { rejectUnauthorized: false }
});

async function test() {
  try {
    // Check profiles for admin user
    const profiles = await pool.query('SELECT * FROM operational.profiles WHERE id = \'189ad91c-8587-426d-a5de-821ea70c3bc6\'');
    console.log('Admin profile:', JSON.stringify(profiles.rows, null, 2));
    
    // Check job requisitions
    const requisitions = await pool.query(`
      SELECT id, company_id, title, status, created_by, created_at
      FROM operational.job_requisitions
      WHERE company_id = '78ccc173-460a-4014-b0aa-212ce9de2de7'
      ORDER BY created_at DESC LIMIT 5
    `);
    console.log('Requisitions:', JSON.stringify(requisitions.rows, null, 2));
    
    // Check job postings
    const postings = await pool.query(`
      SELECT id, company_id, requisition_id, posting_title, status, published_at
      FROM operational.job_postings
      WHERE company_id = '78ccc173-460a-4014-b0aa-212ce9de2de7'
      ORDER BY created_at DESC LIMIT 5
    `);
    console.log('Postings:', JSON.stringify(postings.rows, null, 2));
    
    // Check applications
    const applications = await pool.query(`
      SELECT a.id, a.company_id, a.candidate_id, a.requisition_id, a.stage, a.status, a.applied_at, c.full_name, c.email
      FROM operational.applications a
      JOIN operational.candidates c ON c.id = a.candidate_id
      WHERE a.company_id = '78ccc173-460a-4014-b0aa-212ce9de2de7'
      ORDER BY a.created_at DESC LIMIT 5
    `);
    console.log('Applications:', JSON.stringify(applications.rows, null, 2));
    
  } catch(e) {
    console.error('Error:', e.message);
  } finally {
    await pool.end();
  }
}

test();