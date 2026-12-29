"""One fixed native-resolution oracle audit of dashed swing-door symbols.

NOT a detector, not a model training run, no product integration. Candidate
locations and correct leaf from paired original DXF are provided to auditor;
perturbed and wrong-window controls test rejection. Fresh geometry groups have
not appeared in any v1/v2 split. No threshold tuning after split.
"""
import argparse,collections,copy,json,math,subprocess,tempfile
from pathlib import Path
import cv2,numpy as np
from PIL import Image
import train_doors as base
import train_doors_v2 as v2

ROOT=Path(__file__).resolve().parents[2]
CUT=.92
# Proposal pattern and support tests are different quantities. Every proposed
# emitted fragment and the observed leaf must pass independent .92 support.
PATTERN={"min_runs":3,"min_sectors":6,"sectors":8,"min_visible_angular_fraction":.30,"max_internal_gap_fraction":.30,"first_max":.18,"last_min":.82}
def split_new(rows):
    previous=base.split_rows(rows);second=v2.new_split(rows)
    used={q["group"] for q in previous+second}
    saved=base.SIZES
    try:
        base.SIZES={s:10000 for s in saved};all_groups=base.split_rows(rows)
    finally:base.SIZES=saved
    unused=[q for q in all_groups if q["group"] not in used]
    fresh=sorted(unused,key=lambda q:base.digest("native-dash-oracle-v3:"+q["group"]))[:8]
    dev=sorted([q for q in previous if q["split"]=="train"],key=lambda q:base.digest("native-dash-oracle-dev:"+q["group"]))[:8]
    manifest=[{**q,"split":"development"} for q in dev]+[{**q,"split":"fresh_holdout"} for q in fresh]
    assert not ({q["group"] for q in fresh}&used)
    assert not ({q["wallFingerprint"] for q in fresh}&{q["wallFingerprint"] for q in previous+second})
    return manifest,len(unused)
def native_masks(rgb,k,wall):
    # A: bounded local paper maximum; B: separately estimated 88th percentile
    # tiled paper, both at ORIGINAL raster resolution, no downsampling.
    gray=cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY).astype(np.float32)
    rad=max(4,min(24,round(.10/k)))
    A_bg=cv2.dilate(gray,np.ones((2*rad+1,2*rad+1),np.uint8))
    tile=max(16,min(128,round(.5/k)));h,w=gray.shape
    nx,ny=math.ceil(w/tile),math.ceil(h/tile);paper=np.zeros((ny,nx),np.float32)
    for j in range(ny):
        for i in range(nx):paper[j,i]=np.percentile(gray[j*tile:min(h,(j+1)*tile),i*tile:min(w,(i+1)*tile)],88)
    B_bg=cv2.resize(paper,(w,h),interpolation=cv2.INTER_LINEAR)
    def weak(bg):return ((gray<65)|(gray/np.maximum(65,bg)<.79)) & (wall==0)
    return weak(A_bg),weak(B_bg)
def pixels(points,cal):
    ox,oy,k,X,Y=cal
    return np.array([[ox+(x-X)/k,oy+(Y-y)/k] for x,y in points],np.float64)
def hit(mask,points,tolerance):
    h,w=mask.shape;x=np.rint(points[:,0]).astype(int);y=np.rint(points[:,1]).astype(int);ok=(x>=tolerance)&(x<w-tolerance)&(y>=tolerance)&(y<h-tolerance);out=np.zeros(len(x),bool)
    for dy in range(-tolerance,tolerance+1):
        for dx in range(-tolerance,tolerance+1):
            if dx*dx+dy*dy<=tolerance*tolerance:out[ok]|=mask[y[ok]+dy,x[ok]+dx]>0
    return out
def runs(mask):
    e=np.flatnonzero(np.diff(np.r_[0,mask.astype(np.int8),0]))
    return [(int(a),int(b)) for a,b in zip(e[::2],e[1::2])]
def wall_local(wall,p,rad):
    x,y=map(int,np.rint(p));h,w=wall.shape
    return bool(wall[max(0,y-rad):min(h,y+rad+1),max(0,x-rad):min(w,x+rad+1)].any())
