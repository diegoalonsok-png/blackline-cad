"""Research-only calibrated swing door candidate ranking from real stock JPGs.

Run with CPU torch, opencv-python-headless, numpy, pillow:
  python ml/raster-architecture/train_doors.py --out /tmp/raster-pilot
No product model is written or published. Evaluation truth comes from same stock
DXF, used only to calibrate paired images and label/evaluate proposals.
"""
import argparse, collections, hashlib, json, math, os, random, subprocess, tempfile
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
import torch
from torch import nn

ROOT=Path(__file__).resolve().parents[2]
BRIDGE=Path(__file__).with_name("stock_bridge.cjs")
STOCK=ROOT/"assets/arq-tipologias/v1"
SEED=7324
# Previous five geometries have already been inspected in the window pilot.
# Do not use them or their siblings for new validation/holdout.
SEEN={"T-M-025","T-1D-042","T-2D-055","T-3D-100","T-2D-L-075"}
SIZES={"train":100,"validation":12,"holdout":12}
def digest(x):return hashlib.sha256(x.encode()).hexdigest()
def bridge(*args):
    return json.loads(subprocess.check_output(["node",str(BRIDGE),*map(str,args)],cwd=ROOT,timeout=90))
def split_rows(rows):
    # Union same named family and exact wall fingerprint across families.
    parent={r["family"]:r["family"] for r in rows}
    def find(x):
        while parent[x]!=x:
            parent[x]=parent[parent[x]];x=parent[x]
        return x
    def union(x,y):
        a,b=find(x),find(y)
        if a!=b:parent[max(a,b)]=min(a,b)
    by_fp={}
    for r in rows:
        if r["wallFingerprint"] in by_fp:union(r["family"],by_fp[r["wallFingerprint"]])
        else:by_fp[r["wallFingerprint"]]=r["family"]
    all_groups=collections.defaultdict(list)
    for r in rows:all_groups[find(r["family"])].append(r)
    available=collections.defaultdict(list)
    for g,items in all_groups.items():
        seen=any(r["family"] in SEEN for r in items)
        part="train" if seen else ("train","train","train","validation","holdout")[int(digest("split-v1:"+g),16)%5]
        # One raster per geometry group, fixed independent of metrics. Include
        # different graphical styles naturally, never variants as extra samples.
        q=min(items,key=lambda r:digest("variant-v1:"+r["id"]))
        available[part].append({**q,"group":g,"split":part})
    return [q for split in SIZES for q in sorted(available[split],key=lambda r:digest("order-v1:"+r["group"]))[:SIZES[split]]]
def mask_rects(walls,w,h,cal=None):
    a=np.zeros((h,w),np.uint8)
    for x0,y0,x1,y1 in walls:
        if cal:
            ox,oy,k,X,Y=cal
            x0,y0,x1,y1=ox+(x0-X)/k,oy+(Y-y1)/k,ox+(x1-X)/k,oy+(Y-y0)/k
        x0,y0,x1,y1=map(int,map(round,(x0,y0,x1,y1)))
        a[max(0,y0):min(h,y1),max(0,x0):min(w,x1)]=1
    return a
def register(rgb,item):
    # Registration is a paired-reference evaluation aid, not autonomous
    # measurement inference. Fit known DXF wall silhouette against dark ink.
    # It supplies only calibration scale to proposal code, not locations.
    h,w=rgb.shape[:2];X,Y0,X1,Y=item["bounds"];dx,dy=X1-X,Y-Y0
    grey=cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY)
    s=min(1.,600/w);ww,hh=round(w*s),round(h*s)
    gray=cv2.resize(grey,(ww,hh),interpolation=cv2.INTER_AREA)
    # Solid dark walls are more distinctive than annotations. Use continuous
    # darkness and a template representing only measured wall footprints.
    dark=np.clip((200-gray.astype(np.float32))/150,0,1)
    max_scale=min(ww/dx,hh/dy)
    def probe(sc):
        tw,th=round(dx*sc),round(dy*sc)
        if tw<40 or th<40 or tw>=ww or th>=hh:return None
        tm=mask_rects(item["walls"],tw,th,(0,0,1/sc,X,Y)).astype(np.float32)
        if tm.sum()<50:return None
        res=cv2.matchTemplate(dark,tm,cv2.TM_CCOEFF_NORMED)
        _,v,_,pos=cv2.minMaxLoc(res)
        return v,sc,pos,tw,th
    first=[p for p in (probe(max_scale*z) for z in np.linspace(.42,.93,40)) if p]
    if not first:raise ValueError("no registration")
    best=max(first)
    for sc in np.linspace(best[1]*.970,best[1]*1.030,37):
        p=probe(sc)
        if p and p[0]>best[0]:best=p
    v,scale,xy,tw,th=best
    return (xy[0]/s,xy[1]/s,s/scale,X,Y),float(v)
