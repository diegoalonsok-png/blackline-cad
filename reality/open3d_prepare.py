#!/usr/bin/env python3
"""Optional local Open3D bridge: prepare COLMAP or scanner clouds for REALITY."""
import argparse
import json
from pathlib import Path

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    p.add_argument("output", type=Path, help="New ASCII PLY file")
    p.add_argument("--voxel", type=float, required=True, help="Grid step in source units")
    p.add_argument("--neighbors", type=int, default=20)
    p.add_argument("--sigma", type=float, default=2.0)
    a = p.parse_args()
    import math
    if not math.isfinite(a.voxel) or a.voxel <= 0 or a.neighbors < 2 or not math.isfinite(a.sigma) or a.sigma <= 0:
        p.error("Invalid filter parameters")
    if not a.source.is_file() or a.output.suffix.lower() != ".ply" or a.output.exists() or not a.output.parent.is_dir():
        p.error("Input must exist; output must be a new .ply in an existing directory")
    try:
        import open3d as o3d
    except ImportError:
        p.error("Install Open3D in a compatible Python environment separately")
    cloud = o3d.io.read_point_cloud(str(a.source), remove_nan_points=True, remove_infinite_points=True)
    before = len(cloud.points)
    if before == 0:
        p.error("Empty or unsupported input")
    cloud = cloud.voxel_down_sample(a.voxel)
    voxel_count = len(cloud.points)
    if voxel_count <= a.neighbors:
        p.error("Insufficient points for requested statistical filter")
    cloud, indices = cloud.remove_statistical_outlier(nb_neighbors=a.neighbors, std_ratio=a.sigma)
    after = len(cloud.points)
    if after == 0 or after > 200000:
        p.error("Filtered cloud empty or above viewer cap; change parameters")
    if not o3d.io.write_point_cloud(str(a.output), cloud, write_ascii=True):
        p.error("PLY write failed")
    print(json.dumps({"source_points":before,"voxel_points":voxel_count,"filtered_points":after,"voxel":a.voxel,"neighbors":a.neighbors,"sigma":a.sigma,"metric_accuracy_verified":False},indent=2))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
