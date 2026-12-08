# Production-readiness benchmark — 2026-12-07

In response to the Meta AI external assessment. The existing portal remains separate from the editor. No pricing, feature gates or watermarks have been changed.

## Reproducible baseline

Run `node scripts/benchmark-browser-production.cjs` with Playwright and Chromium installed, or use the GitHub Actions workflow **CAD browser production performance baseline**. It serves the checked-out application locally and measures the real browser rendering scheduler after generating 1,000, 5,000 and 10,000 mixed 2D entities. Includes DXF encode/parse, entity count, units, warnings, frame interval p50/p95, draw timing p95, heap estimate where available, environment and browser version. Programmatic viewport changes exercise the scheduler, not physical mouse latency. It does not simulate BIM solids, complex blocks, end-user input, Safari, real client files, PDF print or DWG fidelity.

Proposed initial acceptance at 5,000 entities: p95 frame interval ≤33.4 ms, p95 full draw ≤33.4 ms, DXF encode and parse each ≤5 s, exact entity count, metres preserved and no parse warnings. The targets are proposals, not results. Default workflow records misses without failing on timing variance; `CAD_BENCH_STRICT=1` enables the timing gate. The report is downloadable from Actions. No claim of production readiness until independent full workflow tests pass.

## Next evidence gates

- P0: real mixed architectural project with blocks, dimensions, hatches, XREFs, undo/redo and save/reopen; record input latency and failures separately from draw times.
- P0: verify 5 m test length produces 100 mm in vector PDF at 1:50 with an independent PDF measurement and physical printer at actual size. Existing example: examples/scale-1to1-test.dxf.
- P0: DXF → DWG → DXF with independent geometry, units, layers and block verification. Existing workflow verify-dwg-browser-20261129.yml is a separate test, not proof of arbitrary DWG equivalence.
- P1: show wall + parametric door + section + IFC4 in one real 60-second demonstration. Verify IFC classes, storeys, material and net quantities in a separate reader.
- P1: link evidence and explicit trial terms from existing portal without altering layout or pricing.

Do not upgrade a numerical product rating merely because a test is added. Publish measured results, failures and limitations.

## Baseline measured — 7 December 2026 (Argentina)
Source: https://github.com/diegoalonsok-png/blackline-cad/actions/runs/47953459147, commit 80a470c37b50ab90854924c385145989b6fcfa12. All three synthetic cases met proposed targets. Values in milliseconds:

| Entities | p95 frame interval | p95 full draw | DXF encode | DXF parse | Entity count retained | Errors |
|---:|---:|---:|---:|---:|---:|---:|
| 1000 | 16.7 | 2.4 | 11.6 | 10.3 | 1000 | 0 |
| 5000 | 16.7 | 5.5 | 17.9 | 33.3 | 5000 | 0 |
| 10000 | 16.7 | 8.2 | 46.7 | 64.8 | 10000 | 0 |

The extended benchmark adds 25000, 50000 and 100000 mixed primitive entities and a 5 m vector PDF line on A3 at 1:20, 1:50, and 1:100. PDF scale is independently inspected using PyMuPDF (tolerance 0.1 mm in the digital PDF). This is not physical printer validation and does not certify dimensional fidelity of all entities. Extended results pending workflow. No production limits inferred before measurement.
