# ArqAssist PyTorch: experimental typology and program learning

The original intent classifier (train_intents.py) and area pilot (train_catalogue_areas.py) remain unchanged. This extension learns **functional zone area fractions and relative centroids** conditioned on the requested program, footprint aspect ratio and an explicit typology: M (studio), A (strips), B (central corridor), L (L with courtyard), H (double wing).

## Reproduce

```sh
python ml/arqassist/extract_typology_samples.py --output /tmp/arqassist/typology_samples.txt
python ml/arqassist/train_typology_programs.py --samples /tmp/arqassist/typology_samples.txt --output /tmp/arqassist/report.json --checkpoint-dir /tmp/arqassist/checkpoints
```

Requires PyTorch CPU. The extractor reads the existing 46 selected CAD JSONs; it never rewrites a plan. It screens room rectangles and counts, not full furniture, openings, circulation or regulatory compliance. Grouped five-fold validation holds out all selected plans with the same gross area/bed/bath counts together, but related procedural template families still occur in different folds. No independent real-world benchmark yet.

## Actual local run 2026-12-04

PyTorch 2.10 CPU, 46 plans, 32 groups, five folds of 300 epochs. Area MAE 0.00925690 vs nearest same-scheme baseline 0.01030609 (10.18% relative improvement). Centroid MAE 0.02018628 vs 0.01980617 (1.92% worse). Zero nonzero allocations to excluded bedrooms/laundry/study. These are hard masks, not learned accuracy. Softmax includes unallocated gross area. The report records metrics by scheme.

**Do not promote the model**: small procedural corpus; network does not output walls or individual room locations; centroid performance does not beat baseline. Train on copies/derived descriptors from existing plans only, expand U/T/courtyard and other building programs after review, then evaluate with a genuinely independent corpus and feed suggestions to the existing solver and topology auditor. No duplicate renderer or CAD engine. The isolated CPU workflow runs on PR/manual request, saves model and optimizer state by fold as temporary artifacts, and has no deployment step. Do not use held-out fold examples in subsequent training of that fold; a new corpus/split requires a new benchmark and matching checkpoints. No recurring workflow added alongside the existing daily ArqAssist task.
