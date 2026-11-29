# ArqAssist — Academic evaluation protocol

## Status and evidence
Independent internal evaluation, not endorsed by or affiliated with Yale, Cambridge or Stanford.
Baseline: PR #311, head aa6871910515b16ba1ad4c54890186bfc1986a8f, GitHub Actions run 46212631888: 718 tests passed, 0 failed, 0 skipped. This is a repository-wide integration suite, not a representative architectural benchmark or proof of production deployment.

## Weighted assessment (0–10)
- Brief fidelity and language understanding: 20%.
- Geometric validity, units, walls and hosted openings: 20%.
- Architectural functionality, circulation and fixture clearance: 20%.
- Native editable CAD/BIM and interoperability: 15%.
- Robustness, speed and memory: 10%.
- Learning, independent holdout and reproducibility: 10%.
- Privacy, usability and transparent limitations: 5%.

Report empirical scores only from recorded evidence; missing measurements are NA, not zero or a guessed rating. Publish coverage and uncertainty separately. A pass on a refusal test must not count as successful design generation. A 9.85/10 goal is aspirational, not certification.

## Daily exercise protocol
Target 3500 cases/day subject to available execution resources. Record actual unique cases, seeds, version, elapsed time, failures and exclusions. Split by program families, not merely paraphrases; freeze independent holdout before tuning. Include multilingual prompts, typos, mixed room counts, explicit dimensions, negations, suites, garages, vertical circulation, irregular plans and contradictory briefs.
For every case record expected requirements, actual rooms, requested vs delivered dimensions, omitted requirements, geometry validation, connection graph and editable entity status. Report exact requirement recall, complete-program success, geometric validity, functional review, safe refusal and latency separately.
No self-training on unverified outputs. PyTorch/ONNX changes need frozen holdout improvement and reproducible artifact checks. No paid compute without authorization.

## Acceptance gates
No silent requirement omissions; no duplicate walls or invalid hosted openings; no loss of original drawings on failure. Review independent architectural samples with dimension and circulation checks. No assertion of building-code compliance without jurisdiction-specific validation.
Compare pre/post revisions using the same fixed benchmark; retain failures. No automatic production promotion solely on this rubric. Verify Pages and optional Workers independently.
