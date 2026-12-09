async function testLogin(email, password) {
  const res = await fetch('http://127.0.0.1:3000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const text = await res.text();
  console.log(email, 'HTTP', res.status);
  console.log(text.slice(0, 2000));
  console.log('---');
}

await testLogin('newuser@example.test', 'test123456');
await testLogin('approver.alnoor@example.test', 'test123456');
await testLogin('admin@example.test', 'test123456');
await testLogin('hr@example.test', 'test123456');
await testLogin('recruiter@example.test', 'test123456');