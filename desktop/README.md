# CAD2D3D BIM Desktop — experimental online preview

Separate Electron desktop shell for the canonical HTTPS site. Does not modify the web editor, payment configuration, 90-day trial, or UI. Internet required. This is not yet a standalone offline CAD engine.

## Local macOS test
Install Node.js LTS, then from this directory run `npm install` and `npm start`. To build a local DMG use `npm run dist -- --mac`. On Windows use `npm run dist -- --win`, on Linux `npm run dist -- --linux`. Build on the target OS. Verify dependency versions and commit a lockfile after the first successful installation.

## Acceptance tests
- Compare both 2D and 3D toolbars and palettes against the website at equal viewport dimensions.
- Test DXF/DWG import, local save and PDF export.
- Test account login, checkout and return flow with test credentials only. External authentication/payment pages open in the system browser; session handoff is not implemented and may require further work.
- Verify existing free/Pro restrictions and 90-day trial; do not reset or bypass trial state. Anonymous browser and desktop storage are separate, so identity continuity must be verified before public distribution.
- Test Intel and Apple Silicon separately. Check performance and file dialogs.
- No public release before security review, code signing, notarization (macOS), and verification of billing and licenses. Offline packaging and secure updates are separate future milestones.

Electron was selected for the first prototype to preserve Chromium rendering. No installer has been built or tested yet.
