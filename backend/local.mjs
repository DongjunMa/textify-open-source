import { createServer } from 'node:http';

const mock = process.argv.includes('--mock');
const handler = mock ? null : (await import('./api/ocr.js')).default;
const limit = 12 * 1024 * 1024;

const server = createServer(async (req, res) => {
  const output = (status, data) => {
    res.statusCode = status;
    if (data === undefined) return res.end();
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
  };
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.url !== '/api/ocr') return output(404, { error: 'Not found' });
  if (req.method === 'OPTIONS') return output(204);
  if (req.method !== 'POST') return output(405, { error: 'Method not allowed' });
  let body;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) return output(413, { error: 'Request too large' });
      chunks.push(chunk);
    }
    body = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return output(400, { error: 'Invalid JSON' });
  }
  if (!Array.isArray(body?.images) || !body.images.length ||
      body.images.some(image => typeof image !== 'string' || !image.trim())) {
    return output(400, { error: 'images must be a non-empty array of base64 strings' });
  }
  if (mock) return output(200, { texts: body.images.map(() => 'Textify mock OCR') });
  req.body = body;
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (payload) => output(res.statusCode, payload);
  await handler(req, res);
});
// Tests opt into an OS-assigned port so a running Figma adapter is not interrupted.
const ephemeral = mock && process.argv.includes('--ephemeral-port');
server.listen(ephemeral ? 0 : 3000, 'localhost', () => {
  const { port } = server.address();
  console.log('Textify OCR: http://localhost:' + port + '/api/ocr');
});
