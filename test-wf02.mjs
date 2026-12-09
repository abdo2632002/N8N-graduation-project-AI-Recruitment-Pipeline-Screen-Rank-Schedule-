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
  const res = await fetch('https://dinner-coexist-devourer.ngrok-free.dev/webhook/wf-02-candidate-apply', {
    method: 'POST',
    headers: {
      'ngrok-skip-browser-warning': '1',
      'X-SmartHire-Internal-Key': '5d6431cfbb4396fe44741be7a27c377965704783ea81e1079511e0fc40ec6d2b'
    },
    body: fd,
    signal: AbortSignal.timeout(150000),
  });
  const text = await res.text();
  console.log('HTTP', res.status, 'elapsed_ms', Date.now() - started);
  console.log(text.slice(0, 3000));
} catch (e) {
  console.log('ERROR', e.name, e.message, 'elapsed_ms', Date.now() - started);
}