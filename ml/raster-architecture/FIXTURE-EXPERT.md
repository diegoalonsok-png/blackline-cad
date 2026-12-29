# Fixture evidence specialist (bathrooms / kitchens)

`fixture_expert.audit_fixtures(plan)` is a deterministic, local Python audit for
the raster architecture coordinator. It does **not** classify image pixels,
train weights, infer invisible objects, alter a DXF or certify a plan. It
consumes source observations supplied by the upstream extraction/inspection
step, and returns issues plus reversible semantic proposals. Reclassification
is not permission to promote a result; the coordinator still compares and
audits the original geometry. No network dependencies.

## Where existing training fits

- `ml/calco/entrenar.py` is CalcoNet, a 6-class U-Net whose fixture class is
  generic furniture/artefact. Its masks do not identify WC vs bidet vs sink.
- `ml/foreman/train.py` ranks placement plausibility using features derived
  from AXO/CAD plans; the checked-in report has 341 plans and group-based
  holdout. It is not a visual fixture recognition model.
- `ml/calco/plantas_motor.jsonl` includes source-labelled CAD block roles and
  metric envelopes. The test reads one actual generated CAD plan
  (`p000003`, five sanitary/kitchen blocks) as a control. Its labels describe
  the original CAD generator; they are not an independent raster prediction,
  dataset split or proof of accuracy on photographs. Do not reuse generator
  role and block name as separate visual evidence.

A future Torch specialist needs independently annotated raster crops and
geometry/room groups held out across variants, not artificial confidence
claims. This module can audit those classified candidates without a learned
model claiming that fixtures absent in the image are present.

## Input contract

```json
{
  "source_id": "review-plan-01",
  "unit": "m",
  "rooms": [
    {"id": "bath", "kind": "bathroom", "bounds": [0, 0, 3, 3],
     "source_evidence": {"observed": true, "refs": ["room-label"], "confidence": 0.98}}
  ],
  "candidates": [
    {"id": "fixture-1", "kind": "sofa", "geometry": {"type": "rect"},
     "bounds": [0.2, 0.2, 1.9, 0.95], "room_id": "bath", "status": "observed",
     "source_evidence": {"observed": true, "refs": ["literal-name", "visual-shape"], "confidence": 0.91}}
  ],
  "observations": [
    {"id": "room-label", "source_id": "review-plan-01", "observed": true,
     "type": "source_room_label", "kind": "bathroom", "room_id": "bath"},
    {"id": "literal-name", "source_id": "review-plan-01", "observed": true,
     "type": "source_label", "kind": "tub", "candidate_id": "fixture-1",
     "origin": "literal-source-text"},
    {"id": "visual-shape", "source_id": "review-plan-01", "observed": true,
     "type": "source_symbol", "kind": "tub", "candidate_id": "fixture-1",
     "origin": "independent-symbol-inspection"}
  ]
}
```

All bounds are metric `[xmin,ymin,xmax,ymax]` (not width/height). Each observation
must be registered, observed, have the same source_id, and be bound to the
candidate/room or supported by its overlapping source footprint. A matching
room label or explicitly registered source room type plus exclusive containment
is required; guessed room types, mixed/overlapping zones, absent room labels
and contradictory observations cannot authorize reclassification. Evidence
confidence is not a probability calibration, merely an input-quality gate
(minimum 0.75). A reference ID without an observation is only provenance.

Two independent evidence channels are mandatory for reclassification: one
literal source label/layer/block name and one source visual symbol observation,
with explicit distinct origin identifiers. The upstream author is responsible
for registering **actual** observations; a generative model's repeated claim
is not independent evidence. Conflicting observations veto the change. Metric
bounds must be plausible (broad envelope, not exact furniture standard) and
source geometry is preserved. The output can propose `review`, `reclassify`,
or `reject` (reject an unsupported proposed semantic label, never delete ink).
No proposal inserts or moves fixtures.

Bathroom rule: a toilet-only toilette is valid. Bidet without an independently
observed WC in the same detected bathroom: warning to inspect the original or
adjoining compartment, never invent a WC. Cooking appliances, fridge, sofa,
dining table in a verified bathroom, or WC/bidet/shower/tub in a verified
kitchen: context mismatch. Preserve legitimate ledges, washing machines,
laundry sinks and dining in kitchens; a kitchen counter falsely read as a
WC becomes a sink only when independent source evidence supports that exact
kind. Generic sinks/fixtures stay review.

## Test

```sh
python -B -m unittest discover -s ml/raster-architecture -p test_fixture_expert.py
```

Tests cover a labelled repository CAD plan, synthetic deliberately mislabeled
objects, source binding, two-source evidence, mixed rooms, unsupported objects,
and local WC/bidet inventory. No ML accuracy is asserted by these tests.
