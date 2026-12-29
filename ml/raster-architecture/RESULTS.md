# Research result — Raster door recognition and recursive Foreman
**2026-12-29 UTC. Research only; not a production detector.**

Actual stock repository JPGs paired with original metre DXF `PUERTAS` quarter
swing arcs and `MUROS` wall footprints. DXF registration controlled image scale;
we did not infer an unknown real-world dimension. Source geometry families and
exact wall fingerprints are grouped; one raster per geometry group. Previously
inspected families are training-only. The v2 holdout uses 12 geometry groups
absent from *every* v1 split. Selection threshold is chosen only on validation.
Neither evaluated holdout may be used as a fresh test in future experiments.
Exact fingerprints do not rule out all near-duplicate layouts.

## Actual CPU training

PyTorch 2.10.0+cpu, fixed seed 7324, 18 epochs. Candidate counts include possible
alternative hinges, not independent doors. V1 registered 82 training, 11
validation and 10 holdout geometries (12 excluded from 115 selected); v2
registered 82/11/12 (10 excluded). Exclusions are failed paired registration /
recognized wall IoU checks, never successes. V2 adds exact source wall scanline
bands at opposing jambs; no wall ink is created. Leaf/arc proposal evidence
thresholds and independent CAD support gate stay unchanged.

| Experiment / fixed split | True arcs | Convert baseline | Heuristic | Torch | Torch FP | Torch recall |
|---|---:|---:|---:|---:|---:|---:|
| v1 validation | 60 | 0 | 7 | 11 | 0 | 18.3% |
| v1 holdout | 64 | 0 | 7 | 9 | 0 | 14.1% |
| v2 same validation | 60 | 0 | 29 | 35 | 0 | 58.3% |
| v2 NEW holdout | 73 | 0 | 36 (+1 FP) | 41 | 0 | 56.2% |

V1 train 140 proposals (83 positive / 57 negative), validation cutoff .90.
V2 train 645 proposals (556 positive / 89 negative), validation cutoff .92.
The candidate recall ceiling was 9/64 on v1 holdout and 43/73 on v2 NEW
holdout; Torch retrieved 41 of those 43. V2 recognized arc hypotheses in
10/12 held-out drawings. This is arc center/radius/endpoints agreement, not
full leaf orientation or perfect wall opening recognition. Independent
source leaf support is tested separately. Precision 100% here (zero observed
false matches) is not a claim about arbitrary plans. The two holdouts have
different drawings; only the validation comparison uses the same set.

## CAD and source contrast

V1 compiled/re-read 20 candidate blocks across validation + holdout; v2 76.
Each candidate is an actual editable LINE+ARC in a separate door INSERT in
metres, with existing walls/windows/review geometry exactly unchanged.
Original review strokes/residual ink are preserved, so overlap can remain.
Actual local DXF→DWG→DXF worker passed both variants' examples:
T-1D-060b (1 door block), T-2D-062a (2 blocks), AC1015, matching door entity
geometry and counts/layers. These examples are validation, not new holdout
geometry validations. All drawings are explicitly research / NOT APPROVED.

**Strict independent source gate: 0/64 v1 and 0/73 v2 holdout new doors passed.**
A continuous exported arc often overdraws the faint/dashed stock source
symbol. A correct arc center/radius is insufficient to claim a source-backed
editable door. No detector, weights, residual removal, generic plant
certification, or automatic door creation is activated.

Future work: only observed source arc segments or genuinely supported
dash pattern/sector evidence, independent polar contrast, and measured real
leaf orientation. A source-DXF inspection of four v1 successful geometries
found an unambiguous LINE leaf for all 27 reference arcs. Establish a new
untouched geometry bank before measuring another model. Never lower the
existing strict gate to make the metric look better.

## Recursive Foreman / Capataz (separate research module)

The deterministic coordinator invokes wall, window, door and bathroom/kitchen
evidence specialists, with an independent reviewer and per-pass error journal.
Actual v1 stock artifact re-read/contrast on T-1D-060b (19 wall, 4 window,
1 door proposals) and T-2D-P-130a (48 wall, 6 window, 1 door proposals) ran two
passes each, marked partial door candidates REVIEW, and stopped when no
independent improvement remained. All geometry / observations / residual
counts 32,913 and 18,679 pixels preserved, no fixture invented. Twelve
contract tests passed, including independently source-bound fixture
reclassification and original-source bathroom fixture control. The existing
Mind model is text intent, and existing Foreman PyTorch model scores placement
of already recognized CAD furniture; neither is a raster detector.
See `COORDINATOR.md` in the separate Foreman research PR.

## Reproduce / evidence

- [Actual v1 and v2 CPU jobs, source contrast and DWG roundtrip](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/52418412804), artifacts [v1](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/52418412804/artifacts/18102860049), [v2](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/52418412804/artifacts/18101717531).
- [Actual stock Foreman journal](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/52418652973/artifacts/18101232100), [12 contract tests and source evidence workflow](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/52418652973).
- `python ml/raster-architecture/train_doors.py --out /tmp/raster-pilot-v1`
- `python ml/raster-architecture/train_doors_v2.py --out /tmp/raster-pilot-v2`
- See pinned CPU PyTorch / Pillow / NumPy / OpenCV in
  `.github/workflows/raster-architecture-research.yml`.
  CI uses ubuntu-24.04 for the actual supported local DWG browser worker.
  Weights are research artifacts, not site assets. Workflow runs on relevant
  research implementation changes or manual dispatch, not ordinary site PRs.

**Decision:** merge reproducible *research only* if authorized. Do not deploy
the learned detector; upstream arc recall improved substantially, but final
source-support gate did not.