def audit(q,cal,wall,A,B):
    k=cal[2];C,U,V=pixels([q["center"],q["closed"],q["open"]],cal);r=q["radius"]/k
    u=(U-C)/np.linalg.norm(U-C);v=(V-C)/np.linalg.norm(V-C)
    if abs(np.dot(u,v))>.04:return {"accepted":False,"reason":["nonorthogonal"],"segments":[]}
    n=max(36,min(300,math.ceil(r*math.pi/2)));z=np.linspace(.03,.97,n)
    a=C+r*(np.cos(z*np.pi/2)[:,None]*u+np.sin(z*np.pi/2)[:,None]*v)
    leaf=C+r*z[:,None]*v
    tol=max(1,min(2,round(.012/k)))
    arcA,arcB=hit(A,a,tol),hit(B,a,tol);leafA,leafB=hit(A,leaf,tol),hit(B,leaf,tol)
    # Retain only source-observed segments; test each on the separately
    # normalized original source. No CAD arc is fabricated over invisible gaps.
    retained=[];mask=np.zeros(n,bool);min_samples=max(2,round(.012/k))
    for i,j in runs(arcA):
        if j-i<min_samples:continue
        support=float(arcB[i:j].mean())
        if support<CUT:continue
        mask[i:j]=True
        retained.append({"angular_start_fraction":float(z[i]),"angular_end_fraction":float(z[j-1]),"samples":j-i,"independent_support":support})
    sectors=sum(bool(s.any()) for s in np.array_split(mask,PATTERN["sectors"]))
    ix=np.flatnonzero(mask);first=float(z[ix[0]]) if len(ix) else 1.;last=float(z[ix[-1]]) if len(ix) else 0.
    internal=runs(~mask[ix[0]:ix[-1]+1]) if len(ix) else []
    max_gap=max((b-a for a,b in internal),default=0)/n
    continuous=arcA.mean()>=CUT and arcB.mean()>=CUT
    dashed=(len(retained)>=PATTERN["min_runs"] and sectors>=PATTERN["min_sectors"] and mask.mean()>=PATTERN["min_visible_angular_fraction"] and max_gap<=PATTERN["max_internal_gap_fraction"] and first<=PATTERN["first_max"] and last>=PATTERN["last_min"])
    # Real opposing jambs on source-supported wall mask; not assumed from
    # the paired DXF truth. Gap core cannot contain a recognized wall.
    jamb_rad=max(2,round(.075/k));jambs=wall_local(wall,C,jamb_rad) and wall_local(wall,U,jamb_rad)
    opening=C+(U-C)*np.linspace(.18,.82,25)[:,None];blocked=float(hit(wall,opening,1).mean())
    reason=[]
    if not jambs or blocked>.08:reason.append("jamb_or_clear_gap_unverified")
    if min(leafA.mean(),leafB.mean())<CUT:reason.append("leaf_not_independently_supported")
    if not (continuous or dashed):reason.append("angular_pattern_unverified")
    if not retained:reason.append("no_emittable_supported_fragment")
    return {"accepted":not reason,"reason":reason,"continuous":bool(continuous),"dashed":bool(dashed),"arcVisibleFraction":float(mask.mean()),"arcProposalSupport":float(arcA.mean()),"arcIndependentWholeSupport":float(arcB.mean()),"leafProposalSupport":float(leafA.mean()),"leafIndependentSupport":float(leafB.mean()),"nativeTolerancePx":tol,"sectorCount":sectors,"maxGapFraction":max_gap,"opposingJambs":bool(jambs),"blockedGapFraction":blocked,"segments":retained}
def transformed(q,center=None,open=None,closed=None,radius=None):
    return {"center":list(center if center is not None else q["center"]),"radius":float(radius if radius is not None else q["radius"]),"open":list(open if open is not None else q["open"]),"closed":list(closed if closed is not None else q["closed"])}
def decoys(q):
    c=np.array(q["center"]);o=np.array(q["open"]);u=np.array(q["closed"]);shift=(o-c)/q["radius"]*.13
    yield "swapped_leaf",transformed(q,open=u,closed=o)
    yield "translated_hinge",transformed(q,center=c+shift,open=o+shift,closed=u+shift)
    rr=.8
    yield "wrong_radius",transformed(q,open=c+(o-c)*rr,closed=c+(u-c)*rr,radius=q["radius"]*rr)
    yield "reflected_quadrant",transformed(q,open=c-(o-c))
def equivalent(q,truth):
    # Do not score a perturbed control as false if it corresponds to another
    # actual source door (or essentially the same leaf/arc).
    return any(base.pdist(q["center"],t["center"])<.06 and abs(q["radius"]-t["radius"])<.055 and base.pdist(q["open"],t["open"])<.10 and base.pdist(q["closed"],t["closed"])<.10 for t in truth)
def truth(item):
    return json.loads(subprocess.check_output(["node",str(Path(__file__).with_name("native_dash_truth.cjs")),item["id"]],cwd=ROOT,timeout=90))
