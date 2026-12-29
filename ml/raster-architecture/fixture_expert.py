"""Specialist for bathroom/kitchen inventory evidence in the raster coordinator.

No image classifier, no learned model, and no geometric edits. The caller must
register source observations independently (e.g. inspected symbol plus literal
label/layer). A confidence or room type alone never establishes an object.
All proposals are reversible semantic review suggestions; unmatched ink remains.
"""
from collections import defaultdict
import math
import unicodedata

ROOM_ALIASES = {
    "bathroom": "bathroom", "bath": "bathroom", "bano": "bathroom",
    "aseo": "bathroom", "toilette": "bathroom", "washroom": "bathroom",
    "kitchen": "kitchen", "cocina": "kitchen",
}
FIXTURE_ALIASES = {
    "toilet": "wc", "inodoro": "wc", "water_closet": "wc", "wc": "wc",
    "bidet": "bidet", "bide": "bidet",
    "basin": "basin", "washbasin": "basin", "lavatorio": "basin", "lavabo": "basin",
    "vanity": "basin", "vanitory": "basin",
    "tub": "tub", "bathtub": "tub", "banera": "tub",
    "shower": "shower", "ducha": "shower",
    "kitchen_sink": "kitchen_sink", "bacha_cocina": "kitchen_sink",
    "sink": "sink", "bacha": "sink", "fridge": "fridge", "refrigerator": "fridge",
    "heladera": "fridge", "hob": "hob", "cooktop": "hob", "anafe": "hob",
    "oven": "oven", "horno": "oven", "stove": "stove",
    "extractor": "extractor", "range_hood": "extractor",
    "kitchen": "kitchen", "cocina": "kitchen", "kitchen_counter": "kitchen_counter",
    "island": "island", "kitchen_island": "island",
    "washer": "washer", "washing_machine": "washer", "lavarropas": "washer",
    "laundry_sink": "laundry_sink", "ledge": "ledge", "bench": "bench",
    "sofa": "sofa", "couch": "sofa", "armchair": "armchair", "sillon": "armchair",
    "dining": "dining", "dining_table": "dining", "comedor": "dining",
    "table": "table", "mesa": "table", "fixture": "fixture", "furniture": "furniture",
    "appliance": "appliance", "unknown_fixture": "fixture",
}
BATH = {"wc", "bidet", "basin", "tub", "shower"}
COOK = {"kitchen_sink", "fridge", "hob", "oven", "stove", "extractor",
        "kitchen", "kitchen_counter", "island"}
BATH_INCOMPATIBLE = COOK | {"sofa", "armchair", "table", "dining"}
KITCHEN_INCOMPATIBLE = {"wc", "bidet", "tub", "shower"}
SHARED = {"washer", "laundry_sink", "ledge", "bench"}
GENERIC = {"fixture", "furniture", "appliance", "sink"}
SPECIFIC = BATH | COOK | SHARED
# Broad plausible envelopes, not standard dimensions and never evidence by themselves.
FIT = {
    "wc": (.35, 1.05, .22, .75), "bidet": (.32, .90, .22, .70),
    "basin": (.25, 2.60, .18, 1.05), "tub": (1.00, 2.70, .48, 1.70),
    "shower": (.55, 3.00, .50, 2.00), "kitchen_sink": (.30, 1.50, .22, 1.00),
    "fridge": (.38, 1.70, .35, 1.50), "hob": (.25, 1.50, .20, 1.10),
    "oven": (.30, 1.50, .25, 1.10), "stove": (.30, 1.50, .25, 1.10),
    "extractor": (.30, 1.80, .10, 1.10), "kitchen_counter": (.45, 10., .30, 1.50),
    "island": (.75, 6., .40, 2.50), "washer": (.35, 1., .30, .95),
    "laundry_sink": (.30, 1.30, .25, .90), "ledge": (.15, 2., .10, 1.20),
    "bench": (.40, 3., .20, 1.30), "kitchen": (.45, 12., .25, 2.50),
}
LABEL_TYPES = {"source_label", "source_layer", "source_block_name"}
SYMBOL_TYPES = {"source_symbol", "source_symbol_geometry"}
ROOM_TYPES = {"source_room_label", "source_room_type", "source_label"}

