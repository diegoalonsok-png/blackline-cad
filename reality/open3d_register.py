#!/usr/bin/env python3
"""Local Open3D registration and optional Poisson mesh; explicit user parameters."""
import argparse
import json
import math
from pathlib import Path

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path)
    p.add_argument("target",type=Path)
    p.add_argument("output",type=Path,help="New directory for registered cloud, mesh and report")
    p.add_argument("--voxel",type=float,required=True)
    p.add_argument("--max-distance",type=float,required=True)
    p.add_argument("--min-fitness",type=float,default=0.6)
    p.add_argument("--initial-transform",type=Path,help="JSON 4x4 source-to-target rigid transform; default identity")
    p.add_argument("--mesh-depth",type=int,choices=range(6,11),default=None)
    a=p.parse_args()
    if not all(math.isfinite(v) and v>0 for v in (a.voxel,a.max_distance,a.min_fitness)) or a.min_fitness>1:
        p.error("Invalid registration parameters")
    if a.output.exists() or not a.source.is_file() or not a.target.is_file():
        p.error("Input files must exist; output directory must be new")
    import numpy as np
    import open3d as o3d
    def read(path):
        cloud=o3d.io.read_point_cloud(str(path),remove_nan_points=True,remove_infinite_points=True)
        cloud=cloud.voxel_down_sample(a.voxel)
        if len(cloud.points)<30:
            p.error("Insufficient points after voxel reduction")
        cloud.estimate_normals(o3d.geometry.KDTreeSearchParamHybrid(radius=a.voxel*3,max_nn=30))
        return cloud
    src,tgt=read(a.source),read(a.target)
    init=np.eye(4) if a.initial_transform is None else np.asarray(json.loads(a.initial_transform.read_text()),dtype=float)
    if init.shape!=(4,4) or not np.isfinite(init).all() or not np.allclose(init[3],[0,0,0,1]) or not np.allclose(init[:3,:3].T@init[:3,:3],np.eye(3),atol=1e-5) or not np.isclose(np.linalg.det(init[:3,:3]),1):
        p.error("Initial transform must be rigid and proper")
    r=o3d.pipelines.registration.registration_icp(src,tgt,a.max_distance,init,o3d.pipelines.registration.TransformationEstimationPointToPlane(),o3d.pipelines.registration.ICPConvergenceCriteria(max_iteration=100))
    report={"fitness":float(r.fitness),"inlier_rmse":float(r.inlier_rmse),"transformation":r.transformation.tolist(),"min_fitness":a.min_fitness,"max_distance":a.max_distance,"voxel":a.voxel,"metric_accuracy_verified":False,"method":"local point-to-plane ICP; requires initial overlap","status":"rejected"}
    a.output.mkdir(parents=True)
    report_path=a.output/"registration.json"
    report_path.write_text(json.dumps(report,indent=2))
    if not math.isfinite(r.inlier_rmse) or r.fitness<a.min_fitness:
        print(json.dumps(report,indent=2))
        return 1
    src.transform(r.transformation)
    merged=(src+tgt).voxel_down_sample(a.voxel)
    if not o3d.io.write_point_cloud(str(a.output/"registered.ply"),merged,write_ascii=True):
        raise RuntimeError("Cloud export failed")
    report.update(status="accepted_by_overlap_threshold",points=len(merged.points),viewer_cap_exceeded=len(merged.points)>200000)
    report_path.write_text(json.dumps(report,indent=2))
    if a.mesh_depth is not None:
        merged.estimate_normals(o3d.geometry.KDTreeSearchParamHybrid(radius=a.voxel*3,max_nn=30))
        merged.orient_normals_consistent_tangent_plane(20)
        mesh,density=o3d.geometry.TriangleMesh.create_from_point_cloud_poisson(merged,depth=a.mesh_depth)
        mesh.remove_vertices_by_mask(np.asarray(density)<np.quantile(density,0.02))
        if not len(mesh.triangles) or not o3d.io.write_triangle_mesh(str(a.output/"mesh.ply"),mesh):
            raise RuntimeError("Mesh export failed")
        report.update(mesh_triangles=len(mesh.triangles),mesh_method="Poisson, lowest 2% density trimmed",mesh_textured=False)
    report_path.write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
    return 0

if __name__=="__main__":
    raise SystemExit(main())
