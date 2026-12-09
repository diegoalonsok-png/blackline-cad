"""Deterministic PyTorch artistic compositor for Blackline WebGL G-buffers.
No inference service or trained weights required; preserves captured silhouettes."""
import argparse
import base64
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image

MODES = ("white", "graphite", "watercolor", "materials")

def load_passes(path):
    doc = json.loads(Path(path).read_text(encoding="utf-8"))
    if doc.get("schema") != "blackline-gbuffer-v1":
        raise ValueError("Unsupported G-buffer schema")
    w, h = int(doc["width"]), int(doc["height"])
    if w < 1 or h < 1 or w*h > 4_000_000:
        raise ValueError("Invalid G-buffer dimensions")
    def arr(name, dtype, shape):
        raw = base64.b64decode(doc[name], validate=True)
        return np.frombuffer(raw, dtype=dtype).copy().reshape(shape)
    ids = arr("id", "<u2", (h,w)).astype(np.int64)
    depth = arr("depth", "<f4", (h,w))
    if not np.isfinite(depth).all():
        raise ValueError("Nonfinite depth")
    mats = doc["materials"]
    if not mats or ids.max() >= len(mats):
        raise ValueError("Invalid material index")
    palette = np.array([[255,255,255] if m is None else m["rgb"] for m in mats], dtype=np.float32)/255
    if palette.shape != (len(mats),3) or not np.isfinite(palette).all() or palette.min()<0 or palette.max()>1:
        raise ValueError("Invalid material colors")
    cutmask = np.array([bool(m and m.get("cutout")) for m in mats])[ids]
    cut = arr("cut","u1",(h,w,3)) if doc.get("cut") else None
    return dict(ids=ids, depth=depth, normal=arr("normal","i1",(h,w,3)).astype(np.float32)/127,
                light=arr("light","u1",(h,w)).astype(np.float32)/255,
                light_free=arr("lightFree","u1",(h,w)).astype(np.float32)/255 if doc.get("lightFree") else None,
                rgb=palette[ids], cutmask=cutmask, cut=cut)

def compose(passes, mode="white", edge=0.8, color=0.8, shadow=1.0, seed=23, device="cpu"):
    if mode not in MODES:
        raise ValueError("Unknown mode")
    if not all(0 <= x <= 1 for x in (edge,color,shadow)):
        raise ValueError("Controls must be 0..1")
    t = lambda key: torch.as_tensor(passes[key],device=device)
    ids, depth, normal, rgb = (t(k) for k in ("ids","depth","normal","rgb"))
    mask = ids != 0
    light = t("light").clamp(0,1)
    free = t("light_free").clamp(0,1) if passes.get("light_free") is not None else light
    # Captured shadow deficit, not guessed illumination or new ray tracing.
    lit = (free-shadow*(free-light).clamp_min(0)).clamp(0,1)
    tone = .35 + .65*lit
    h,w = ids.shape
    outlines = torch.zeros_like(depth)
    for dim in (0,1):
        a,b = (slice(None,-1),slice(1,None)) if dim==0 else (slice(None),slice(None))
        left = (a,slice(None)) if dim==0 else (slice(None),slice(None,-1))
        right = (b,slice(None)) if dim==0 else (slice(None),slice(1,None))
        z0,z1 = depth[left],depth[right]
        discontinuity = ((z0-z1).abs() / torch.minimum(z0.abs(),z1.abs()).clamp_min(.1) > .025)
        crease = (normal[left]-normal[right]).square().sum(-1) > .25
        boundary = ((ids[left]!=ids[right]) | discontinuity | crease) & (mask[left]|mask[right])
        outlines[left] = torch.maximum(outlines[left],boundary.float())
        outlines[right] = torch.maximum(outlines[right],boundary.float())
    paper = torch.tensor([.99,.98,.95] if mode in ("graphite","watercolor") else [1.,1.,1.],device=device)
    out = paper.expand(h,w,3).clone()
    base = torch.ones_like(rgb) if mode in ("white","graphite") else 1-color*(1-rgb)
    face = base*tone[...,None]
    if mode in ("graphite","watercolor"):
        gen = torch.Generator(device=device).manual_seed(seed)
        grain = torch.rand((h,w),generator=gen,device=device)-.5
        coarse = torch.rand((1,1,max(2,h//18),max(2,w//18)),generator=gen,device=device)
        wash = F.interpolate(coarse,size=(h,w),mode="bilinear",align_corners=False)[0,0]-.5
        if mode=="graphite":
            yy,xx=torch.meshgrid(torch.arange(h,device=device),torch.arange(w,device=device),indexing="ij")
            hatch=((xx+yy)%7==0).float()*(1-lit)*.18
            face=face*(1-hatch[...,None])+grain[...,None]*.045
        else:
            face=face*(1+.18*wash[...,None])+grain[...,None]*.035
    out[mask]=face[mask]
    if passes.get("cut") is not None:
        cm=t("cutmask").bool() & mask
        out[cm]=t("cut").float()[cm]/255*tone[cm,None]
    strength = edge*(.25 if mode=="materials" else .65)
    out = out*(1-strength*outlines[...,None])
    return (out.clamp(0,1)*255).round().to(torch.uint8).cpu().numpy()

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("input");ap.add_argument("output")
    ap.add_argument("--mode",choices=MODES,default="white")
    ap.add_argument("--edge",type=float,default=.8)
    ap.add_argument("--color",type=float,default=.8)
    ap.add_argument("--shadow",type=float,default=1.)
    ap.add_argument("--device",default="cpu")
    args=ap.parse_args()
    Image.fromarray(compose(load_passes(args.input),args.mode,args.edge,args.color,args.shadow,device=args.device)).save(args.output)

if __name__=="__main__":
    main()