def _key(value):
    if not isinstance(value, str):
        return ""
    value = "".join(v for v in unicodedata.normalize("NFKD", value.lower())
                    if not unicodedata.combining(v))
    return "_".join(value.replace("-", " ").split())

def _fixture(value):
    return FIXTURE_ALIASES.get(_key(value), _key(value))

def _room(value):
    return ROOM_ALIASES.get(_key(value), "")

def _number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)

def _bounds(value):
    if not isinstance(value, (tuple, list)) or len(value) != 4 or not all(_number(v) for v in value):
        return None
    x0,y0,x1,y1 = map(float, value)
    return (x0,y0,x1,y1) if x1>x0 and y1>y0 else None

def _contains(outer, inner, tol=.03):
    return bool(outer and inner and inner[0]>=outer[0]-tol and inner[1]>=outer[1]-tol
                and inner[2]<=outer[2]+tol and inner[3]<=outer[3]+tol)

def _overlap(a,b):
    if not a or not b:
        return 0.
    x=max(0.,min(a[2],b[2])-max(a[0],b[0]))
    y=max(0.,min(a[3],b[3])-max(a[1],b[1]))
    return x*y / ((a[2]-a[0])*(a[3]-a[1]))

def _fit(kind,bounds):
    if kind not in FIT or not bounds:
        return False
    w,d=bounds[2]-bounds[0],bounds[3]-bounds[1]
    length,width=max(w,d),min(w,d)
    l0,l1,s0,s1=FIT[kind]
    return l0<=length<=l1 and s0<=width<=s1

def _confidence(value):
    return _number(value) and .75<=value<=1.

def _ids(items):
    return [r["id"] for r in items]

def _safe_reclass(kind, refs, bbox):
    """Require separately registered literal/source label and visual symbol evidence.
    Generic labels/layers do not supply a fixture kind. Conflicting typed
    observations veto correction. If origin is explicitly the same, no two-source proof."""
    typed=[r for r in refs if r.get("type") in LABEL_TYPES|SYMBOL_TYPES and _fixture(r.get("kind")) in SPECIFIC]
    kinds={_fixture(r.get("kind")) for r in typed}
    if kinds!={kind} or not _fit(kind,bbox):
        return False
    labels=[r for r in typed if r.get("type") in LABEL_TYPES]
    symbols=[r for r in typed if r.get("type") in SYMBOL_TYPES]
    return any(a["id"]!=b["id"] and isinstance(a.get("origin"),str) and a["origin"]
               and isinstance(b.get("origin"),str) and b["origin"] and a["origin"]!=b["origin"]
               for a in labels for b in symbols)

