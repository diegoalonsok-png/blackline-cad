"""Review a fixed CC0 shortlist. Never publish unreviewed downloads."""
from pathlib import Path
import importlib.util
import json
import hashlib
import ezdxf
from ezdxf import bbox
from PIL import Image
import matplotlib.pyplot as plt

ROOT=Path("review-cad-20261210")
ROOT.mkdir(exist_ok=True)
spec=importlib.util.spec_from_file_location("open_cad", "scripts/import-open-cad-plans.py")
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
catalog=json.loads(Path("scripts/curated-cad-candidates-20261210.json").read_text())
references=Path("assets/architecture-references/index.json")
known={x.get("sha256") for x in json.loads(references.read_text())} if references.exists() else set()
existing=Path("assets/open-cad-plans/v1/index.json")
if existing.exists():
    known.update(x.get("sha256") for x in json.loads(existing.read_text()))
report=[]
for group in ("plans","blocks"):
    mod.ROOT=ROOT/group
    mod.ROOT.mkdir(exist_ok=True)
    mod.INDEX=mod.ROOT/"index.json"
    mod.rows={}
    for item in catalog[group]:
        try:
            if not mod.ingest(item["url"]):
                raise ValueError("Source did not meet original CC0 DXF checks")
            ident="cc0-cad-"+item["url"][-8:]
            row=mod.rows[ident]
            p=mod.ROOT/(ident+".dxf")
            preview=mod.ROOT/(ident+".png")
            doc=ezdxf.readfile(p)
            audit=doc.audit()
            if audit.errors:
                raise ValueError("DXF audit errors")
            ms=doc.modelspace()
            ext=bbox.extents(ms)
            if not ext.has_data or ext.size.x<=0 or ext.size.y<=0:
                raise ValueError("Invalid model bounds")
            if len(ms)<(40 if group=="plans" else 5):
                raise ValueError("Too few model entities")
            if row["sha256"] in known:
                raise ValueError("Duplicate SHA-256")
            if group=="blocks":
                row["cat"]=item["cat"]
            row["preview"]=str(preview)
            row["files"]={"DXF":str(p)}
            row["reviewStatus"]="pending_visual_review"
            row["entities"]=len(ms)
            row["units"]=doc.units
            row["auditFixes"]=len(audit.fixes)
            known.add(row["sha256"])
            report.append({"group":group,"title":item["title"],"status":"candidate","entities":len(ms),"units":doc.units,"preview":str(preview)})
        except Exception as e:
            ident="cc0-cad-"+item["url"][-8:]
            mod.rows.pop(ident,None)
            for suffix in (".dxf",".png"):
                (mod.ROOT/(ident+suffix)).unlink(missing_ok=True)
            report.append({"group":group,"title":item["title"],"status":"rejected","reason":str(e)})
    mod.save()
(ROOT/"review.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
for group in ("plans","blocks"):
    paths=sorted((ROOT/group).glob("*.png"))
    if not paths:
        continue
    fig,axes=plt.subplots((len(paths)+1)//2,2,figsize=(12,5*((len(paths)+1)//2)),squeeze=False)
    for ax in axes.flat: ax.axis("off")
    for ax,p in zip(axes.flat,paths):
        with Image.open(p) as img: ax.imshow(img.convert("RGB"))
        ax.set_title(p.stem)
    fig.tight_layout()
    fig.savefig(ROOT/(group+"-contact-sheet.png"),dpi=140)
    plt.close(fig)
print(json.dumps(report,ensure_ascii=False,indent=2))
