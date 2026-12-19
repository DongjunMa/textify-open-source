import { ImageAnnotatorClient } from '@google-cloud/vision';

const client = new ImageAnnotatorClient({
  credentials: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON
    ? JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON)
    : undefined
});

const ALLOWED_ORIGIN = process.env.CORS_ALLOW_ORIGIN || '*';
const ALLOWED_HEADERS = 'Content-Type, Authorization';
const ALLOWED_METHODS = 'POST, OPTIONS';

function applyCors(res) {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS);
  res.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS);
}

function send(res, status, body) {
  applyCors(res);
  if (body === undefined) {
    res.status(status).end();
    return;
  }
  res.status(status).json(body);
}

function buildRequests(images = [], languageHints = []) {
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error('images must be a non-empty array of base64 strings');
  }
  return images.map((content) => {
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('Each image must be a non-empty base64 string');
    }
    const request = {
      image: { content },
      features: [{ type: 'DOCUMENT_TEXT_DETECTION' }]
    };
    if (Array.isArray(languageHints) && languageHints.length) {
      request.imageContext = { languageHints };
    }
    return request;
  });
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    send(res, 204);
    return;
  }

  if (req.method !== 'POST') {
    send(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  try {
    if (process.env.SERVICE_AUTH_TOKEN) {
      const authHeader = req.headers.authorization || '';
      const provided = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : authHeader.trim();
      if (provided !== process.env.SERVICE_AUTH_TOKEN.trim()) {
        send(res, 401, { error: 'Unauthorized' });
        return;
      }
    }

    const { images, language, languages } = req.body ?? {};
    const LANGUAGE_HINTS = {
      auto: [],
      kor: ['ko'],
      eng: ['en']
    };
    const normalize = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
    const expand = (code) => {
      const normalized = normalize(code);
      if (!normalized) return [];
      const mapped = LANGUAGE_HINTS[normalized];
      if (Array.isArray(mapped)) return mapped.map(normalize);
      return [normalized];
    };
    const dedupe = (values) => {
      const seen = new Set();
      const result = [];
      for (const value of values) {
        const normalized = normalize(value);
        if (!normalized || seen.has(normalized)) continue;
        seen.add(normalized);
        result.push(normalized);
        if (result.length >= 3) break;
      }
      return result;
    };

    const explicitHints = Array.isArray(languages)
      ? dedupe(
          languages
            .filter((entry) => entry != null)
            .flatMap((entry) => expand(entry))
        )
      : [];

    let languageHints = explicitHints;

    if (!languageHints.length) {
      const fallbackHints = expand(language);
      languageHints = dedupe(fallbackHints);
    }
    const [result] = await client.batchAnnotateImages({
      requests: buildRequests(images, languageHints)
    });

    const responses = result?.responses ?? [];
    const texts = responses.map((entry) =>
      entry?.fullTextAnnotation?.text || entry?.textAnnotations?.[0]?.description || ''
    );

    send(res, 200, { texts, responses });
  } catch (error) {
    console.error('[Vision OCR] error:', error);
    const message = error instanceof Error ? error.message : 'Unexpected error';
    send(res, 400, { error: message });
  }
}
