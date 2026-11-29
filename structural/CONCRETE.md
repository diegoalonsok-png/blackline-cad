# Concrete design and foundations — development specification

Scope: a standalone experimental structural module. No changes to CAD runtime or automatic structural design approval.

## Source register (verified bibliographic records, not yet clause-level implementation)
- Pedro Perles, Hormigón armado: teoría y cálculo, Nobuko. CPAU catalogue: https://cpau.opac.com.ar/pergamo/documento.php?id=CPAU.1.14474&recno=14474&ui=1 . Didactic framework: flexure, crossed/ribbed slabs, beams, columns, bases and stairs.
- Pedro Perles, Hormigón armado: torsión / bases excéntricas / pretensado, Nobuko, 2005. https://cpau.opac.com.ar/pergamo/documento.php?id=CPAU.1.14485&recno=14485&ui=1 .
- ACI MNL-17(21), Reinforced Concrete Design Handbook, explicitly based on ACI 318-19. https://www.concrete.org/store/productdetail?ItemID=MNL17U21&Language=English&Units=US_Units . Use only for edition-matched examples; do not claim compatibility with newer editions.
- European Commission JRC, Eurocode 2: Design of Concrete Buildings, Worked Examples. https://publications.jrc.ec.europa.eu/repository/handle/JRC89037 . Historical examples for edition-matched verification, not substitute for applicable current EN standards and national annexes.
- Roark: analytical mechanics reference; CIRSOC, ACI and EN 1992/EN 1997: separate prospective rule packs. Verify governing editions, local adoption, licensing and exact clauses before implementation.

## Development matrix
- Columns: gross elastic stress baseline implemented; next strain compatibility N-Mx-My, slenderness, second order, ties, axial-flexural interaction, confinement.
- Beams: prior simply supported elastic solver; next continuous, rectangular/T/L/inverted sections, effective flange, bending, shear, torsion, crack and deflection checks.
- One-way slab: simple supported gross elastic strip implemented; next continuity, design strips, reinforcement and service checks.
- Two-way crossed slabs: next plate solution, edge restraint, openings, load distribution and reinforcement in both directions. No automatic one-way substitution.
- Flat slabs without beams: next plate/shell model, column/middle strips, punching with unbalanced moment, edge/corner supports, openings and deflection.
- Stairs: straight inclined waist own weight implemented; next steps, landings, supports, actions, bending and reinforcement; later folded/curved stairs.
- Foundations: centered and biaxially eccentric full-contact rigid footing pressures implemented; next unilateral contact, combined footings, strap beams, mats, soil data, settlement, sliding, overturning, geotechnical resistance, punching, shear, flexure, and reinforcement.
- Detailing: bar centerline geometry already exists; next rule-specific anchorage, bends, laps, cover and collision checks; dimensioned drawings and schedules only after engineering verification.

## Current functions
struct-concrete.js exposes only gross elastic rectangular stress, full-contact footing pressure, one-way elastic strip and stair waist own weight. SI m/kN/kPa. Compressive N positive in the section routine. Positive Mx increases compression/pressure at +y and positive My at +x. Footing N includes the relevant service vertical resultant supplied by the user; when the resultant leaves the biaxial kern no fictitious tensile pressure is returned. No bearing capacity, settlement or strength approval. No normative factors or material design implemented.

Run: node --test tests/struct-concrete.test.cjs. Independent benchmarks include equilibrium from corner pressures, comparison to the existing beam solver, and geometric stair volume. Bibliographic references above guide future design; they have not been fully consulted or transcribed.
