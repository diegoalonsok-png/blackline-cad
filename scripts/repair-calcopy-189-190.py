"""Rebuild CALCOPY 17 and H walls from reviewed axis runs. Preserve other geometry.
Only the two named catalogue IDs are updated, after both DXFs and previews pass.
Original R2 assets are retained. Dimensions remain provisional.
"""
import io, os, json, math, hashlib, tempfile
from pathlib import Path
from collections import Counter
import ezdxf
from shapely.geometry import box
from shapely.ops import unary_union
from shapely.geometry.polygon import orient
from ezdxf.addons.drawing import Frontend, RenderContext
from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
from ezdxf.addons.drawing.config import Configuration, BackgroundPolicy, ColorPolicy
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image

# h/v, coordinate of centerline, start, end, thickness (m).
# Ends at openings deliberately stop at the original jamb; perpendicular
# connections alone extend to the far face. No raster outlines are reused.
RUNS = {
 "calcopy-20261127-17": [
  ("h",8.197,.255,8.162,.20),
  ("v",.255,7.420,8.197,.37),("v",.255,4.371,5.925,.37),
  ("v",.255,1.252,2.748,.37),("v",.255,.301,.371,.37),
  ("h",.301,1.588,2.980,.38),("h",.301,4.510,5.913,.38),
  ("h",.301,7.026,8.162,.38),
  ("v",8.162,4.359,8.197,.255),("v",8.162,.301,3.467,.255),
  ("h",5.067,.255,4.394,.255),("v",4.394,4.417,5.252,.244),
  ("v",4.464,7.014,8.197,.128),("v",4.464,6.238,6.516,.128),
  ("h",6.238,4.464,6.029,.14),("v",6.029,6.087,8.197,.14),
  ("v",6.029,4.417,5.252,.128),("h",5.067,6.029,8.162,.255),
  ("v",4.591,.301,3.246,.14),("h",3.246,4.591,5.090,.14),
  ("h",3.246,6.041,8.162,.14)
 ],
 "calcopy-20261127-h": [
  ("h",12.94,.84,3.64,.20),("h",12.94,7.94,8.78,.20),
  ("h",12.94,9.92,12.94,.20),("h",12.94,15.24,16.32,.20),
  ("v",.84,8.06,8.18,.20),("v",.84,9.22,12.94,.20),
  ("v",16.32,8.06,11.86,.20),("v",16.32,12.84,12.94,.20),
  ("h",8.06,.84,5.44,.20),("h",8.06,6.70,16.32,.20),
  ("v",10.72,9.32,12.94,.14),("v",12.40,8.92,12.94,.14),
  ("h",9.32,9.92,11.40,.14),("h",9.32,12.32,12.40,.14),
  ("v",4.76,4.76,8.06,.12),("v",7.78,6.06,8.06,.12),
  ("v",7.78,4.76,5.00,.12),
  ("h",4.76,.22,5.44,.20),("h",4.76,6.70,16.32,.20),
  ("v",.22,.22,4.76,.20),("v",16.32,.22,3.76,.20),
  ("v",16.32,4.66,4.76,.20),
  ("h",.22,.22,4.58,.20),("h",.22,6.42,7.88,.20),
  ("h",.22,8.68,12.88,.20),("h",.22,14.68,16.32,.20),
  ("v",3.84,.22,3.82,.16),("v",3.84,4.62,4.76,.16),
  ("h",3.50,3.84,4.60,.16),("h",3.50,5.38,7.80,.16),
  ("v",7.80,.22,3.50,.16),("h",3.50,8.66,9.46,.14),
  ("v",9.46,.22,3.50,.14),("h",2.88,9.46,11.16,.14),
  ("v",11.16,.22,1.12,.16),("v",11.16,1.84,3.82,.16),
  ("v",11.16,4.62,4.76,.16),
  ("h",3.58,12.12,12.78,.16),("v",12.78,.22,3.58,.16)
 ]
}
# Explicit jamb-to-jamb aperture rectangles: no wall may intrude into the
# opening center. A margin of 2 mm avoids exact boundary comparisons.
APERTURES = {
 "calcopy-20261127-17":[
  ("v",.255,7.420,5.925,.37),("v",.255,4.371,2.748,.37),
  ("v",.255,1.252,.371,.37),("h",.301,.441,1.588,.38),
  ("h",.301,2.98,4.51,.38),("h",.301,5.913,7.026,.38),
  ("v",8.162,3.467,4.359,.255),("v",4.464,6.516,7.014,.128),
  ("v",6.029,5.252,6.087,.128),("h",3.246,5.09,6.041,.14)
 ],
 "calcopy-20261127-h":[
  ("h",12.94,3.64,7.94,.20),("h",12.94,8.78,9.92,.20),
  ("h",12.94,12.94,15.24,.20),("v",.84,8.18,9.22,.20),
  ("v",16.32,11.86,12.84,.20),("h",8.06,5.44,6.70,.20),
  ("h",4.76,5.44,6.70,.20),("v",7.78,5,6.06,.12),
  ("h",.22,4.58,6.42,.20),("h",.22,7.88,8.68,.20),
  ("h",.22,12.88,14.68,.20),("v",16.32,3.76,4.66,.20),
  ("v",3.84,3.82,4.62,.16),("h",3.5,4.60,5.38,.16),
  ("h",3.5,7.80,8.66,.14),("v",11.16,3.82,4.62,.16),
  ("v",11.16,1.12,1.84,.16),("h",9.32,11.40,12.32,.14)
 ]
}
def rectangle(d,c,a,b,t):
    a,b=sorted((a,b))
    return box(a,c-t/2,b,c+t/2) if d=="h" else box(c-t/2,a,c+t/2,b)

