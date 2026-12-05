# Blackline — MEP and rendering integration roadmap (2026-12-05)

## Current scope
The pilot `pilot-residential-80m2.dxf` is a metric, schematic, editable 2D reference (10 x 8 m envelope). It contains architecture and separate cold/hot water, sanitary drainage, vent, rainwater, electrical lighting/power/board, HVAC, gas and fire reference layers. It is NOT engineered, code-compliant or suitable for construction; no pipe/cable sizing, slopes, circuits, pressures, loads or clash results are certified. Import through existing DXF Open; no new command, toolbar, library entry or render engine is added. Keep the original project intact when testing. The 80 m² is gross envelope area, not net room area.

## Reuse before adding
- Inspect `index.html`, `cad-bim.js`, `cad3d-lab.js`, `cad-arq-pro.js`, and the existing catalog/import path; use one model, undo stack, renderer and command registry.
- Existing open PRs #416, #423 and #458 already address render and illumination; #425, #454, #393 and #348 address ArqAssist design; #451, #452, #363 and #366 address BIM/IFC. Consolidate/rebase/test these before implementing overlapping work. #289 covers some interference behavior. #455/#456 concern UI; do not change toolbar layout here.
- Preserve existing DXF/DWG workflows and versioned project formats. Do not add paid APIs or parallel AI trainers. Do not claim that experimental PyTorch models are already production-ready.

## P0 — MEP project model and library
1. Extend existing BIM entity registry only after inventory: systems, segments, ports, fittings, equipment, fixtures, circuits and persistent source IDs. Canonical lengths in metres with display-unit conversion; diameter, elevation and slope explicit. Separate geometry from engineering inputs and distinguish user-confirmed values from estimates.
2. Add editable native symbols/blocks with connectors: water supply (cold/hot/return), drainage/vent/stormwater, power/lighting/data/earthing, heating/cooling/ventilation, gas and fire. Reuse equivalent existing assets by stable IDs, content hashes and geometry equivalence. Add filters to existing library, not a second library.
3. Import the pilot through current DXF parser and verify layers, extents, text and editing; add to the existing catalogue only after import and visual QA. Expand curated examples to small house, 120–150 m² house, two-storey house, apartment, office and commercial/accessible plans. Include separate discipline views and coordinated view.
4. Graph topology and routing: ports and junctions, connectivity, slope checks for gravity drainage, forbidden zones, structural/architectural conflicts, manual overrides. No automatic construction approval. Engineering calculations require explicit jurisdiction, assumptions and qualified review.
5. Use native 2D→3D source linking, existing clash detection and quantity workflow. Map supported IFC4 flow objects, ports and systems with round-trip tests; unsupported properties must be reported, never silently lost.

## P0 — Rendering quality
Consolidate #416/#423/#458; compare fixed cameras before/after on the same geometry. Improve existing render path rather than adding another engine: calibrated exposure/tone mapping, physically plausible material parameters, normal/roughness maps, soft shadows, ambient occlusion and reflection quality; use capability detection and progressive rendering. Keep image enhancement separate from geometric truth. Existing stylized render presets are reused; check linework, shadow coherence and preserving openings/geometry. Add golden-image benchmarks for exterior, interior, night and technical/sketch output. Quality settings should include a low-GPU mode and a cancellable high-resolution image export. Do not advertise path tracing or full global illumination unless verified.

## P1 — ArqAssist and broader quality
- Extend the current parser and solver, retaining literal quantities/units; generate editable architecture plus optional discipline layers from a text/voice brief, then show diagnostics and ask for missing engineering inputs. Validate door swings, access, room dimensions, adjacency and area.
- Evaluate existing training datasets and fixed cases before retraining. Verify numeric constraints and generated CAD entities, not only intent classification. Use one versioned model and retain fallback geometry.
- Reuse named scenes, source linking, IFC and quantities work; focus on 2D/3D update consistency, sections, schedules, linked views, project recovery, performance and import/export fidelity. Add UI accessibility and regression tests without changing established button dimensions.
- Gate release: tests on the current main, rebase, repeat tests, real browser import and screenshot evidence, correct counts/units/layers and no CAD regressions; merge only after review. A preview deployment is not production evidence.

## Acceptance
Pilot: opening in editor preserves units (metres), nonempty discipline layers, geometry and editable primitives, saving/reopening preserves them; users can isolate each system. Test 3D association separately when implemented. Network graphs, engineering checks, 3D MEP and automatic generation are future integration, not included in this DXF.
