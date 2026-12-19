# Textify — Image to Text for Figma

Textify extracts text from selected images or frames and lets you copy the
result or place it on the canvas as editable text. The original plugin is
available on [Figma Community](https://www.figma.com/community/plugin/1551795530496436237).
This repository contains the plugin source and a self-hostable Google Cloud
Vision adapter. It is not connected to the hosted Community plugin's OCR service.

## Try without Google Cloud

1. Use Node.js 22. Run `npm ci` and `npm run build` in this directory.
2. In a terminal from this directory, run `npm --prefix backend run start:mock`.
   The mock runs on localhost only and does not need backend dependencies,
   credentials, or a billing account.
3. In Figma Desktop, choose Plugins → Development → Import plugin from manifest
   and select `dist/manifest.json`.
4. Run Textify on a synthetic image to try copying or inserting editable text.
   The mock returns canned text; it does not recognize the image contents.

## Use your own Google Cloud Vision project

For real OCR, enable Vision and configure
[Application Default Credentials](https://cloud.google.com/docs/authentication/provide-credentials-adc)
in your own Google Cloud project. Stop the mock, then run
`npm --prefix backend ci` and `npm --prefix backend start`.
Real OCR forwards selected images to Google Cloud Vision and is subject to
Google's pricing. Do not commit credentials, put access tokens in the plugin
UI, or expose the example local server to the internet.

## Run the smoke tests

Run `npm test` after `npm ci` with port 3000 free. The tests check the built
manifest and local mock OCR responses without Google credentials or real OCR
requests. These tests do not measure OCR accuracy or exercise the Figma UI.

## License

The source in this repository is available under the [MIT License](LICENSE).
Third-party dependencies remain under their own licenses.
