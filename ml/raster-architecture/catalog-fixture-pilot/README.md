# Blackline catalogue block retrieval – first conservative research pilot (NOT APPROVED)

No product files changed, no site publication. Research on repository base `5195cfafee3473d25b4dc25b092186d878670e47`, using only the user's stock/public Blackline catalogue and room drawings; no external model, network inference or proprietary blocks. Original source `assets/architecture-demand-v1/catalog.json` (metres, 28 original vector symbols) and per-block JSON `parts`, exposed in the real native CAD block viewer via `assets/cad2d-architecture-pack.js`. The pilot only uses supported 19 catalogue variants from that catalogue; ignores unverified `blackline-original-review-manifest.json` and old GSStnb assets whose licensing is inconsistent. All inserted primitives are copied in source coordinates, **not redrawn from the raster**. One native `INSERT` per proposed object, category-specific A-* layer, uniform scale and rotation, editable LWPOLYLINE, LINE, CIRCLE and ELLIPSE definitions. SHA256 of each original catalogue JSON accompanies report. No door/window/isolated-chair approval in this pilot; the existing separate structural opening detection is not replaced.

## Pipeline

1. Input calibrated image with metre/pixel frame; local paper normalization. For tests derive scale from source DXF rendering only, not inferred image scale. Handle JPG compression/noise.
2. Search full raster over rotations 0/90/180/270°, scale .8/.9/1/1.1/1.2, no room label or annotation read by classifier. Generate candidate locations via FFT correlation of source ink and genuine native catalogue templates.
3. Source-backed support and precision within candidate footprint using bounded ~1.8 cm pixel neighbourhood; F1 and margin against distinct class hypotheses. Locked gate support ≥ .94, precision ≥ .90, F1 ≥ .94, alternative-class margin ≥ .10. Candidate that does not pass remains review. No invented fixture and no auto-publication. Review pixels are preserved in separate `*-residual.png` (black denotes source ink not explained by accepted candidate), original raster unchanged, all templates/gates in JSON. Candidate DXF output contains only proposed block inserts with original geometry, not a complete plan; source walls/doors/residual remain outside the candidate DXF, deliberately not claimed as reconstructed. In a real integration residual must remain in existing A-REVIEW and user must approve the proposal.
4. Export DXF R2000 metres, run existing Blackline WASM `dxf_to_dwg`, `dwg_to_dxf`, verify native blocks and geometry with independent ezdxf reader. No network or external conversion service.

## Falsifiable results

An initial permissive pass (archived as `catalog_fixture_v1.py`, not selected for use) produced false positives on stock images; it was rejected. Thresholds were tightened using calibration layout seed 1 only, then new held-out layouts 17/23/28 with separately generated placements, rotations and native template IDs. This is **layout holdout**, not unknown symbol geometry holdout. Independent heldout stock room DXFs (bath-01, bath-03, suite-03) provide a distinct geometry test; handles identifying target toilets, bidets, shower, basins and bed manually specified in code, raster created from model entities except floor hatch, dims and texts. All findings are proposals, not approval. No visual neural network training; scores are geometric similarity, not model confidence/probability.

| Dataset | Ground-truth targets | Correct proposals | Wrong proposals | Missed |
| --- | ---: | ---: | ---: | ---: |
| Calibration layout (same catalogue geometry) | 6 | 6 | 0 | 0 |
| 3 new held-out layouts (same catalogue geometry) | 18 | 18 | 0 | 0 |
| 55px/m JPEG48 held-out layout, illumination gradient .58–1, noise σ4 | 6 | 4 | 0 | 2 (WC, bidet) |
| 3 genuinely different stock plan geometries | 14 | 0 | 0 | 14 (all retained in residual) |

Heldout exact-geometry mean IoU .963, mean bbox-centre error 1.06 cm, max 1.62 cm; 18/18 rotations and uniform scales exact. Low-res holdout 4/4 accepted rotations/scales exact, max centre error 1.79 cm. Metrics are limited to annotated target objects, not all furniture / backgrounds / wall pixels. No assertion that arbitrary JPG can be read. Raw stock alternate geometry **failed recognition (recall 0%)**; appropriate abstention under strict gates, not successful reconstruction. Need a class-specific semantic recognizer separately trained/validated on disjoint symbol families and independently labeled real source plans, then fit an actual catalogue block to that observed footprint and orientation. No automated kitchen/door/window/chair claim.

Native DWG results: 5 nonempty files / 28 proposals retained exact original geometry, block name, layer, insertion point, rotation, scales, units metres (INSUNITS=6), exploded bbox; 0 audit errors and 0 fixes. AC1015 valid signatures. 3 empty stock proposal roundtrips are vacuous, excluded from meaningful count. No production conversion changed.

## Integration seam (future only)

`convert/plan-vectorize.js` around line 185 passes original `rgba` + calibration through `A.rebuild()` and `T.dxf()` to Capataz multi-pass. `plan-architecture.js` returns paths/layers plus doors/windows and residual; no semantic fixture detector. `convert/plan-trace.js` function `dxf()` currently exports reconstructed wall/door/window block definitions, writes all INSERT transforms as unit scale and rotation 0 near line 119. To implement this in product later, add an independently validated list of `catalogue_id`, original primitive definition, transform metres, source evidence IDs/bbox, score/margin and residual, with actual 41/42/43 and 50 group codes. Compare re-rasterized native blocks against original, not proposed geometry alone. Minimize unmatched human review; context can warn but never invent an object. Keep current Convert/Mind UI and source original unchanged.

## Reproduction

Requirements Python 3, numpy, scipy, Pillow, ezdxf; Node 22+, repository's tracked Blackline DWG WASM (`dwg-wasm/pkg/blackline_dwg.js` and `.wasm`). Work from pilot folder; `/path/to/repository` is exact base or compatible stock catalogue version. No services needed.

```
python catalog_fixture_pilot.py --repo /path/to/repository --out results
python noisy_holdout.py --repo /path/to/repository --out results
node catalog_roundtrip.mjs /path/to/repository results
python validate_roundtrip.py --repo /path/to/repository --out results
```
