import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://ozmdftyonxydqdzbcawx.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96bWRmdHlvbnh5ZHFkemJjYXd4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NjcxNjE5NSwiZXhwIjoyMTEyMjkyMTk1fQ.dummy'
);

async function test() {
  try {
    const accounts = ['admin@example.test', 'hr@example.test', 'recruiter@example.test'];
    for (const email of accounts) {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password: 'test123456',
        email_confirm: true
      });
      console.log(email, error ? error.message : 'CREATED', data.user?.id || '');
    }
  } catch(e) {
    console.error('Error:', e.message);
  }
}

test();