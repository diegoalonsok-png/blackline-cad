# Internal CAD parity work — 2026-12-12

Improve existing commands; do not create duplicate aliases or replacement BIM, XREF or dynamic block modules. Existing modules: cad-bim.js (2D inventory and quantities), cad3d-lab.js (3D/BIM), cad-bloques-dinamicos.js (authoring), native XREF in index.html. Keep workspace layout locked.

First patch: native MIRROR reflects primitive geometry, supports independent uniform block references via existing flipBlockX, preserves metadata, respects locked/hidden layers, offers copy or replace and records one undo transaction. Linked walls/openings, associative dimensions, external refs, complex hatch patterns, projected dimensions, unsupported block geometry and nonuniform imported blocks are refused before mutation. These need targeted future tests and coordinated transformation rather than duplicate commands. No claim of full parity or DWG round-trip fidelity.

Next: test native BIM quantity and IFC exchange, dynamic parameter and visibility actions, XREF attach/reload/paths, split drawing transfer, then geometry commands and DWG round-trip using real licensed fixtures. Inventory and test before changing. Keep failures documented. No UI redesign.

## CI and DXF follow-up
Main 1397 passed / 11 failed (1410 total); PR #545 1398 passed / 11 failed (1411 total). Same failing test names; mirror regression passed. Cloudflare preview, performance, layout lock and AdSense isolation passed. DWG Worker build failed both on main and PR. New synthetic round-trip test uses actual native DXF writer and parser with a minimal isolated model; two editable block inserts, meters, no warnings, reflected line and arc geometry verified. This is not a browser or binary DWG test. Linked BIM remains protected from unsupported transformations; full parity and fusion are pending.
