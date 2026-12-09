# AdSense activation checklist — Blackline Convert
- Existing account identified from Google notice dated 2026-10-31; reactivate it in AdSense before serving ads.
- Domain blackline-cad.org: root ads.txt and /convert/ meta verification prepared with the existing publisher ID. No advertising requests or ad slots are enabled.
- Confirm the domain is accepted and ownership verified. Use Google AdSense Privacy & messaging to configure and publish a Google-certified CMP for EEA, UK and Switzerland, and any additional applicable consent obligations.
- Once approved, use manual responsive ad units generated in the AdSense account, only on /convert/ in the guide/content section, visually separated from conversion cards, upload controls, progress and download links. No auto ads, overlays or sticky download-adjacent placements.
- Review Cloudflare Content-Security-Policy for the actual Google ad/CMP endpoints and test the smallest scoped change; do not disable CSP globally. No advertising scripts in the CAD editor. Verify consent and no accidental clicks before release.
- Google policies: https://support.google.com/adsense/answer/13554116 and https://support.google.com/adsense/answer/7584263.
- Conversion QA: run `node convert/mesh.test.cjs`, then install Playwright and Chromium and run `node convert/browser-smoke.cjs` against a local static server. Browser suite checks real downloads, including image size, file signatures, CSV, GLB, DXF SVG, DWG round trip, and PDF. No test ad clicks.
