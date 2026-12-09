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
    return { email, password, status: res.status, data };
  } catch(e) {
    return { email, password, error: e.message };
  }
}

async function test() {
  const accounts = [
    'admin@example.test',
    'hr@example.test', 
    'recruiter@example.test'
  ];
  
  // More password patterns
  const passwords = [
    'test123',
    'Test@123',
    'NovaTech123',
    'SmartHire@123',
    'staging123',
    'password123',
    'P@ssw0rd',
    'P@ssw0rd123',
    'Welcome123!',
    'Welcome@123',
    'Admin@123',
    'Hr@123',
    'Recruiter@123',
    'test',
    'Test',
    '123456',
    '12345678',
    'admin',
    'hr',
    'recruiter',
    'NovaTech',
    'NileSolutions',
    'DeltaAnalytics',
    'smart-hire-ai',
    'smarthire',
    'ai123',
    'AI123!',
    ''
  ];
  
  for (const email of accounts) {
    console.log(`\n--- Testing ${email} ---`);
    for (const password of passwords) {
      const result = await testAuth(email, password);
      if (result.status === 200) {
        console.log(`  SUCCESS with "${password}":`, JSON.stringify(result.data, null, 2));
        break;
      } else if (result.status === 400) {
        // Silent - just try next
      } else if (result.error) {
        console.log(`  ERROR with "${password}":`, result.error);
      }
    }
  }
}

test();