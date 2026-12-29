# Foreman raster specialist protocol (research)

This is a deterministic orchestration and error ledger, not a trained visual
detector or a production endpoint. The source extractor supplies metre-scale
geometry, an immutable original evidence registry, observed source references,
candidate coordinates and independent contrast metrics. Every specialist sees
a copy and returns diagnostics / limited proposals. Existing Convert geometry
remains intact.

* Walls: observed wall geometry, thickness and source coverage.
* Windows: opposing jambs, supported parallel rails, independently re-read
  window precision.
* Doors: actual opposing jambs and leaf/arc coverage. A learned probability
  alone cannot certify a door, and dashed/partial marks remain review.
* Fixtures: integrated independent bathroom/kitchen specialist via the
  `audit_fixtures(plan)` contract; room context is a warning, not geometry.
* Independent reviewer: source reference and residual checks, specialist
  evidence requirements, contextual conflicts; model self-grades do not
  determine the pass score.
* Error journal: source hash, before/after independent issues, each expert's
  proposals, conflict/rejection decisions and candidate hash every pass.

Input `plan`: `source_id`, `unit:'m'`, `observations:[{id,source_id,
observed,kind,supported_kinds?,metrics?}]`, `rooms`, `candidates:[{id,kind,
geometry,bounds,room_id?,source_evidence:{observed,refs,confidence},status}]`,
optional source/residual ink counters. These are statements from an extractor,
not the raw image itself; the coordinator checks consistency, not authenticity.

A specialist returns `{expert,issues:[{code,candidate_id?,severity,detail}],
proposals:[{candidate_id,action:'review'|'reclassify'|'reject',kind?,reason,
evidence_refs}]}`. Reclassification must point to at least two existing independently registered source observations with distinct origins supporting the new class and stays a proposal. Review/reject never erases
source geometry. New/inconsistent references, new objects or unsupported
mutations are rejected. Conflicting classifications stay in review.

Only strictly improved independent scores are accepted, in a maximum six
passes. Stable/no-change, cycles or worse results stop with previous state.
Source hash and residual counters must remain identical across all passes.
Results are always review required, never an automatic release. Candidate
identity, geometry, evidence and original source are not edited. This
module does not make roundtrip, pixel-coverage or training claims; those
belong to the separately tested extractors and visual models.

Run `python -m unittest discover -s ml/raster-architecture -p test_coordinator.py -v`.

## Actual stock source audit

The prior actual CI read exact compiled, NOT APPROVED v1 research artifacts from Actions run 52417782133 and recovered the calibrated pixel grid only when every wall bound exactly reproduced. The durable replay stores only the two exact minimal door hypotheses and source hash, grid, baseline counts and residual from that evidence (run 52419004376), not complete drawings or model weights. Every future run regenerates the proposal DXF from the original repository JPG, verifies counts, re-reads each block, independently contrasts original raster stroke evidence, runs all four specialists and records every pass. Run `python ml/raster-architecture/stock_ledger.py --out /tmp/raster-stock-ledger` after installing Pillow; no expiring Actions artifact is required. Partial door symbols stay REVIEW. No fixtures/rooms are hallucinated in a raster with no verified fixture or room-label observation. Original geometry, source evidence and residual remain unchanged.
