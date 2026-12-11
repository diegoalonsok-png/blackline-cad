# AdSense activation checklist — Blackline Convert
- Existing account identified from Google notice dated 2026-10-31; reactivate it in AdSense before serving ads.
- Domain blackline-cad.org: root ads.txt and /convert/ meta verification prepared with the existing publisher ID. No advertising requests or ad slots are enabled.
- Confirm the domain is accepted and ownership verified. Use Google AdSense Privacy & messaging to configure and publish a Google-certified CMP for EEA, UK and Switzerland, and any additional applicable consent obligations.
- Once approved, use manual responsive ad units generated in the AdSense account, only on /convert/ in the guide/content section, visually separated from conversion cards, upload controls, progress and download links. No auto ads, overlays or sticky download-adjacent placements.
- Review Cloudflare Content-Security-Policy for the actual Google ad/CMP endpoints and test the smallest scoped change; do not disable CSP globally. No advertising scripts in the CAD editor. Verify consent and no accidental clicks before release.
- Google policies: https://support.google.com/adsense/answer/13554116 and https://support.google.com/adsense/answer/7584263.
- Conversion QA: run `node convert/mesh.test.cjs`, then install Playwright and Chromium and run `node convert/browser-smoke.cjs` against a local static server. Browser suite checks real downloads, including image size, file signatures, CSV, GLB, DXF SVG, DWG round trip, and PDF. No test ad clicks.

## Release lock (2026-12-09)
- Run `node convert/adsense-guard.cjs` from the repository checkout. The independent **Blackline AdSense isolation** workflow runs on every push and pull request, including CAD changes.
- Current release is verification-only: ads.txt at the domain root, one meta tag in Convert, zero live Google ad loaders or slots. Any detected advertising marker in tracked runtime files fails the check.
- Keep Auto ads disabled in the private AdSense account. This cannot be validated by repository inspection. Do not activate until account/site approval, phone/payment setup, valid manual unit IDs and consent requirements are confirmed.
- Activation requires a separate reviewed change: allow only the specific Convert entrypoint, add a default-off switch and a strict pathname gate, test network requests on CAD and Portal, and retain a restrictive global CSP. The current guard intentionally blocks activation until revised with those controls. Disable the Convert switch or revert the advertising-only change if a regression appears.
- This source check is not proof of live Cloudflare deployment or account configuration. Never click live ads during QA.

## Activación (9 dic 2026, pedida por el dueño del sitio)
- `convert/ads.js` carga AdSense solo en `/convert/` de blackline-cad.org. Apagado: `enabled:false`.
- `slot` vacío: no hay bloque manual hasta contar con el número de unidad. `europe:false`: no carga en Europa hasta publicar el mensaje de consentimiento certificado.
- La CSP ampliada vale solo para `/convert/`; el guard falla si la publicidad aparece en otro archivo o cabecera. Reemplaza el "Release lock" anterior.

## Bloque manual (11 dic 2026)
- Bloque de display adaptable "Convert guia adaptable", slot `6792539286`, cargado en `convert/ads.js` dentro de `#ad-guide` (al final de la página, separado de las herramientas).
- `europe:false` sigue: el editor del mensaje de consentimiento de Privacidad y mensajes no abrió mientras el sitio está en revisión. Publicar el mensaje certificado y recién entonces pasar a `europe:true`.