def audit_fixtures(plan):
    """Return the coordinator contract: issues and proposals, without touching plan.
    Coordinates are metric XY bounds [xmin,ymin,xmax,ymax]. Observations are
    an external registry keyed by id, with source_id, observed, kind, type and
    candidate_id/room_id or matching bounds. Unregistered refs are provenance
    only and cannot auto-reclassify. Proposals never add, move, or delete ink.
    """
    result={"expert":"fixtures","issues":[],"proposals":[]}
    issues=result["issues"]
    proposals=result["proposals"]
    if not isinstance(plan,dict) or not isinstance(plan.get("source_id"),str) or not plan.get("source_id") or plan.get("unit")!="m":
        issues.append({"code":"fixture_contract_invalid","severity":"error","detail":"Source identity and declared metre units are required; no semantic correction attempted."})
        return result
    rooms=plan.get("rooms",[])
    candidates=plan.get("candidates",[])
    observations=plan.get("observations",[])
    if not all(isinstance(x,list) for x in (rooms,candidates,observations)) or len(rooms)>5000 or len(candidates)>10000 or len(observations)>50000:
        issues.append({"code":"fixture_contract_invalid","severity":"error","detail":"Rooms/candidates/observations must be bounded arrays."})
        return result
    registry={}
    duplicate=set()
    for obs in observations:
        if not isinstance(obs,dict) or not isinstance(obs.get("id"),str) or not obs["id"]:
            continue
        if obs["id"] in registry:
            duplicate.add(obs["id"])
        registry[obs["id"]]=obs
    if duplicate:
        issues.append({"code":"fixture_duplicate_observation","severity":"error","detail":"Duplicate source observation IDs are ambiguous and cannot support correction."})
    for key in duplicate:
        registry.pop(key,None)
    source_id=plan["source_id"]
    def valid_refs(obj,object_type):
        evidence=obj.get("source_evidence")
        if not isinstance(evidence,dict) or evidence.get("observed") is not True or not _confidence(evidence.get("confidence")):
            return []
        refs=evidence.get("refs",[])
        if not isinstance(refs,list):
            return []
        out=[];seen=set()
        for ref in refs[:200]:
            ref_id=ref.get("id") if isinstance(ref,dict) else ref
            if not isinstance(ref_id,str) or ref_id in seen:
                continue
            seen.add(ref_id);obs=registry.get(ref_id)
            if not obs or obs.get("observed") is not True or obs.get("source_id")!=source_id:
                continue
            if "confidence" in obs and not _confidence(obs["confidence"]):
                continue
            bound=obs.get(object_type+"_id")
            if bound is not None and bound!=obj.get("id"):
                continue
            bbox=_bounds(obj.get("bounds"));source_bbox=_bounds(obs.get("bounds"))
            # If a binding is absent, require independent spatial overlap;
            # if both are present, inconsistent coordinates veto the ref.
            if bound is None and _overlap(bbox,source_bbox)<.5:
                continue
            if source_bbox and bbox and _overlap(bbox,source_bbox)<.5:
                continue
            out.append(obs)
        return out
    def issue(code,detail,cid=None,severity="warning"):
        item={"code":code,"severity":severity,"detail":detail}
        if cid is not None:
            item["candidate_id"]=cid
        issues.append(item)
    def propose(cid,action,reason,refs,kind=None):
        item={"candidate_id":cid,"action":action,"reason":reason,"evidence_refs":_ids(refs)}
        if kind is not None:
            item["kind"]=kind
        proposals.append(item)
    room_map={}; ambiguous=set()
    for r in rooms:
        if not isinstance(r,dict) or not isinstance(r.get("id"),str) or not r["id"]:
            continue
        if r["id"] in room_map:
            ambiguous.add(r["id"])
        rb=_bounds(r.get("bounds"))
        rk=_room(r.get("kind"))
        refs=valid_refs(r,"room")
        explicit=bool(rb and rk and any(q.get("type") in ROOM_TYPES and _room(q.get("kind"))==rk for q in refs)
                      and not any(q.get("type") in ROOM_TYPES and _key(q.get("kind")) and _room(q.get("kind"))!=rk for q in refs))
        room_map[r["id"]]=(rk,rb,explicit,refs)
    for rid in ambiguous:
        room_map.pop(rid,None)
    verified=defaultdict(list)
    seen=set()
    repeated=defaultdict(int)
    for c in candidates:
        if isinstance(c,dict) and isinstance(c.get("id"),str):
            repeated[c["id"]]+=1
    for c in candidates:
        if not isinstance(c,dict) or not isinstance(c.get("id"),str) or not c["id"]:
            continue
        cid=c["id"]
        if cid in seen:continue
        seen.add(cid)
        kind=_fixture(c.get("kind"))
        # Do not interfere with wall/door/window/text experts.
        if kind not in FIXTURE_ALIASES.values():
            continue
        if repeated[cid]>1:
            issue("fixture_duplicate_candidate","Ambiguous duplicate candidate ID; preserve source for review.",cid,"error")
            propose(cid,"review","Duplicate candidate ID; no semantic change.",[])
            continue
        bbox=_bounds(c.get("bounds"))
        refs=valid_refs(c,"candidate")
        status=c.get("status")
        if not bbox:
            issue("fixture_invalid_bounds","Missing or invalid metric footprint; semantic correction blocked.",cid,"error")
            propose(cid,"review","Footprint is not validated.",refs)
            continue
        rid=c.get("room_id")
        contained=[r for r,v in room_map.items() if _contains(v[1],bbox)]
        # Declared room must coincide with footprint. Unique containment is
        # context for this audit only; never move a candidate or assign it a room.
        if rid is None and len(contained)==1:
            rid=contained[0]
        info=room_map.get(rid) if isinstance(rid,str) else None
        rk,rb,explicit,room_refs=info if info else ("",None,False,[])
        if not explicit or not _contains(rb,bbox) or len(contained)!=1:
            if kind in BATH|COOK|GENERIC:
                issue("fixture_room_unverified","Room type/containment is not independently established; check source rather than assume a bathroom or kitchen.",cid)
                propose(cid,"review","No verified exclusive room context.",refs)
            continue
        allowed=(BATH|SHARED) if rk=="bathroom" else (COOK|SHARED|{"table","dining"})
        incompatible=(kind in BATH_INCOMPATIBLE if rk=="bathroom" else kind in KITCHEN_INCOMPATIBLE)
        evidence_kinds={_fixture(q.get("kind")) for q in refs if q.get("type") in LABEL_TYPES|SYMBOL_TYPES and _fixture(q.get("kind")) in SPECIFIC}
        supported=kind in evidence_kinds and _fit(kind,bbox) and status in ("observed","proposal","review")
        # Reclassification is a proposal only; original kind/status/geometry
        # remain unchanged, and coordinator must still rerun all experts.
        target=next(iter(evidence_kinds)) if len(evidence_kinds)==1 else None
        if target and target!=kind and target in allowed and _safe_reclass(target,refs,bbox):
            issue("fixture_semantic_mismatch",f"Source evidence supports {target} instead of {kind}; review symbol and layer.",cid)
            propose(cid,"reclassify","Independent registered label/layer and visual symbol agree; plausible footprint, verified room, no conflicting types.",refs,target)
            continue
        if incompatible:
            issue("fixture_room_incompatible",f"{kind} contradicts the verified {rk} context. Check original symbol or room label; no replacement inferred.",cid)
            propose(cid,"review" if refs or status=="observed" else "reject",
                    "Context contradicts semantic classification; do not remove source geometry.",refs)
            continue
        if len(evidence_kinds)>1:
            issue("fixture_conflicting_evidence","Registered source observations disagree on fixture type.",cid)
            propose(cid,"review","Conflicting source evidence.",refs)
            continue
        if kind in GENERIC or (kind in SPECIFIC and not supported):
            issue("fixture_unconfirmed","Fixture type is not supported by a registered source observation and plausible footprint.",cid)
            propose(cid,"review" if refs or status=="observed" else "reject","Preserve original ink for semantic review; do not invent a block.",refs)
            continue
        if supported and kind in allowed:
            verified[rid].append((kind,cid,refs,status))
    for rid,items in verified.items():
        if room_map[rid][0]!="bathroom":
            continue
        bidets=[p for p in items if p[0]=="bidet" and p[3]=="observed"]
        toilets=[p for p in items if p[0]=="wc" and p[3]=="observed"]
        if bidets and not toilets:
            _,cid,refs,_=bidets[0]
            issue("fixture_bidet_without_wc","Observed bidet but no confirmed WC in this detected bathroom. Check original plan or adjoining WC compartment; no fixture added.",cid)
            propose(cid,"review","Inventory mismatch: bidet without independently observed WC.",refs)
    return result
