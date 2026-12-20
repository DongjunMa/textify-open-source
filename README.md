# Textify — Image to Text for Figma

Textify extracts text from selected images or frames and lets you copy the
result or place it on the canvas as editable text. The original plugin is
available on [Figma Community](https://www.figma.com/community/plugin/1551795530496436237).
This repository contains the plugin source and a self-hostable Google Cloud
Vision adapter. It is not connected to the hosted Community plugin's OCR service.

## Build and import

1. With Node.js 22, run `npm ci` and `npm run build` in this directory.
2. In Figma Desktop, choose Plugins → Development → Import plugin from manifest.
   Select `dist/manifest.json`.
3. Run the OCR adapter as described below before trying image extraction.

## Run the OCR adapter locally

1. Enable the Vision API in your own Google Cloud project and configure
   [Application Default Credentials](https://cloud.google.com/docs/authentication/provide-credentials-adc).
   Google Cloud Vision usage is governed by Google's pricing. Never commit credentials.
2. In `backend/`, run `npm ci` and `npm start`.
3. Select a non-sensitive test image in Figma and run Textify. The development
   build sends the image to the local adapter, which forwards it to Google Cloud
   Vision. Use the mock mode in the backend README for a test without credentials or uploads.

The example server is intended for local development, not public exposure.
Do not bundle a secret or a shared access token in the plugin UI.

## Run the smoke tests

Run `npm test` after `npm ci`. The tests use a temporary local port, so you can
leave the development adapter on port 3000 running. They check the built manifest
and mock OCR responses without Google credentials or real OCR requests. These
tests do not measure OCR accuracy or exercise the Figma UI.

## License

The source in this repository is available under the [MIT License](LICENSE).
Third-party dependencies remain under their own licenses.