def pworld(point,cal):
    x,y=point;ox,oy,k,X,Y=cal
    return [X+(x-ox)*k,Y-(y-oy)*k]
def pdist(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
def qworld(q,cal):
    return {"center":pworld(q["center"],cal),"radius":q["radius"]*cal[2],"ends":[pworld(q["closed"],cal),pworld(q["open"],cal)]}
def cost(q,t):
    a=pdist(q["center"],t["center"]);b=abs(q["radius"]-t["radius"])
    e=q["ends"];f=t["ends"]
    d=min(max(pdist(e[0],f[0]),pdist(e[1],f[1])),max(pdist(e[0],f[1]),pdist(e[1],f[0])))
    return a+b+d if a<=.13 and b<=.15 and d<=.22 else None
def match(pred,truth,cal):
    # A single physical door can match only once; duplicates count as FP.
    edges=[]
    for i,q in enumerate(pred):
        for j,t in enumerate(truth):
            c=cost(qworld(q,cal),t)
            if c is not None:edges.append((c,i,j))
    p=set();t=set()
    for _,i,j in sorted(edges):
        if i not in p and j not in t:p.add(i);t.add(j)
    return {"tp":len(t),"fp":len(pred)-len(p),"fn":len(truth)-len(t)}
def scanline_bands(wall,k):
    """Recover opposing jamb intervals across wall-mask partition boundaries.
    Wall rectangles are an exact pixel union, but horizontal decomposition may
    fragment a physical face at a perpendicular partition. Only actual runs
    in the unchanged mask contribute. No new wall ink or geometric closing.
    """
    candidate=set()
    if not 0<k<=.02:return []
    for axis in (0,1):
        a=wall if axis==0 else wall.T
        active={}
        def finish(key,state):
            b,e=key;left,right,y0,y1=state
            if not .073<=(y1-y0)*k<=.425:return
            if min(b-left,right-e)*k<.075 or max(b-left,right-e)*k<.55:return
            for u,v in ((left,b),(e,right)):
                q=(u,y0,v,y1) if axis==0 else (y0,u,y1,v)
                x0,y0q,x1,y1q=q
                if x1>x0 and y1q>y0q and wall[y0q:y1q,x0:x1].all():candidate.add(q)
        for i,row in enumerate(a):
            edges=np.flatnonzero(np.diff(np.r_[0,row.astype(np.int8),0]))
            runs=list(zip(edges[::2],edges[1::2]));next0={}
            for (left,b),(e,right) in zip(runs,runs[1:]):
                if not .55<=(e-b)*k<=1.25 or e-b<28:continue
                if min(b-left,right-e)*k<.075 or max(b-left,right-e)*k<.55:continue
                key=(int(b),int(e));old=active.pop(key,None)
                next0[key]=(max(int(left),old[0]),min(int(right),old[1]),old[2],i+1) if old else (int(left),int(right),i,i+1)
            for key,state in active.items():finish(key,state)
            active=next0
        for key,state in active.items():finish(key,state)
    return [list(q) for q in sorted(candidate)]
def proposals(rects,wall,gray,k,enhanced=False):
    h,w=wall.shape;out=[];seen=set();wallF=wall.astype(np.float32);dark=((gray<205)&(wall==0)).astype(np.uint8)
    if k>.02:return out
    if enhanced:rects=rects+scanline_bands(wall,k)
    # Opposing raster wall bands, independent of truth. Require empty
    # opening and measured opposing faces, then enumerate possible hinges.
    for axis in (0,1):
        rr=[]
        for x0,y0,x1,y1 in rects:
            a,b,c,d=(x0,x1,y0,y1) if axis==0 else (y0,y1,x0,x1)
            if .073<=(d-c)*k<=.425 and (b-a)*k>=(.075 if enhanced else .18):rr.append((a,b,c,d))
        for a,b,c,d in rr:
            for e,f,g,i in rr:
                gap=e-b;t=min(d-c,i-g);overlap=min(d,i)-max(c,g)
                if not .55<=gap*k<=1.25 or gap<28 or overlap<t*.55 or abs((g+i-c-d)/2)*k>.085:continue
                if max(b-a,f-e)*k<.55:continue
                lo,hi=max(c,g),min(d,i);trim=max(1,round(.02/k))
                crop=wall[lo:hi,b+trim:e-trim] if axis==0 else wall[b+trim:e-trim,lo:hi]
                if not crop.size or crop.any():continue
                opening=(axis,round(b*k,2),round(e*k,2),round((lo+hi)/2*k,2))
                for end,di in ((b,1),(e,-1)):
                    faces=(c,d,(c+d)/2) if di==1 else (g,i,(g+i)/2)
                    for face in faces:
                        for sign in ((-1,) if face==faces[0] else (1,) if face==faces[1] else (-1,1)):
                            C=np.array([end,face] if axis==0 else [face,end],np.float32)
                            u=np.array([di,0] if axis==0 else [0,di],np.float32)
                            v=np.array([0,sign] if axis==0 else [sign,0],np.float32)
                            key=tuple(np.round(np.r_[C,u,v,gap],1))
                            if key in seen:continue
                            seen.add(key)
                            # Dense canonical image, normalized gray residual
                            # and the recognized wall mask as separate channels.
                            z=np.linspace(-.18,1.18,40,dtype=np.float32)
                            xx,yy=np.meshgrid(z,z)
                            X=C[0]+gap*(u[0]*xx+v[0]*yy);Y=C[1]+gap*(u[1]*xx+v[1]*yy)
                            ink=cv2.remap(gray,X,Y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=255)
                            wm=cv2.remap(wallF,X,Y,cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT)
                            # Evidence probes follow proposed arc and leaf,
                            # allowing actual dashed/anti-aliased source ink.
                            # No claim of connected or complete geometry.
                            # neighborhood 2 px, same approximate sampling tol as classic detector
                            def supports(points):
                                x=np.rint(points[:,0]).astype(int);y=np.rint(points[:,1]).astype(int)
                                ok=(x>=2)&(x<w-2)&(y>=2)&(y<h-2);hit=np.zeros(len(x),bool)
                                for dy in range(-2,3):
                                    for dx in range(-2,3):hit[ok]|=dark[y[ok]+dy,x[ok]+dx]>0
                                return hit
                            t0=np.linspace(.07,.93,36)
                            ang=t0*np.pi/2
                            arc=supports(C+gap*(np.cos(ang)[:,None]*u+np.sin(ang)[:,None]*v))
                            leaf=supports(C+gap*t0[:,None]*v)
                            # Fixed permissive evidence gate before learning.
                            # Arc must have evidence in all thirds, leaf at
                            # least 35%; otherwise never invent a candidate.
                            arc3=[float(q.mean()) for q in np.array_split(arc,3)]
                            leaf3=[float(q.mean()) for q in np.array_split(leaf,3)]
                            if min(arc3)<.15 or arc.mean()<.30 or leaf.mean()<.35:continue
                            F=np.array(arc3+leaf3+[arc.mean(),leaf.mean(),(arc[1:]!=arc[:-1]).mean(),(leaf[1:]!=leaf[:-1]).mean(),gap*k,max(d-c,i-g)*k,overlap*k],np.float32)
                            p=np.stack([(255-ink)/255,wm]).astype(np.float32)
                            out.append({"center":C.tolist(),"radius":gap,"closed":(C+gap*u).tolist(),"open":(C+gap*v).tolist(),"gap":opening,"f":F,"patch":p,"heuristic":float(min(arc.mean(),leaf.mean()))})
                            if len(out)>=2500:raise ValueError("proposal budget")
    return out
def build(item,tmp):
    with Image.open(STOCK/(item["id"]+".jpg")) as im:rgb=np.array(im.convert("RGB"))
    h,w=rgb.shape[:2];cal,quality=register(rgb,item);ox,oy,k,X,Y=cal
    if quality<.45:raise ValueError(f"low registration correlation {quality:.3f}")
    raw=tmp/"raster.rgba";raw.write_bytes(np.dstack([rgb,np.full((h,w),255,np.uint8)]).tobytes())
    current=bridge("raster",raw,w,h,k)
    g=np.frombuffer(Path(str(raw)+".norm").read_bytes(),np.uint8).reshape(h,w,4)[:,:,0].copy()
    wall=mask_rects(current["walls"],w,h)
    truthmask=mask_rects(item["walls"],w,h,cal)
    iou=float(np.logical_and(wall,truthmask).sum()/max(1,np.logical_or(wall,truthmask).sum()))
    if iou<.65:raise ValueError(f"calibration/recognized wall IoU {iou:.3f}")
    c=proposals(current["walls"],wall,g,k)
    for q in c:q["target"]=float(any(cost(qworld(q,cal),t) is not None for t in item["doors"]))
    return {**item,"cal":cal,"registration":quality,"wallIoU":iou,"truthDoors":len(item["doors"]),"baseline":current["doors"],"windows":len(current["windows"]),"residualInk":current["audit"]["residualInkPixels"],"candidates":c}
class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv=nn.Sequential(nn.Conv2d(2,8,5,padding=2),nn.ReLU(),nn.MaxPool2d(2),nn.Conv2d(8,16,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.AdaptiveAvgPool2d((4,4)),nn.Flatten())
        self.head=nn.Sequential(nn.Linear(256+13,40),nn.ReLU(),nn.Dropout(.2),nn.Linear(40,1))
    def forward(self,p,f):return self.head(torch.cat([self.conv(p),f],dim=1)).squeeze(1)
def pack(rows):
    c=[q for r in rows for q in r["candidates"]]
    if not c:return None
    return torch.from_numpy(np.stack([q["patch"] for q in c])),torch.from_numpy(np.stack([q["f"] for q in c])),torch.tensor([q["target"] for q in c])
def train(rows):
    p,f,y=pack(rows)
    if int(y.sum())<15 or int((1-y).sum())<30:raise ValueError("insufficient independent candidate training labels")
    print("TRAIN LABELS",len(y),int(y.sum()),int((1-y).sum()),flush=True)
    m=Net();opt=torch.optim.AdamW(m.parameters(),lr=.002,weight_decay=.01)
    pos=((1-y).sum()/y.sum()).clamp(1,12)
    for epoch in range(18):
        m.train();losses=[]
        for b in torch.randperm(len(y)).split(64):
            pp=p[b].clone()
            # Mild contrast noise, no spatial transformation of the
            # calibrated candidate geometry. Training only.
            pp[:,0]=(pp[:,0]*(.85+.3*torch.rand(len(b),1,1))+torch.randn_like(pp[:,0])*.018).clamp(0,1)
            opt.zero_grad();loss=nn.functional.binary_cross_entropy_with_logits(m(pp,f[b]),y[b],pos_weight=pos);loss.backward();opt.step();losses.append(float(loss))
        if epoch in (0,5,11,17):print("TRAIN",epoch+1,round(float(np.mean(losses)),6),flush=True)
    return m.eval()
def infer(model,rows):
    with torch.no_grad():
        for r in rows:
            x=pack([r])
            if x:
                p,f,_=x;sc=model(p,f).sigmoid().tolist()
                for q,v in zip(r["candidates"],sc):q["score"]=v
def select(r,key,cut):
    # Keep classic accepted doors unchanged. Suppress mutually exclusive
    # hinges for a physical gap and near-duplicate physical candidates.
    out=list(r["baseline"]);used=set()
    for q in sorted(r["candidates"],key=lambda q:-q[key]):
        if q[key]<cut or q["gap"] in used:continue
        if any(pdist(q["center"],d["center"])*r["cal"][2]<.16 and abs(q["radius"]-d["radius"])*r["cal"][2]<.16 for d in out):continue
        used.add(q["gap"]);out.append(q)
    return out
def totals(rows,key=None,cut=0):
    out={"plans":len(rows),"tp":0,"fp":0,"fn":0}
    for r in rows:
        m=match(r["baseline"] if key is None else select(r,key,cut),r["doors"],r["cal"])
        for k,v in m.items():out[k]+=v
    out["precision"]=out["tp"]/(out["tp"]+out["fp"]) if out["tp"]+out["fp"] else None
    out["recall"]=out["tp"]/(out["tp"]+out["fn"]) if out["tp"]+out["fn"] else None
    return out
def threshold(rows,key):
    # Only validation selects cut. Zero incremental FP, preserve baseline.
    base=totals(rows);choices=[]
    for c in [x/100 for x in range(30,101,2)]+[1.01]:
        q=totals(rows,key,c)
        if q["fp"]<=base["fp"]:choices.append((q["tp"],c))
    return max(choices)[1] if choices else 1.01
def compile_eval(r,cut,out,diagnostic=False):
    chosen=select(r,"score",cut)[len(r["baseline"]):]
    if not chosen and diagnostic and r["candidates"]:
        chosen=[max(r["candidates"],key=lambda q:q["score"])]
    if not chosen:return None
    with tempfile.TemporaryDirectory() as d:
        tmp=Path(d);raw=tmp/"raster.rgba";spec=tmp/"proposals.json"
        with Image.open(STOCK/(r["id"]+".jpg")) as im:rgb=np.array(im.convert("RGB"))
        h,w=rgb.shape[:2];raw.write_bytes(np.dstack([rgb,np.full((h,w),255,np.uint8)]).tobytes())
        specs=[{"door":{k:q[k] for k in ("center","radius","closed","open")}} for q in chosen]
        spec.write_text(json.dumps(specs))
        result=bridge("compile",raw,w,h,r["cal"][2],spec,out/(r["id"]+("-diagnostic" if diagnostic else "")))
    # Re-read actual individual DXF entities and convert their metre-space
    # positions back to paired truth coordinates, not inferred candidate labels.
    k=r["cal"][2]
    def pix(v):return [v[0]/k,h-v[1]/k]
    reRead=[];sourceGated=[]
    for q in result["individual"]:
        d={"center":pix(q["center"]),"radius":q["metres"]/k,"closed":pix(q["ends"][0]),"open":pix(q["ends"][1])}
        reRead.append(d)
        if q["sourceGate"]:sourceGated.append(d)
    result["id"]=r["id"];result["split"]=r["split"];result["diagnosticNotSelected"]=diagnostic
    result["compiledMatch"]=match(r["baseline"]+reRead,r["doors"],r["cal"])
    result["sourceGatedMatch"]=match(r["baseline"]+sourceGated,r["doors"],r["cal"])
    print("COMPILED SOURCE CONTRAST",json.dumps({"id":r["id"],"diagnostic":diagnostic,"compiled":result["compiledMatch"],"sourceGated":result["sourceGatedMatch"],"individual":result["individual"]}),flush=True)
    return result
def run(out):
    out.mkdir(parents=True,exist_ok=True);cv2.setNumThreads(1);torch.set_num_threads(2);torch.manual_seed(SEED);np.random.seed(SEED);random.seed(SEED)
    src=bridge("truth");manifest=split_rows(src["rows"])
    (out/"split-manifest.json").write_text(json.dumps([{k:r[k] for k in ("id","group","family","split","wallFingerprint","style")} for r in manifest],indent=2))
    # Build train and val first. Holdout geometry cannot influence model or
    # threshold; report only after frozen model/cut.
    groups={s:[] for s in SIZES};skipped=[]
    def gather(s):
        with tempfile.TemporaryDirectory() as d:
            for item in (q for q in manifest if q["split"]==s):
                try:
                    r=build(item,Path(d));groups[s].append(r)
                    print("DATA",s,r["id"],"truth",r["truthDoors"],"candidates",len(r["candidates"]),"positive",sum(q["target"] for q in r["candidates"]),"wallIoU",round(r["wallIoU"],3),flush=True)
                except (ValueError,subprocess.SubprocessError,FileNotFoundError) as e:
                    skipped.append({"id":item["id"],"split":s,"reason":str(e)});print("EXCLUDED",item["id"],str(e),flush=True)
    gather("train");gather("validation")
    if len(groups["train"])<10 or len(groups["validation"])<5:raise ValueError("insufficient registered independent geometries")
    model=train(groups["train"]);infer(model,groups["validation"])
    cut=threshold(groups["validation"],"score");heur=threshold(groups["validation"],"heuristic")
    torch.save(model.state_dict(),out/"research-only-weights.pt")
    frozen={"seed":SEED,"torch":torch.__version__,"modelSHA256":hashlib.sha256(b"".join(name.encode()+v.detach().cpu().numpy().tobytes() for name,v in sorted(model.state_dict().items()))).hexdigest(),"checkpointSHA256":hashlib.sha256((out/"research-only-weights.pt").read_bytes()).hexdigest(),"scoreCut":cut,"heuristicCut":heur}
    (out/"frozen-before-holdout.json").write_text(json.dumps(frozen,indent=2));print("FROZEN",json.dumps(frozen),flush=True)
    gather("holdout");infer(model,groups["holdout"])
    if len(groups["holdout"])<5:raise ValueError("insufficient registered holdout groups")
    records={}
    for name in ("validation","holdout"):
        rr=groups[name]
        records[name]={"baseline":totals(rr),"heuristic":totals(rr,"heuristic",heur),"torch":totals(rr,"score",cut),
                       "candidateCeiling":sum(sum(any(cost(qworld(p,r["cal"]),d) is not None for p in r["candidates"]) for d in r["doors"]) for r in rr)}
    perPlan=[]
    for r in groups["holdout"]+groups["validation"]:
        perPlan.append({"id":r["id"],"split":r["split"],"truth":r["truthDoors"],"base":match(r["baseline"],r["doors"],r["cal"]),"learned":match(select(r,"score",cut),r["doors"],r["cal"]),"heuristic":match(select(r,"heuristic",heur),r["doors"],r["cal"]),"wallIoU":r["wallIoU"],"windowsUnaffected":r["windows"],"baselineResidualInk":r["residualInk"],"candidates":len(r["candidates"])})
    # Compile frozen selected candidates and re-read real LINE/ARC/INSERT
    # entities, with separate original-raster support for each stroke. Preserve
    # all original review geometry and mark outputs research-only.
    compiled=[];drawings=out/"drawings";drawings.mkdir(exist_ok=True)
    for rr in (groups["validation"],groups["holdout"]):
        for r in rr:
            q=compile_eval(r,cut,drawings)
            if q:compiled.append(q)
    if not compiled:
        # Diagnostic artifact is NOT counted as selected or passed. It proves
        # CAD serialization of a candidate even if validation forces abstention.
        test=next((r for r in groups["validation"] if r["candidates"]),None)
        if test:compiled.append(compile_eval(test,cut,drawings,diagnostic=True))
    artifacts={q["id"]:q for q in compiled if not q["diagnosticNotSelected"]}
    gated={"tp":0,"fp":0,"fn":0}
    for r in groups["holdout"]:
        q=artifacts.get(r["id"])
        counts=q["sourceGatedMatch"] if q else match(r["baseline"],r["doors"],r["cal"])
        for k,v in counts.items():gated[k]+=v
    gated["precision"]=gated["tp"]/(gated["tp"]+gated["fp"]) if gated["tp"]+gated["fp"] else None
    gated["recall"]=gated["tp"]/(gated["tp"]+gated["fn"]) if gated["tp"]+gated["fn"] else None
    h=records["holdout"];eligible=(h["torch"]["tp"]>max(h["baseline"]["tp"],h["heuristic"]["tp"]) and h["torch"]["fp"]==h["baseline"]["fp"] and h["torch"]["fp"]==0 and gated["tp"]>h["baseline"]["tp"] and gated["fp"]==0)
    result={"status":"RESEARCH_ONLY_NO_PUBLICATION","frozen":frozen,"manifest":len(manifest),"registered":{s:len(v) for s,v in groups.items()},"trainingCandidates":sum(len(r["candidates"]) for r in groups["train"]),"trainingPositive":sum(int(q["target"]) for r in groups["train"] for q in r["candidates"]),"exclusions":skipped,"truthParseFailures":src["fail"],"metrics":records,"perPlan":perPlan,"promotionCandidate":eligible,"compiled":compiled,"sourceGatedHoldout":gated,"limitations":"Paired DXF wall registration supplies controlled scale; no autonomous scale claim. Holdout excludes inspected families. Exact wall fingerprint and named variants are grouped, near-duplicate layouts may remain. Candidate DXF compilation and re-read are research-only; original residual is retained and can overlap candidates. No residual deletion or automated approval. Weights artifact is never deployed. Known classic doors, windows, walls unaffected."}
    (out/"report.json").write_text(json.dumps(result,indent=2));print("PILOT RESULT",json.dumps(result),flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--out",type=Path,required=True);args=a.parse_args();run(args.out)
