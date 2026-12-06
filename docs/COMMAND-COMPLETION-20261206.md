# Command completion — 2026-12-06

BLEND: sampled cubic Bézier transition, 48 straight segments; original open straight entities remain unchanged. SKETCH: pointer-captured freehand polyline, 3-pixel sampling, bounded to 4096 vertices, cancel before committing, one undo step. Both use the existing selection, history and active-layer checks. Browser interaction and full CI remain necessary.

Remaining placeholder commands: REGION (no independent region entity), SPLINEDIT (grips/PEDIT), JUSTIFYTEXT (properties), REFEDIT (BEDIT), DIMBREAK and TOLERANCE. Do not describe their unavailable variants as working. A native region or annotation representation requires geometric, serialization, DXF and plotting tests. No parallel engine added.
