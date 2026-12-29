"""Strict JSON-lines protocol; no completion of truncated model output."""
import json,math
ROOM={"room_studio","room_bedroom","room_bathroom","room_kitchen","room_living","room_dining","room_living_dining","room_hall","room_laundry","room_storage","room_garage","room_office","room_unknown"}
OBJECT={"bed_single","bed_double","bed","wardrobe","toilet","bidet","washbasin","shower","bathtub","kitchen_sink","counter","refrigerator","stove","cooktop","oven","sofa","coffee_table","dining_table","chair","armchair","tv","bookshelf","desk","washer","stair","car","furniture_unknown"}
KINDS=ROOM|OBJECT|{"wall","door","window","dimension","text","room_area","outline"}
PROMPT="""You read a technical top-down architectural floor plan, not a photograph. Report ONLY things you can actually see. Do not assume any fixture, door, text, or missing connection. Coordinates are normalized integers 0..1000 across the WHOLE IMAGE, x right, y down. One JSON object per line, no Markdown or prose. Each record exactly:
{"k":"wall","b":[120,230,300,245],"c":0.8,"e":"visible dark wall edge","p":[[120,230],[300,230],[300,245],[120,245]],"closed":true}
k=kind; b=bounding box; c=self-reported confidence 0..1; e=short visual evidence or EXACT visible Spanish text/value; p=one visibly traced ordered polyline, 2..8 points, or [] if not clearly seen; closed=true only if source contour really closes. Never turn a box into an invented outline. For rooms and fixture symbols use p=[] unless you can actually trace their contour. Keep wall/door/window paths faithful to visible geometry, do not hallucinate missing arcs or connections. Prioritize doors, windows, wall outlines, room labels, furniture/fixtures, visible numbers and dimensions. Allowed k: """+", ".join(sorted(KINDS))+""". Output at most 24 records; finish with {"done":true} on its own line. If uncertain, omit; do not add a standard object from expectation."""
def number(v):return type(v) in (int,float) and math.isfinite(v)
def point(p):return isinstance(p,list) and len(p)==2 and all(type(x)==int and 0<=x<=1000 for x in p)
def valid_box(b):return isinstance(b,list) and len(b)==4 and all(type(x)==int and 0<=x<=1000 for x in b) and b[0]<b[2] and b[1]<b[3]
def validate_record(q):
    if not isinstance(q,dict) or set(q)!={"k","b","c","e","p","closed"}:return "schema"
    if q["k"] not in KINDS or not valid_box(q["b"]):return "kind_or_bbox"
    if not number(q["c"]) or not 0<=q["c"]<=1 or not isinstance(q["e"],str) or not 0<len(q["e"])<=160:return "confidence_or_evidence"
    p=q["p"];b=q["b"]
    if type(q["closed"]) is not bool or not isinstance(p,list) or len(p)>8 or any(not point(x) for x in p):return "path"
    if p and (len(p)<(3 if q["closed"] else 2) or len({tuple(x) for x in p})!=len(p)):return "path_degenerate"
    if not p and q["closed"]:return "closed_without_path"
    if any(not b[0]-3<=x[0]<=b[2]+3 or not b[1]-3<=x[1]<=b[3]+3 for x in p):return "path_outside_bbox"
    return None
def parse(raw):
    good=[];bad=[];done=False
    for i,line in enumerate(raw.splitlines(),1):
        line=line.strip()
        if not line:continue
        try:q=json.loads(line)
        except Exception:bad.append({"line":i,"reason":"invalid_json","raw":line[:300]});continue
        if q=={"done":True}:done=True;continue
        err=validate_record(q)
        if err or done or len(good)>=24:bad.append({"line":i,"reason":err or "after_done_or_limit","raw":line[:300]});continue
        good.append(q)
    return {"records":good,"rejected":bad,"done":done,"strict":done and not bad,"truncatedOrInvalid":not done or bool(bad)}