def wall_geometry(ident):
    runs=RUNS[ident]
    pieces=[]
    for d,c,a,b,t in runs:
        assert b>a and t>0
        ends=[a,b]
        # Exact L/T intersections: connect only actual intersecting axes,
        # including an adjoining segment's far face at the corner.
        for i,p in enumerate((a,b)):
            candidates=[w/2 for D,C,A,B,w in runs if D!=d and abs(C-p)<1e-6 and A-1e-6<=c<=B+1e-6]
            if candidates: ends[i]+=(-1 if i==0 else 1)*max(candidates)
        pieces.append(rectangle(d,c,*ends,t))
    walls=unary_union(pieces)
    # Exact aperture cuts protect all documented gaps from join extensions.
    for d,c,a,b,t in APERTURES[ident]:
        walls=walls.difference(rectangle(d,c,a,b,t))
    assert walls.is_valid and walls.area>0
    polys=[walls] if walls.geom_type=="Polygon" else list(walls.geoms)
    assert all(p.geom_type=="Polygon" and p.is_valid and p.area>1e-7 for p in polys)
    for d,c,a,b,t in APERTURES[ident]:
        a,b=sorted((a,b))
        assert walls.intersection(rectangle(d,c,a+.002,b-.002,t*.98)).area<1e-7,(ident,d,c,a,b)
    # No pair of output components shares a positive-area overlap.
    assert abs(sum(p.area for p in polys)-walls.area)<1e-8
    return [orient(p,sign=1) for p in polys]

def repair(ident,source,destination):
    doc=ezdxf.readfile(source)
    assert doc.units==6, (ident,doc.units)
    msp=doc.modelspace()
    existing=[e for e in msp if e.dxf.layer in ("MUROS","EJES_MUROS")]
    assert existing and any(e.dxftype()=="HATCH" for e in existing)
    other=lambda e:e.dxf.layer not in ("MUROS","EJES_MUROS")
    before=Counter((e.dxf.layer,e.dxftype()) for e in msp if other(e))
    handles={e.dxf.handle for e in msp if other(e)}
    for e in existing:msp.delete_entity(e)
    for d,c,a,b,t in RUNS[ident]:
        start,end=((a,c),(b,c)) if d=="h" else ((c,a),(c,b))
        msp.add_line(start,end,dxfattribs={"layer":"EJES_MUROS"})
    polys=wall_geometry(ident)
    for p in polys:
        hatch=msp.add_hatch(color=7,dxfattribs={"layer":"MUROS"})
        for i,ring in enumerate([p.exterior,*p.interiors]):
            pts=list(ring.coords)[:-1]
            msp.add_lwpolyline(pts,close=True,dxfattribs={"layer":"MUROS"})
            hatch.paths.add_polyline_path(pts,is_closed=True,flags=1 if i==0 else 0)
    assert Counter((e.dxf.layer,e.dxftype()) for e in msp if other(e))==before
    assert handles=={e.dxf.handle for e in msp if other(e)}
    # Keep the reference layers in the file, but never render old raster traces.
    for name in ("EJES_MUROS","AUTO_CANDIDATOS","TRAZADO_RESIDUAL"):
        if name in doc.layers: doc.layers.get(name).off()
    doc.saveas(destination)
    reopened=ezdxf.readfile(destination)
    assert not reopened.audit().errors
    assert Counter((e.dxf.layer,e.dxftype()) for e in reopened.modelspace() if other(e))==before
    print(ident,"components",len(polys),"wall area",round(sum(p.area for p in polys),3),"preserved nonwall entities",sum(before.values()),"INSERT",sum(v for (l,t),v in before.items() if t=="INSERT"),flush=True)
    return reopened

