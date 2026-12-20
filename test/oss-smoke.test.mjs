import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, access } from 'node:fs/promises';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

test('the Figma build has all manifest entry points', async () => {
  const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'));
  await Promise.all([manifest.main, manifest.ui].map(file => access('dist/' + file)));
  assert.ok(manifest.networkAccess.devAllowedDomains.includes('http://localhost:3000'));
});

test('the local adapter can be tested without Google credentials', { timeout: 10000 }, async t => {
  const proc = spawn(process.execPath, ['backend/local.mjs', '--mock', '--ephemeral-port'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const exited = once(proc, 'exit');
  t.after(async () => { if (proc.exitCode === null && proc.signalCode === null) proc.kill(); await exited; });
  const lines = createInterface({ input: proc.stdout });
  t.after(() => lines.close());
  const [line] = await Promise.race([
    once(lines, 'line'),
    exited.then(([code]) => { throw new Error('Mock server exited before listening: ' + code); })
  ]);
  const ready = /^Textify OCR: (http:\/\/localhost:[0-9]+\/api\/ocr)$/.exec(line);
  assert.ok(ready, 'Expected the mock server to report its local URL');
  const url = ready[1];
  assert.notEqual(new URL(url).port, '3000');
  const post = body => fetch(url, { method: 'POST', headers: {'Content-Type': 'application/json'}, body });
  await t.test('returns one synthetic result per image', async () => {
    const res = await post(JSON.stringify({ images: ['aGVsbG8=', '7JWI64WV'], languages: ['ko', 'en'] }));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { texts: ['Textify mock OCR', 'Textify mock OCR'] });
  });
  await t.test('rejects empty image lists and malformed JSON', async () => {
    for (const body of ['{"images":[]}', '{']) assert.equal((await post(body)).status, 400);
  });
  await t.test('answers browser preflight without calling Google', async () => {
    const res = await fetch(url, { method: 'OPTIONS' });
    assert.equal(res.status, 204);
    assert.match(res.headers.get('access-control-allow-methods'), /POST/);
  });
});
