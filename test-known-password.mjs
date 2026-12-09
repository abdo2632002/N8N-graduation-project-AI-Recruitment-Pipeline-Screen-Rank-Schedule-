const SUPABASE_URL = 'https://ozmdftyonxydqdzbcawx.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_9-8MPMfPRZ-WEDIzdsV9FA_cCrXV1u6';

async function testAuth(email, password) {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_PUBLISHABLE_KEY,
        'content-type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    return { email, status: res.status, data };
  } catch(e) {
    return { email, error: e.message };
  }
}

async function test() {
  const accounts = [
    'admin@example.test',
    'hr@example.test', 
    'recruiter@example.test',
    'newuser@example.test',
    'approver.alnoor@example.test'
  ];
  
  // Try the known password
  for (const email of accounts) {
    const result = await testAuth(email, 'test123456');
    console.log(email, 'status:', result.status);
    if (result.status === 200) {
      console.log('  SUCCESS!');
      console.log('  access_token:', result.data.access_token?.slice(0, 50) + '...');
    } else {
      console.log('  error:', result.data?.error || result.data);
    }
  }
}

test().catch(console.error);