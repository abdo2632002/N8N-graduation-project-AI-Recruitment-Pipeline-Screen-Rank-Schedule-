import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://ozmdftyonxydqdzbcawx.supabase.co',
  'sb_publishable_9-8MPMfPRZ-WEDIzdsV9FA_cCrXV1u6'
);

async function test() {
  try {
    const accounts = ['admin@example.test', 'hr@example.test', 'recruiter@example.test'];
    for (const email of accounts) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: 'test123456'
      });
      console.log(email, error ? error.message : 'SUCCESS', data.user?.id || '');
    }
  } catch(e) {
    console.error('Error:', e.message);
  }
}

test();