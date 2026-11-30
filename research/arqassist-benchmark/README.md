# ArqAssist architecture benchmark V1

Run from the repository root:

```sh
node research/arqassist-benchmark/run.cjs > arqassist-results.json
```

Baseline: 00f31904375f348b330be924452e8b271202a04d (after PR #344). The 82 creation challenges span 13 families; six additional controls check rejection of malformed or currently unsupported requests. Some challenge prompts are intentionally overcrowded, so the capacity score is conservative and is not a measure of feasible-design recall. No refusal is counted as successful creation, even when appropriate.

## Frozen scoring

- Creation capacity /10: 25% output generation, 35% all specified program checks, 20% geometry, 20% complete success (generation, program, geometry, native schema and declared access where applicable). Each denominator is all 82 creation cases.
- Runtime robustness /10: 40% geometry, 30% native schema, 15% deterministic repeatability (all three conditional on generated plans), 15% rejection controls. This is not a source maintainability or software security rating.
- For each case retain actual requirements, checks, failure reasons and measured elapsed time; do not suppress refusals or tune the frozen suite. New capabilities should get separate development cases and a second, independently authored holdout.
- No claim of code compliance, real circulation clearance, full BIM or browser export verification. Unchecked architectural features receive no credit. Declared parking angle and restaurant seating metadata have limited verification. No PyTorch weight training performed.

## Baseline

82 challenges; 59 generated; 56 program-complete; 53 geometry passes; 50 fully passed; 6/6 control refusals. Creation 6.70/10, runtime robustness 9.59/10. See baseline.json for all individual records. The runtime score must always be reported with generation coverage (59/82).

Priority: L/T/U/H footprints and site constraints, native suite/cabin wall junctions, service spaces, multi-room public buildings, capacity limits and accessibility checks. Review oversized or infeasible programs separately before expanding coverage.

Do not automatically promote a new engine based on a score alone. Compare on the same suite, run full CAD regression and review drawings visually.
