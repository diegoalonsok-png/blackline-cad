#!/usr/bin/env python3
"""Local, explicit COLMAP pipeline. No server or upload required.
Requires an installed COLMAP executable; dense reconstruction requires compatible CUDA.
"""
import argparse
import json
import shutil
import subprocess
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("images", type=Path, help="Directory of overlapping photographs")
    parser.add_argument("workspace", type=Path, help="New output directory")
    parser.add_argument("--colmap", default="colmap")
    parser.add_argument("--quality", choices=["low","medium","high"], default="medium")
    args = parser.parse_args()
    exe = shutil.which(args.colmap)
    if not exe:
        parser.error("COLMAP executable not found. Install COLMAP separately.")
    images = args.images.resolve()
    workspace = args.workspace.resolve()
    if not images.is_dir() or len([p for p in images.rglob("*") if p.is_file() and p.suffix.lower() in {".jpg",".jpeg",".png",".tif",".tiff"}]) < 2:
        parser.error("At least two overlapping images are required.")
    if workspace.exists() or workspace == images or images in workspace.parents:
        parser.error("Output must be a new directory outside the images directory.")
    workspace.mkdir(parents=True)
    command = [exe, "automatic_reconstructor", "--image_path", str(images), "--workspace_path", str(workspace), "--quality", args.quality]
    report = {"engine":"COLMAP","quality":args.quality,"status":"running","metric_scale_confirmed":False}
    try:
        with (workspace/"colmap.log").open("w", encoding="utf-8") as log:
            result = subprocess.run(command, stdout=log, stderr=subprocess.STDOUT, check=False)
        artifacts = [str(p.relative_to(workspace)) for p in workspace.rglob("*") if p.is_file() and p.name in {"fused.ply","meshed-poisson.ply","meshed-delaunay.ply","points3D.bin","points3D.txt"}]
        report.update(returncode=result.returncode,artifacts=artifacts,status="completed" if result.returncode == 0 and any(p.endswith("fused.ply") for p in artifacts) else "failed_or_incomplete")
    except Exception as exc:
        report.update(status="failed",error=str(exc))
    finally:
        (workspace/"reality-report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(report,indent=2))
    return 0 if report["status"] == "completed" else 1

if __name__ == "__main__":
    raise SystemExit(main())
