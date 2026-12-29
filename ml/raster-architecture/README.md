# Raster architecture research (not a deployed model)

This isolated pilot trains a CPU PyTorch visual proposal ranker for swing doors
on actual Blackline stock JPG drawings and paired DXF geometry. It is separate
from CalcoNet/CalcoPy and does not modify Convert, Mind, ArqAssist or Capataz.

The existing Mind neural network classifies textual intent. The existing Foreman
network scores furniture placement from already recognized CAD geometry. Neither
can identify an arc or furniture in an image by itself. Their role in production
must stay semantic routing / downstream verification, not hallucination.

`stock_bridge.cjs` obtains wall and swing-arc truth from original CAD layers,
and independently invokes the current Convert architecture vectorizer on raw
raster pixels. The Python script first registers the paired DXF wall silhouette
to the image to obtain a controlled calibration; only scale is supplied to the
proposal routine. Registration locations are used solely for labels/evaluation.
This does not test autonomous scale inference. Untrustworthy registration is
reported as an exclusion, never as a successful plan.

Groups are fixed by source-family stem and exact normalized wall geometry
fingerprint, one drawing per group. Previously inspected stock families are
training-only. Validation selects the cutoff by maximum recall at no added false
positives; holdout is processed only after checkpoint and cutoff are frozen.
Report compares unchanged Convert, a nonlearned candidate evidence comparator,
and learned ranking, including counts, exclusion reasons and oracle proposal
ceiling. Candidate class is not architectural certification.

Run `python ml/raster-architecture/train_doors.py --out /tmp/raster-pilot`
after installing CPU torch and image dependencies (pinned in CI workflow).
Weights and report are downloadable as Actions artifacts, never loaded by site.
Candidate compilation re-reads actual editable LINE/ARC/INSERT geometry and independently checks source arc and leaf support at the existing strict 92% rule. The browser workflow tests the actual DXF→DWG→DXF worker on up to two research proposal drawings. All original review geometry/residual is retained (can overlap proposal strokes), so these artifacts are NOT APPROVED, not deployable/automatic semantic replacements. Before any product integration, validate safe residual separation and furniture false positives. A
negative/no-improvement result is valid research evidence.

## Second, pre-declared experiment

`train_doors_v2.py` preserves v1 train and validation groups, permanently excludes v1 holdout, and chooses a new holdout only from previously unused geometry groups. It adds exact scanline-supported wall bands at opposing jambs, including short wall ends, to overcome decomposition fragmentation. The same arc/leaf source gate, candidate ranking and independent CAD stroke gate apply. Any improved proposal recall and false positives are reported separately from independent CAD source support; no publication if the latter fails.