def work(item,tmp):
    with Image.open(base.STOCK/(item["id"]+".jpg")) as im:rgb=np.array(im.convert("RGB"))
    h,w=rgb.shape[:2];cal,reg=base.register(rgb,item)
    if reg<.45:raise ValueError("low paired wall registration")
    raw=tmp/"source.rgba";raw.write_bytes(np.dstack([rgb,np.full((h,w),255,np.uint8)]).tobytes())
    current=base.bridge("raster",raw,w,h,cal[2]);wall=base.mask_rects(current["walls"],w,h);tm=base.mask_rects(item["walls"],w,h,cal)
    iou=float(np.logical_and(wall,tm).sum()/max(1,np.logical_or(wall,tm).sum()))
    if iou<.65:raise ValueError(f"paired wall IoU {iou:.3f}")
    tr=truth(item);A,B=native_masks(rgb,cal[2],wall)
    positives=[];controls=[]
    for q in tr["doors"]:
        z=audit(q,cal,wall,A,B);positives.append({"candidate":q,"audit":z})
        for kind,d in decoys(q):
            if equivalent(d,tr["doors"]):continue
            z=audit(d,cal,wall,A,B);controls.append({"control":kind,"candidate":d,"audit":z})
    for q in tr["windows"]:
        if equivalent(q,tr["doors"]):continue
        z=audit(q,cal,wall,A,B);controls.append({"control":"window_opening","candidate":q,"audit":z})
    accepted=sum(z["audit"]["accepted"] for z in positives);false=sum(z["audit"]["accepted"] for z in controls)
    # Full plan gate requires all verifiable elements in all classes, not
    # just no false positives among a selected subset of door candidates.
    categories={"doors":{"reference":len(tr["doors"])+len(tr["ambiguous"]),"verified":accepted,"missing":len(tr["doors"])+len(tr["ambiguous"])-accepted,"false_controls":false},
      "walls":{"reference":len(item["walls"]),"status":"not individually verified in this oracle audit","pairedIoU":iou},
      "windows":{"status":"not verified in this oracle audit"},"fixtures_furniture":{"status":"not verified; no invented objects"},
      "layers_blocks":{"status":"not compiled or independently verified in this experiment"},
      "dimensions":{"referenceEntities":tr["dimensionEntities"],"status":"not verified; paired reference calibration only"},
      "residual":{"sourceInk":current["audit"]["sourceInkPixels"],"unclaimedInk":current["audit"]["residualInkPixels"],"status":"preserved, not semantically resolved"}}
    return {"id":item["id"],"split":item["split"],"raster":[w,h],"calibrationMetresPerPixel":cal[2],"pairedWallIoU":iou,"positive":positives,"ambiguousTruth":tr["ambiguous"],"controls":controls,"categories":categories,"completePlanApproved":False}
def summary(rows):
    P=[q for r in rows for q in r["positive"]];N=[q for r in rows for q in r["controls"]]
    tp=sum(q["audit"]["accepted"] for q in P);fp=sum(q["audit"]["accepted"] for q in N)
    controls={}
    for k in sorted({q["control"] for q in N}):
        a=[q for q in N if q["control"]==k];controls[k]={"count":len(a),"falseAccepted":sum(q["audit"]["accepted"] for q in a)}
    return {"plans":len(rows),"oracleDoors":len(P),"ambiguousReferenceDoors":sum(len(r["ambiguousTruth"]) for r in rows),"acceptedOracle":tp,"abstainedOracle":len(P)-tp,"negativeControls":len(N),"falseAccepted":fp,"recallOnOracleCandidates":tp/len(P) if P else None,"continuousAccepted":sum(q["audit"]["accepted"] and q["audit"]["continuous"] for q in P),"dashedAccepted":sum(q["audit"]["accepted"] and not q["audit"]["continuous"] and q["audit"]["dashed"] for q in P),"controls":controls,"completePlansApproved":0}
def run(out):
    out.mkdir(parents=True,exist_ok=True);cv2.setNumThreads(1)
    rows=base.bridge("truth")["rows"];manifest,unused=split_new(rows)
    frozen={"strict_support":CUT,"pattern":PATTERN,"freshUnusedGroups":unused,"manifest":[{k:q[k] for k in ("id","group","split","wallFingerprint")} for q in manifest]}
    (out/"frozen.json").write_text(json.dumps(frozen,indent=2));print("NATIVE AUDIT FROZEN",json.dumps(frozen),flush=True)
    observed=[];excluded=[]
    with tempfile.TemporaryDirectory() as d:
        for item in manifest:
            try:
                r=work(item,Path(d));observed.append(r);p=summary([r])
                print("NATIVE AUDIT PLAN",json.dumps({"id":r["id"],"split":r["split"],**p}),flush=True)
            except (ValueError,subprocess.SubprocessError,FileNotFoundError) as e:
                excluded.append({"id":item["id"],"split":item["split"],"reason":str(e)});print("EXCLUDED",item["id"],str(e),flush=True)
    dev=[r for r in observed if r["split"]=="development"];fresh=[r for r in observed if r["split"]=="fresh_holdout"]
    result={"status":"RESEARCH_ONLY_ORACLE_AUDIT","frozen":frozen,"exclusions":excluded,"development":summary(dev),"freshHoldout":summary(fresh) if len(fresh)>=4 else None,"freshHoldoutInsufficient":len(fresh)<4,"promotion":False,"reason":"Oracle truth supplies door candidates; no detector, CAD block compilation, full source residual resolution or complete plan verification. Even apparent perfect subset performance cannot authorize release.","plans":observed}
    (out/"report.json").write_text(json.dumps(result,indent=2));print("NATIVE AUDIT RESULT",json.dumps({k:v for k,v in result.items() if k not in ("plans","frozen")}),flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--out",type=Path,required=True);run(a.parse_args().out)
