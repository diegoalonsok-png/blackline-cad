from pathlib import Path
import json
import hashlib
import ezdxf
from ezdxf import bbox
root=Path("assets/curated-cad-blocks/v1")
rows=json.loads((root/"index.json").read_text())
assert len(rows)==4
for row in rows:
    p=root/(row["id"]+".dxf")
    s=root/(row["id"]+".svg")
    raw=s.read_bytes()
    assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()==row["sourceSha"]
    doc=ezdxf.readfile(p)
    audit=doc.audit()
    assert not audit.errors, (p,audit.errors)
    assert doc.units==4, (p,doc.units)
    ms=doc.modelspace()
    assert len(ms)==row["entities"]
    b=bbox.extents(ms)
    assert b.has_data and b.size.x>0 and b.size.y>0
    assert b.size.x<=row["w"]*1000+1 and b.size.y<=row["d"]*1000+1
    print(p,len(ms),"entities",doc.units,"units",len(audit.fixes),"audit fixes")
