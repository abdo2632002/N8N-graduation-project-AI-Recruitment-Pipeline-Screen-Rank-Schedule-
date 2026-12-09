import { readFileSync } from 'node:fs';
import path from 'node:path';

const pdf = readFileSync(path.resolve('demo-cv-layla-hassan.pdf'));
const fd = new FormData();
fd.append('posting_id', '85e2ab02-5cd2-4766-915c-cbf1bfeb0464');
fd.append('full_name', 'Layla Hassan');
fd.append('email', `layla.hassan.${Date.now()}@example.test`);
fd.append('phone', '+201001234567');
fd.append('consent', 'true');
fd.append('cv', new Blob([pdf], { type: 'application/pdf' }), 'layla-hassan-cv.pdf');

const started = Date.now();
try {
  const res = await fetch('http://127.0.0.1:3000/api/public/apply', {
    method: 'POST',
    body: fd,
    signal: AbortSignal.timeout(150000),
  });
  const text = await res.text();
  console.log('HTTP', res.status, 'elapsed_ms', Date.now() - started);
  console.log(text.slice(0, 2000));
} catch (e) {
  console.log('ERROR', e.name, e.message, 'elapsed_ms', Date.now() - started);
}