def preview(doc):
    fig=plt.figure(figsize=(8,6),dpi=120)
    try:
        ax=fig.add_axes([.035,.035,.93,.93])
        Frontend(RenderContext(doc),MatplotlibBackend(ax),config=Configuration(background_policy=BackgroundPolicy.WHITE,color_policy=ColorPolicy.BLACK)).draw_layout(doc.modelspace(),finalize=True)
        ax.set_axis_off()
        assert ax.has_data()
        buf=io.BytesIO();fig.savefig(buf,format="png",dpi=120,facecolor="white")
        buf.seek(0); im=Image.open(buf).convert("RGB")
        assert im.getextrema()[0][0]<150
        out=io.BytesIO();im.save(out,format="WEBP",quality=92);return out.getvalue()
    finally:plt.close(fig)

def publish():
    import boto3
    bucket=os.environ["R2_BUCKET"]
    assert bucket=="blackline-cad-library"
    s3=boto3.client("s3",endpoint_url="https://"+os.environ["R2_ACCOUNT"]+".r2.cloudflarestorage.com")
    prefix="assets/user-cad/v1/"
    catkey=prefix+"catalog.json"
    def load():
        r=s3.get_object(Bucket=bucket,Key=catkey)
        return json.loads(r["Body"].read()),r["ETag"]
    catalog,etag=load()
    items=catalog["items"]
    selected=[i for i in items if i["id"] in RUNS]
    assert len(selected)==2 and {i["id"] for i in selected}==set(RUNS)
    updates=[]
    with tempfile.TemporaryDirectory() as tmp:
        for item in selected:
            ident=item["id"]
            original=item.get("wall_repair_source",item["dxf"])
            assert original.startswith(prefix+ident+"-") and original.endswith(".dxf")
            raw=s3.get_object(Bucket=bucket,Key=original)["Body"].read()
            source=Path(tmp)/"original.dxf";dest=Path(tmp)/"repaired.dxf"
            source.write_bytes(raw)
            doc=repair(ident,source,dest)
            dxf=dest.read_bytes();webp=preview(doc)
            stem=prefix+ident+"-"+hashlib.sha256(dxf).hexdigest()[:12]
            updates.append((item,original,stem,dxf,webp))
    # Both drawings and thumbnails have passed before changing any catalogue entry.
    for item,original,stem,dxf,webp in updates:
        for key,data,mime in [(stem+".dxf",dxf,"application/dxf"),(stem+".webp",webp,"image/webp")]:
            s3.put_object(Bucket=bucket,Key=key,Body=data,ContentType=mime)
            assert s3.get_object(Bucket=bucket,Key=key)["Body"].read()==data
        item.update(dxf=stem+".dxf",dwg=stem+".dxf",preview=stem+".webp",wall_repair_source=original,wall_review="orthogonal-junctions-v1")
    # Abort if another writer changed the catalogue during processing.
    _,latest=load()
    assert latest==etag,"Catalogue changed concurrently; nothing repointed"
    data=json.dumps(catalog,ensure_ascii=False).encode()
    s3.put_object(Bucket=bucket,Key=catkey,Body=data,ContentType="application/json",CacheControl="no-cache")
    verified,_=load()
    assert len(verified["items"])==len(items)
    for item,_,stem,_,_ in updates:
        result=next(i for i in verified["items"] if i["id"]==item["id"])
        assert result["dxf"]==stem+".dxf" and result["preview"]==stem+".webp"
        print("PUBLISHED",item["id"],result["dxf"],result["preview"],flush=True)

if __name__=="__main__":
    import sys
    for ident in RUNS:wall_geometry(ident)
    if "--geometry-only" not in sys.argv:publish()
