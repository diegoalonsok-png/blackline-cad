# Blackline Structural Engineering — experimental, standalone

This module is intentionally isolated from CAD2D3D. Do not load it from index.html, the CAD bootstrap, service worker precache or shared runtime. A future separately served interface may exchange explicit, versioned structural-model files with CAD; no automatic modification of drawings. A future optional link can be disabled without changing the drafting engine.

Phase 1: elastic analysis of a simply supported prismatic beam, full-span distributed load and interior point loads. SI units: m, kN, kN/m, kN/m² (E), m⁴ (I). The caller supplies all loads and stiffness explicitly. Results are analytical, not code compliance or reinforcement design.

Reference basis: static equilibrium and Euler–Bernoulli beam theory. Tests compare independent standard closed-form solutions for uniform and concentrated loads and boundary conditions. Pedro Perles and Roark are proposed study references, not claims that their editions have been transcribed or validated.

Future phases: load take-down with confirmed supports; 2D frame analysis; jurisdiction-specific code packs with edition and adoption metadata; reinforcement geometry and schedules; independent verification. Unsupported configurations must fail closed. No construction-ready output or approval until independently validated and reviewed by a qualified professional.

Run: `node --test tests/struct-core.test.cjs`.
