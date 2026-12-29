"""Independent evaluation on frozen small stock JPG crops, AFTER inference."""
import argparse,collections,json,math,re,subprocess,tempfile,unicodedata
from pathlib import Path
import numpy as np
from PIL import Image
import ezdxf
from native_dash_audit import native_masks,hit
import train_doors as base
from vl_schema import ROOM,OBJECT
ROOT=Path(__file__).resolve().parents[2]
def group(k):
    if k in ROOM:return "rooms"
    if k in OBJECT:return "objects"
    return {"wall":"walls","door":"doors","window":"windows","dimension":"dimensions","room_area":"areas","text":"text","outline":"outline"}[k]
def norm(s):
    return re.sub(r"[^a-z0-9.]","",unicodedata.normalize("NFKD",str(s).lower().replace(",",".")))
def iou(a,b):
    x=max(0,min(a[2],b[2])-max(a[0],b[0]));y=max(0,min(a[3],b[3])-max(a[1],b[1]));v=x*y
    return v/max(1e-9,(a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-v)
def area(b):return max(0,b[2]-b[0])*max(0,b[3]-b[1])
def clip(b):return [max(0,b[0]),max(0,b[1]),min(1000,b[2]),min(1000,b[3])]
def pix(q,p):
    x,y=p;ox,oy=q["anchor"];a,b,c,d=q["crop"];k=q["k"]
    return [(ox+(x-q["X"])/k-a)*1000/(c-a),(oy+(q["Y"]-y)/k-b)*1000/(d-b)]
def truth(q):
    m=json.loads(subprocess.check_output(["node",str(Path(__file__).with_name("vl_stock_truth.cjs")),q["source"]],cwd=ROOT,timeout=90));out=[];partial=[]
    for t in m["items"]:
        x0,y0,x1,y1=t["b"];a=pix(q,[x0,y1]);b=pix(q,[x1,y0]);box=[*a,*b];c=clip(box)
        if area(c)<=0:continue
        f=area(c)/max(1e-9,area(box));g=group(t["k"])
        item={**t,"b":c,"visibleFraction":f}
        if g=="walls":out.append(item);continue
        if f>=.7 and 0<=(box[0]+box[2])/2<=1000 and 0<=(box[1]+box[3])/2<=1000:out.append(item)
        else:partial.append(item)
    return out,partial
def compatibility(p,t):
    if p["k"]==t["k"]:return True
    if p["k"]=="bed" and t["k"] in {"bed_single","bed_double"}:return True
    return False
def evaluate(pred,truth):
    edges=[]
    for i,p in enumerate(pred):
        for j,t in enumerate(truth):
            if not compatibility(p,t):continue
            g=group(p["k"]);score=iou(p["b"],t["b"])
            if g in {"text","areas","dimensions"}:
                if norm(p["e"])!=norm(t.get("text","")):continue
                if score<.05:continue
            elif g in {"doors","windows","walls"}:
                if score<.15:continue
            elif score<.25:continue
            edges.append((score,i,j))
    I=set();J=set();matches=[]
    for s,i,j in sorted(edges,reverse=True):
        if i in I or j in J:continue
        I.add(i);J.add(j);matches.append({"pred":i,"truth":j,"iou":s,"exactKind":pred[i]["k"]==truth[j]["k"]})
    metrics={}
    for g in sorted({group(p["k"]) for p in pred+truth}):
        a=[i for i,p in enumerate(pred) if group(p["k"])==g];b=[j for j,t in enumerate(truth) if group(t["k"])==g];tp=sum(i in I for i in a)
        metrics[g]={"tp":tp,"fp":len(a)-tp,"fn":len(b)-tp,"precision":tp/len(a) if a else None,"recall":tp/len(b) if b else None}
    return metrics,matches
def wall_iou(items,truth):
    def mask(rows):
        a=np.zeros((1000,1000),bool)
        for z in rows:
            if z["k"]!="wall":continue
            x0,y0,x1,y1=np.rint(z["b"]).astype(int);a[max(0,y0):min(1000,y1),max(0,x0):min(1000,x1)]=True
        return a
    p=mask(items);t=mask(truth);return float((p&t).sum()/max(1,(p|t).sum()))
def actual_baseline(q,rgb,truth,tmp):
    h,w=rgb.shape[:2];raw=tmp/"crop.rgba";raw.write_bytes(np.dstack([rgb,np.full((h,w),255,np.uint8)]).tobytes())
    try:r=base.bridge("raster",raw,w,h,q["k"])
    except subprocess.SubprocessError as e:return {"error":str(e)}
    items=[]
    def pbox(b):return [b[0]*1000/w,b[1]*1000/h,b[2]*1000/w,b[3]*1000/h]
    for b in r["walls"]:items.append({"k":"wall","b":pbox(b),"e":""})
    for d in r["doors"]:
        a=[d["center"],d["open"],d["closed"]];items.append({"k":"door","b":pbox([min(v[0] for v in a),min(v[1] for v in a),max(v[0] for v in a),max(v[1] for v in a)]),"e":""})
    for d in r["windows"]:
        a=[z for e in d["rails"] for z in (e["a"],e["b"])];items.append({"k":"window","b":pbox([min(v[0] for v in a),min(v[1] for v in a),max(v[0] for v in a),max(v[1] for v in a)]),"e":""})
    t=[p for p in truth if p["k"] in {"wall","door","window"}]
    return {"metrics":evaluate(items,t)[0],"wallBBoxUnionIoU":wall_iou(items,t),"residualInk":r["audit"]["residualInkPixels"],"qualification":"Current Convert crop wall/opening candidates only; no fixture/room/OCR classifier in this path."}
def topology_cross(p,closed):
    n=len(p);pairs=list(zip(p,p[1:]))+([(p[-1],p[0])] if closed else [])
    def sign(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    for a,(u,v) in enumerate(pairs):
        for b,(x,y) in enumerate(pairs):
            if b<=a+1 or (closed and a==0 and b==len(pairs)-1):continue
            if sign(u,v,x)*sign(u,v,y)<0 and sign(x,y,u)*sign(x,y,v)<0:return True
    return False
def compile_paths(case,pred,rgb,out):
    h,w=rgb.shape[:2];k=case["k"];_,B=native_masks(rgb,k,np.zeros((h,w),np.uint8));tol=max(1,min(2,round(.012/k)))
    doc=ezdxf.new("R2010");doc.units=6;msp=doc.modelspace();tested=[];accepted=[];endpoints=[]
    for i,p in enumerate(pred):
        if not p["p"]:continue
        pts=np.array([[x*w/1000,y*h/1000] for x,y in p["p"]],float)
        segs=list(zip(pts,pts[1:]))+([(pts[-1],pts[0])] if p["closed"] else [])
        cov=[]
        for a,b in segs:
            n=max(2,math.ceil(np.linalg.norm(b-a)));sample=a+(b-a)*np.linspace(0,1,n)[:,None];cov.append(float(hit(B,sample,tol).mean()))
        ok=all(x>=.92 for x in cov) and not topology_cross(p["p"],p["closed"])
        q={"record":i,"kind":p["k"],"segmentSupport":cov,"closed":p["closed"],"verifiedObservedStroke":ok,"semanticApproved":False}
        tested.append(q)
        if not ok:continue
        layer="A-"+("WALL" if p["k"]=="wall" else "DOOR" if p["k"]=="door" else "WINDOW" if p["k"]=="window" else "OBJECT" if p["k"] in OBJECT else "TRACE")+"-CANDIDATE"
        if layer not in doc.layers:doc.layers.add(layer)
        world=[(float(x*k),float((h-y)*k)) for x,y in pts]
        block=p["k"] in OBJECT|{"door","window"}
        if block:
            name=f"VLM_REVIEW_{i:04d}";o=world[0];blk=doc.blocks.new(name)
            blk.add_lwpolyline([(x-o[0],y-o[1]) for x,y in world],close=p["closed"],dxfattribs={"layer":"0"})
            msp.add_blockref(name,o,dxfattribs={"layer":layer})
        else:
            msp.add_lwpolyline(world,close=p["closed"],dxfattribs={"layer":layer})
            if p["k"]=="wall" and not p["closed"]:endpoints.extend([world[0],world[-1]])
        accepted.append({**q,"layer":layer,"block":block})
    file=out/(case["id"]+"-VLM-REVIEW-ONLY.dxf");doc.saveas(file)
    actual=ezdxf.readfile(file);assert actual.units==6
    assert len(actual.modelspace().query("INSERT"))==sum(x["block"] for x in accepted)
    assert len(actual.modelspace().query("LWPOLYLINE"))==sum(not x["block"] for x in accepted)
    for ins in actual.modelspace().query("INSERT"):assert len(actual.blocks[ins.dxf.name].query("LWPOLYLINE"))==1
    # Report contacts only; do not snap unsupported spaces or create openings.
    contacts=sum(math.dist(a,b)<=.035 for i,a in enumerate(endpoints) for b in endpoints[i+1:])
    return {"testedPaths":len(tested),"strokeSupportedPaths":len(accepted),"unverifiedPaths":sum(not x["verifiedObservedStroke"] for x in tested),"editableBlocks":sum(x["block"] for x in accepted),"openWallEndpointContacts":contacts,"details":tested,"semanticApproved":False,"sourceResidualRemoved":False,"file":file.name}
def run(out):
    manifest=json.loads(Path(__file__).with_name("vl_small_crops.json").read_text());results=[]
    for q in manifest["cases"]:
        path=out/(q["id"]+".prediction.json")
        if not path.exists():results.append({"id":q["id"],"inference":"not completed"});continue
        p=json.loads(path.read_text());assert p["crop"]==q["crop"]
        with Image.open(ROOT/"assets/arq-tipologias/v1"/(q["source"]+".jpg")) as im:rgb=np.array(im.convert("RGB").crop(q["crop"]))
        t,partial=truth(q);records=p["records"];metrics,matches=evaluate(records,t)
        with tempfile.TemporaryDirectory() as d:b=actual_baseline(q,rgb,t,Path(d))
        comp=compile_paths(q,records,rgb,out)
        row={"id":q["id"],"source":q["source"],"room":q["room"],"strictJSON":p["strict"],"records":len(records),"rejected":len(p["rejected"]),"metrics":metrics,"wallBBoxUnionIoU":wall_iou(records,t),"baseline":b,"predictions":records,"truth":t,"partialExcluded":partial,"matches":matches,"compiled":comp,"wholeRoomApproved":False}
        results.append(row);print("VLM AUDIT",json.dumps({k:v for k,v in row.items() if k not in ("predictions","truth","partialExcluded","matches")},ensure_ascii=False),flush=True)
    (out/"audited-results.json").write_text(json.dumps({"qualification":manifest["qualification"],"results":results,"promotion":False,"reason":"Diagnostic VLM hypotheses, approximate bbox matching, stroke-only polyline gate; not validated architectural geometry or complete room approval."},indent=2,ensure_ascii=False))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--out",type=Path,required=True);run(a.parse_args().out)
