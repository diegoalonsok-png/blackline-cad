# Blackline Structural Engineering — experimental, standalone

This module is intentionally isolated from CAD2D3D. Do not load it from index.html, the CAD bootstrap, service worker precache or shared runtime. A future separately served interface may exchange explicit, versioned structural-model files with CAD; no automatic modification of drawings. A future optional link can be disabled without changing the drafting engine.

Phase 1: elastic analysis of a simply supported prismatic beam, full-span distributed load and interior point loads. SI units: m, kN, kN/m, kN/m² (E), m⁴ (I). The caller supplies all loads and stiffness explicitly. Results are analytical, not code compliance or reinforcement design.

Reference basis: static equilibrium and Euler–Bernoulli beam theory. Tests compare independent standard closed-form solutions for uniform and concentrated loads and boundary conditions. Pedro Perles and Roark are proposed study references, not claims that their editions have been transcribed or validated.

Future phases: load take-down with confirmed supports; 2D frame analysis; jurisdiction-specific code packs with edition and adoption metadata; reinforcement geometry and schedules; independent verification. Unsupported configurations must fail closed. No construction-ready output or approval until independently validated and reviewed by a qualified professional.

Run: `node --test tests/struct-core.test.cjs`.

## Phase 2 — experimental bar geometry

`struct-rebar.js` provides explicit straight tangent lengths in mm, signed bend angles in degrees, inner bend radius in mm, diameter, quantity and density in kg/m³. The centerline radius is the inner radius plus half the bar diameter; each arc length is centerline radius times the absolute angle in radians. The returned line/arc path is suitable as a future geometric input to CAD drawings. Nominal mass is based on circular cross-section and centerline length.

The module does **not** establish allowable bend radii, anchorage, hook shapes, overlap, tolerances, fabrication cut length, strength or regulatory compliance. No construction-ready schedules are generated. No dependency from CAD2D3D or its existing experimental beam laboratory. Tests: `node --test tests/struct-rebar.test.cjs`.

## Phase 3 — general analytical mechanics and force units
The independent beam lab now accepts kN or tonne-force (tf) for loads and displays reactions and moments in the selected units. 1 tf = 9.80665 kN exactly under standard gravity; t denotes mass, not force. E remains in kN/m² and length in m. Shear, moment and deflection plots include explicit sign conventions and independently labelled vertical scales. Point-load shear jumps are rendered with both one-sided values.

`struct-mechanics.js` shares the kN-m contract. Experimental reference functions cover homogeneous isotropic solid circular sections under axial force, biaxial bending and Saint-Venant torsion; ideal Euler elastic flexural buckling; reference wind kinetic pressure only; and a static unit-load influence line for a simply supported bridge span. These are analytical benchmarks, NOT general flexural-torsional buckling, wind design, member capacities or bridge certification. The additional mechanics functions are currently API-only.

## General engineering roadmap and acceptance gates
- Core: explicit nodes, connectivity, supports, local axes, eccentricities, releases, distributed/point loads, combinations, equilibrium, stiffness, singularity and conditioning checks. Next: planar trusses and frames, spatial frames, second-order analysis, mesh convergence for shells/solids.
- Steel: elastic and plastic section properties, shear center, Saint-Venant torsion and restrained warping, Vlasov beam theory, lateral-torsional and flexural-torsional buckling, local buckling, connections and fatigue.
- Timber: orthotropic material axes, service/moisture classes, creep, glulam/CLT, connection slip, fire and stability.
- Concrete: cracking, stiffness, creep/shrinkage, flexure, axial interaction, shear, torsion, punching, anchorage, lap and detailing; prestressing later.
- High-rise wind: code-specific wind fields, exposure, height profiles, dynamic modes, gust and torsional response, across-wind and acceleration; require specialist aerodynamic evidence where applicable.
- Bridges: influence lines/surfaces, vehicle load placement, moving load envelopes, fatigue, bearings, temperature, staged construction, curved decks and coupled torsion, dynamics and aeroelastic stability.
- Standards: separately versioned jurisdiction packs, including national adoption dates; CIRSOC/INPRES, Eurocodes with national annexes, US ASCE/ACI/AISC/NDS/AASHTO. No compliance claim until exact editions and independently reviewed clause-level implementations are available.
- Documentation: force and displacement plots, units, assumptions, load path, combinations, formulas and references; reinforcement geometry to drawings and schedules only after the appropriate design/detailing checks.
- Validation: closed-form benchmarks, independently computed reference cases, mesh/refinement convergence, published validation datasets and comparison against established solvers with documented differences. Reject unsupported configurations and never mark experimental calculations as construction-ready.

Bibliographic study plan (not evidence of implemented formulas): Perles; Roark; Timoshenko and Gere; Vlasov; Bathe; Zienkiewicz; Paz; Simiu and Scanlan; AISC bridge design references. Confirm editions and licensing before using source examples or tables. Keep all dependencies, UI and optional future CAD exchange isolated.
