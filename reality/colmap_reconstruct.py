#!/usr/bin/env python3
"""Local, explicit COLMAP pipeline. No server or upload required.
Requires an installed COLMAP executable; dense reconstruction requires compatible CUDA.
"""
import argparse
import json
import shutil
import re
import math
import time
import subprocess
from pathlib import Path

def alignment_report(exe, workspace, image_count):
    """Inspect disconnected sparse models independently."""
    models = []
    sparse = workspace / "sparse"
    if not sparse.is_dir():
        return models
    for model in sorted(sparse.iterdir()):
        if not model.is_dir() or not any((model / n).is_file() for n in ("points3D.bin", "points3D.txt")):
            continue
        result = subprocess.run([exe, "model_analyzer", "--path", str(model)],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                text=True, encoding="utf-8", errors="replace", check=False)
        record = {"model": model.name, "analyzer_returncode": result.returncode}
        (workspace / ("alignment-" + model.name + ".log")).write_text(result.stdout, encoding="utf-8")
        if result.returncode == 0:
            for key, pattern in {
                "registered_images": r"Registered images:\s*(\d+)",
                "points": r"Points:\s*(\d+)",
                "mean_reprojection_error_px": r"Mean reprojection error:\s*([0-9.eE+\-]+)"
            }.items():
                match = re.search(pattern, result.stdout)
                if match:
                    value = float(match.group(1)) if key.endswith("_px") else int(match.group(1))
                    if math.isfinite(value) and value >= 0:
                        record[key] = value
            if "registered_images" in record:
                record["registration_fraction"] = record["registered_images"] / image_count
            if record.get("points", 0) > 0 and record.get("registered_images", 0) >= 2:
                ply = workspace / ("alignment-" + model.name + ".ply")
                export = subprocess.run([exe, "model_converter", "--input_path", str(model),
                                         "--output_path", str(ply), "--output_type", "PLY"],
                                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=False)
                (workspace / ("export-" + model.name + ".log")).write_bytes(export.stdout)
                if export.returncode == 0 and ply.is_file() and ply.stat().st_size > 0:
                    record["preview"] = ply.name
        models.append(record)
    return models

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("images", type=Path, help="Directory of overlapping photographs")
    parser.add_argument("workspace", type=Path, help="New output directory")
    parser.add_argument("--colmap", default="colmap")
    parser.add_argument("--quality", choices=["low","medium","high"], default="medium")
    parser.add_argument("--sparse-only", action="store_true", help="Align photos without dense reconstruction")
    parser.add_argument("--cpu", action="store_true", help="CPU feature extraction/matching; requires --sparse-only")
    args = parser.parse_args()
    if args.cpu and not args.sparse_only:
        parser.error("--cpu requires --sparse-only; dense stereo may require CUDA.")
    exe = shutil.which(args.colmap)
    if not exe:
        parser.error("COLMAP executable not found. Install COLMAP separately.")
    images = args.images.resolve()
    workspace = args.workspace.resolve()
    image_count = sum(p.is_file() and p.suffix.lower() in {".jpg",".jpeg",".png",".tif",".tiff"} for p in images.rglob("*"))
    if not images.is_dir() or image_count < 2:
        parser.error("At least two overlapping images are required.")
    if workspace.exists() or workspace == images or images in workspace.parents:
        parser.error("Output must be a new directory outside the images directory.")
    workspace.mkdir(parents=True)
    command = [exe, "automatic_reconstructor", "--image_path", str(images), "--workspace_path", str(workspace), "--quality", args.quality]
    if args.sparse_only:
        command.extend(["--dense", "0"])
    if args.cpu:
        command.extend(["--use_gpu", "0"])
    report = {"engine":"COLMAP","quality":args.quality,"status":"running",
              "mode":"alignment" if args.sparse_only else "dense",
              "input_image_count":image_count,"metric_scale_confirmed":False,
              "metric_accuracy_verified":False,"crs":None}
    started = time.monotonic()
    (workspace/"reality-report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    try:
        with (workspace/"colmap.log").open("w", encoding="utf-8") as log:
            result = subprocess.run(command, stdout=log, stderr=subprocess.STDOUT, check=False)
        artifacts = [str(p.relative_to(workspace)) for p in workspace.rglob("*") if p.is_file() and p.name in {"fused.ply","meshed-poisson.ply","meshed-delaunay.ply","points3D.bin","points3D.txt"}]
        models = alignment_report(exe, workspace, image_count) if result.returncode == 0 else []
        report["alignment_models"] = models
        report["multiple_components"] = len(models) > 1
        artifacts.extend(m["preview"] for m in models if "preview" in m)
        aligned = any("preview" in m for m in models)
        dense = any(Path(p).name == "fused.ply" and (workspace / p).stat().st_size > 0 for p in artifacts)
        completed = result.returncode == 0 and (aligned if args.sparse_only else dense)
        report.update(returncode=result.returncode,artifacts=artifacts,status="completed" if completed else "failed_or_incomplete")
    except Exception as exc:
        report.update(status="failed",error=str(exc))
    finally:
        report["elapsed_seconds"] = round(time.monotonic() - started, 3)
        (workspace/"reality-report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(report,indent=2))
    return 0 if report["status"] == "completed" else 1

if __name__ == "__main__":
    raise SystemExit(main())
