import fetch from 'node-fetch';

const SUPABASE_URL = 'https://ozmdftyonxydqdzbcawx.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_9-8MPMfPRZ-WEDIzdsV9FA_cCrXV1u6';

async function testAuth(email, password) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_PUBLISHABLE_KEY,
        'content-type': 'application/json'
      },
      body: JSON.stringify({ email, password }),
      signal: controller.signal
    });
    clearTimeout(timeout);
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
  
  const passwords = [
    'test123456',
    'Password123!',
    'password',
    'admin123',
    'test123',
    'Test123!',
    'Admin123!',
    'SmartHire123!',
    'staging123',
    'NovaTech123!'
  ];
  
  for (const email of accounts) {
    console.log(`\n--- Testing ${email} ---`);
    for (const password of passwords) {
      const result = await testAuth(email, password);
      if (result.status === 200) {
        console.log(`  SUCCESS with "${password}":`, JSON.stringify(result.data).slice(0, 200));
        break;
      } else if (result.status !== 400 && result.status !== undefined) {
        console.log(`  ${result.status} with "${password}":`, result.data?.error || result.data);
      } else if (result.error) {
        console.log(`  ERROR with "${password}":`, result.error);
      }
    }
  }
}

test().catch(console.error);