# Textify OCR adapter

Install dependencies with `npm ci` and run `npm start` from this directory.
The local server binds only to `localhost:3000`. `POST /api/ocr` accepts a JSON
object containing `images` (an array of base64-encoded images) and optional
language hints; it returns an array of extracted strings in `texts`.

For real OCR, use Google Application Default Credentials in your environment
and enable Vision on your Google Cloud project. The example does not include
service credentials. Images are sent to Google Vision in real OCR mode.

For a local UI wiring check without calling Google, run `npm run start:mock`.
This returns synthetic text, not OCR results. Do not expose the local server to
the internet or use the mock for real OCR.
