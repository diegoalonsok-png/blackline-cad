"""Second diagnostic: valid semantics may exist without a usable path.

No numeric example coordinates, no synthetic boxes-to-paths. Malformed paths
are rejected separately; the original record is retained in raw output. Only
an actually valid explicit path may reach compilation.
"""
import json
from vl_schema import KINDS,valid_box,number,validate_record
PROMPT="""Read this small top-down architectural plan image. First identify the room and each visible furniture/fixture symbol, then openings, visible text/dimensions and actual wall outlines. Do not assume items from room type. Use only what is visible. Output one JSON object per line. Each line has keys k (kind), b (box as four integers x_min,y_min,x_max,y_max on the whole-image normalized 0..1000 grid), c (confidence 0..1), e (brief visible evidence or literal source text). Optional keys p and closed are ONLY for a visibly followed polyline: p is a flat list of ordered [x,y] pairs on the same grid; closed true only if the actual observed contour closes. For room and object labels use no p or closed keys unless you can trace actual strokes; omit p rather than a guessed path. Never copy a box into a made-up contour. Allowed kinds: """+", ".join(sorted(KINDS))+""". At most 24 records. Finish with the word END on its own line. No prose, Markdown or assumptions."""
def parse(raw):
    records=[];rejected=[];done=False;bad_paths=0
    for i,line in enumerate(raw.splitlines(),1):
        line=line.strip()
        if not line:continue
        if line=="END":done=True;continue
        try:q=json.loads(line)
        except Exception:rejected.append({"line":i,"reason":"invalid_json","raw":line[:300]});continue
        if not isinstance(q,dict) or done or len(records)>=24 or not {"k","b","c","e"}.issubset(q) or not set(q).issubset({"k","b","c","e","p","closed"}):
            rejected.append({"line":i,"reason":"schema_or_limit","raw":line[:300]});continue
        if not isinstance(q["k"],str) or q["k"] not in KINDS or not valid_box(q["b"]) or not number(q["c"]) or not 0<=q["c"]<=1 or not isinstance(q["e"],str) or not 0<len(q["e"])<=160:
            rejected.append({"line":i,"reason":"semantic_fields","raw":line[:300]});continue
        # No geometry invented from a semantic bbox. Missing path is an
        # ordinary semantic prediction, not a valid drawable contour.
        fallback={**q,"p":q.get("p",[]),"closed":q.get("closed",False)}
        err=validate_record(fallback)
        if err:
            bad_paths+=1;rejected.append({"line":i,"reason":"path_only_"+err,"raw":line[:300]})
            # Preserve valid semantic fields for separate diagnostic score;
            # raw malformed path remains in rejection, never used by compiler.
            fallback={"k":q["k"],"b":q["b"],"c":q["c"],"e":q["e"],"p":[],"closed":False}
        records.append(fallback)
    return {"records":records,"rejected":rejected,"done":done,"strict":done and not rejected,"truncatedOrInvalid":not done or bool(rejected),"pathRejects":bad_paths}
