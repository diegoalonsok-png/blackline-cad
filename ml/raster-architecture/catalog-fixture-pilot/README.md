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

## Second corrective pass – source-family semantic variants (NOT APPROVED)

`semantic_variant_pilot.py` builds a small labelled development prototype bank from native source DXF handles of the original three stock cases, plus labelled bathtub/bed variants in `amb-suite-01`. These source geometries serve **only as visual matching descriptors**, never exported as substitute CAD blocks. The model searches the full raster (four rotations, five scales), scores source-supported contour and footprint against each class prototype, requires a class margin, and can abstain. There is no ML neural model, no room-context classifier and no contextual invention. WC rotation is measured relative to rear/tank; bidet rear/faucet; bed head; basin faucet. Native catalogue class mapping uses existing original `architecture-demand-v1` symbols and `blackline-dk-demand-v1/dk-lavatorio.json` for standalone sinks (no invented countertop). Anisotropic native INSERT fit stays bounded by observed footprint and relative proportion; re-rasterized native block must have ≥.50 of its ink supported against original JPG and unmatched source ink remains residual. This is not a manufacturing specification or proof of complete semantic fidelity.

Paired development: same original stock test suite, *now development only*, 14 known targets in three rooms. First retrieval pass 0/14 and 0 false positives, all unresolved. Source variant pass leave-one-source-file-out, no same-file prototypes. Five predeclared gates:

| Min source support | Min precision | Min F1 | Min class margin | TP | FP | FN |
|---:|---:|---:|---:|---:|---:|---:|
| .80 | .75 | .82 | .07 | 8 | 13 | 6 |
| .85 | .80 | .85 | .08 | 8 | 5 | 6 |
| .90 | .85 | .89 | .09 | 8 | 3 | 6 |
| .94 | .90 | .94 | .10 | 7 | 1 | 7 |
| .75 | .72 | .78 | .05 | 11 | 25 | 3 |

No gate gave a clean development result. The lowest-false gate (.94/.90/.94/.10) was locked **before any holdout source processing**. Genuine new holdout from separate public source drawing family `assets/arq-room-cad/v1/ref-bath-*` with LINE/ARC geometry distinct from `ambientes` polyline source templates. All eight manually annotated geometry fingerprints are absent from prototype bank. A shower head/drain alone without a measured enclosing box is not labelled as a shower target. No holdout was used to adjust thresholds or prototype eligibility.

| New independent source | Targets | Correct class | Wrong class | Missed | Correct orientation |
|---|---:|---:|---:|---:|---:|
| ref-bath-toilette-150x120 | 2 | 0 | 0 | 2 | 0 |
| ref-bath-linear-220x140 | 2 | 1 | 0 | 1 | 0 (basin 180° wrong) |
| ref-bath-tub-shower-260x250 | 4 | 1 | 0 | 3 | 1 |
| Total | 8 | 2 | 0 | 6 | 1 |

**Class recall 25%, full class+orientation success 12.5%**. Neither WC nor bidet recognized on new source family; cannot pass an autonomous architecture gate. Two lavabo proposals have IoU .647 and .706, centre errors 5.17 cm and 1.03 cm, original-raster support of inserted catalogue ink .906 and .830; one has incorrect faucet-side orientation. They are NOT APPROVED and must not be inserted automatically in product. One development false-positive basin remained too. These results improve recognition compared with exact-original retrieval on development but fail robust semantic recognition. The actual native DK block outputs (2 INSERT in two files) survived Blackline DWG WASM R2000 AC1015 → DXF with original LINE/ARC/CIRCLE/LWPOLYLINE geometry, metres, layers, position, rotation, x/y scale, exploded bounds exactly preserved, zero audit errors/fixes. This proves the *compiler* preserves its proposals, not that the semantic decisions are correct. Third empty stock file excluded from successful native insert count.

Reproduce second pass without altering first:

```
python semantic_variant_pilot.py --repo /path/to/repository --out results-variant
node catalog_roundtrip.mjs /path/to/repository results-variant
python validate_variant_roundtrip.py --repo /path/to/repository --out results-variant
```

Stop this template family here: additional threshold tuning against holdout would invalidate test independence. The next method should detect semantic fixture instances on labelled distinct source families (with tank/faucet/rear orientation supervision), not reintroduce legacy Calco; leave uncertain geometry/objects as residual, never invent fixtures based on room name. Use independently held-out families and source contrast before enabling any user-facing automation.
