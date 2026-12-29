# Local VLM small-room diagnostic (draft only)

Historic CALCOPY already contains Qwen3-VL-2B-Instruct-ONNX via Transformers.js
WebGPU (`assets/cad-calcopy-semantic.mjs`, optional button, commit cd1585e9).
Its schema had object/room boxes and wall hints, not explicit openings, OCR
or paths. Previous CALCOPY 25/50 CI used geometric Python/OpenCV and synthetic
schema tests, not proven Qwen inference. There is no evidence of actual
Qwen inference success/failure cause in those records; WebGPU/model download
are prerequisites, fallback manual. A separate Qwen2.5 text worker is not vision.

This isolated experiment uses official native
[Qwen/Qwen3-VL-2B-Instruct](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct)
(Apache-2.0, 4.26 GB safetensors, native Transformers), BF16 CPU only,
no remote code, no API service, no input image upload. Runtime records exact
checkpoint revision and resource usage. Alternate official native HF format
[OpenGVLab/InternVL3_5-2B-HF](https://huggingface.co/OpenGVLab/InternVL3_5-2B-HF)
is supported by same runner only if native processor/model load succeeds
with `trust_remote_code=False`. No unverified custom-code execution.

Small cases are frozen oracle crops of actual stock JPGs of two distinct
dwellings: bathroom and bedroom in T-2D-055b, ensuite bath in T-3D-100a.
Coordinates come from original DXF room bounds and previously calibrated
image anchor, so this is not autonomous room detection or a fresh holdout.
The model process sees only the cropped images, neutral case IDs and generic
prompt, never source DXF/labels/calibration. Independent audit reads exact
stock DXF only after hypotheses are saved. Existing geometry-only Convert
baseline evaluated on same crops. Semantic matches use fixed coarse bbox
overlap, not exact CAD accuracy. No score claims generalization.

Protocol: one strict JSON object per line, with kind, source-normalized box,
self-reported confidence, evidence and explicitly observed polyline (optional).
Malformed/truncated records are reported; don't invent missing closing
records, polygons, room labels, or paths from boxes. Output path candidates
only when each segment's independent native raster support is >=.92;
re-read as actual DXF LWPOLYLINE and INSERT blocks, calibrated from paired
reference. No snapping, unsupported fill, cut wall openings, or deletion of
source residual. Result always REVIEW ONLY, no complete-room approval.

Run actual native Qwen CPU: `python ml/raster-architecture/vl_infer.py --out
/tmp/vlm-small-room --variant qwen`, then `python ml/raster-architecture/vl_audit.py
--out /tmp/vlm-small-room`. Pinned dependencies and optional manual InternVL
experiment in workflow. Research artifacts only, no site integration.

## Qwen actual result (not approved)

CPU run [52423478291](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/52423478291), [raw outputs, audit and candidate DXF artifact](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/52423478291/artifacts/18104063298). Official 89644892e4d85e24eaac8bacfd4f463576704203, 2,127,532,032 params BF16, 4 threads. Three true inferences, about 180s each. No case completed strict protocol. Two bathrooms emitted repeated invalid nested empty paths/closures, but visibly read literal areas; bedroom repeated the prompt wall example coordinates, 5 valid path records, 5 false wall matches, 0/5 source support. 0 supported polylines or objects/door/window approvals, 0 complete rooms. Existing Convert baseline wall box union IoU .910/.926/.768 on same crops. No detector publication.

Second explicitly authorized native InternVL HF comparison uses same crops and a simpler SEMANTIC FIRST protocol, no numeric/example coordinates, optional explicit path. Malformed path is recorded and rejected, but independently valid semantic fields may be counted separately; no path fabricated or promoted. Different model AND prompt, diagnostic not controlled architecture-only comparison. No Qwen rerun. Source support/DXF checks unchanged.
