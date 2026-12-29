"""Deterministic research coordinator for source-backed raster CAD candidates.

Experts propose changes, never mutate source or publish. All geometry and source
references are preserved, including rejected/ambiguous symbols. The independent
reviewer recomputes objective issues after each pass. No inference from room
priors is allowed to create geometry; no score certifies architectural design.
"""
from __future__ import annotations
import copy, hashlib, json, math, unicodedata
from fixture_expert import audit_fixtures, FIXTURE_ALIASES, BATH, COOK
from collections import defaultdict

MAX_ROUNDS=6
KINDS={"wall","door","window","wc","bidet","sink","shower","bathtub","vanity","kitchen_sink","cooktop","oven","refrigerator","counter","cabinet","furniture","unknown"}
KINDS |= set(FIXTURE_ALIASES) | set(FIXTURE_ALIASES.values())
STATES={"observed","proposal","review"}
def canonical(k):
    if not isinstance(k,str):return ""
    x="".join(v for v in unicodedata.normalize("NFKD",k.lower()) if not unicodedata.combining(v))
    x="_".join(x.replace("-"," ").split());return FIXTURE_ALIASES.get(x,x)
def stable(x):return json.dumps(x,sort_keys=True,separators=(",",":"),ensure_ascii=False,allow_nan=False)
def sha(x):return hashlib.sha256(stable(x).encode()).hexdigest()
def ref_id(r):return r.get("id") if isinstance(r,dict) else r
def refs(c):return [ref_id(x) for x in c.get("source_evidence",{}).get("refs",[])]
def issue(code,c=None,severity="error",detail=""):
    return {"code":code,"candidate_id":c,"severity":severity,"detail":detail}
def proposal(c,action,reason,kind=None):
    return {"candidate_id":c["id"],"action":action,"reason":reason,"evidence_refs":refs(c),**({"kind":kind} if kind else {})}
def result(expert,issues,proposals):return {"expert":expert,"issues":issues,"proposals":proposals}
def finite_bounds(b):
    return isinstance(b,(tuple,list)) and len(b)==4 and all(isinstance(v,(int,float)) and math.isfinite(v) for v in b) and b[2]>b[0] and b[3]>b[1]
def registry(plan):
    obs=plan.get("observations",[])
    if not isinstance(obs,list):raise ValueError("observations must be a list")
    rows={q["id"]:q for q in obs}
    if len(rows)!=len(obs):raise ValueError("duplicate source evidence ids")
    return rows
def evidence(c,reg):
    ids=refs(c)
    return [reg[x] for x in ids if x in reg and reg[x].get("observed") is True]
def observed_kind(q,kind):
    return canonical(q.get("kind"))==canonical(kind) or canonical(kind) in {canonical(x) for x in q.get("supported_kinds",[])}
def source_signature(plan):
    # Hard invariant: source, candidate original coordinates and evidence,
    # rooms and residual are untouched across all passes.
    return sha({"source_id":plan["source_id"],"unit":plan["unit"],"calibrationMetresPerPixel":plan.get("calibrationMetresPerPixel"),"calibrationVerifiedByExactWallReconstruction":plan.get("calibrationVerifiedByExactWallReconstruction"),"observations":plan.get("observations",[]),"rooms":plan.get("rooms",[]),"source_ink_pixels":plan.get("source_ink_pixels"),"residual_ink_pixels":plan.get("residual_ink_pixels"),"candidates":[{k:c.get(k) for k in ("id","geometry","bounds","source_evidence","room_id")} for c in plan["candidates"]]})
def audit_source(plan):
    reg=registry(plan);I=[];ids=set()
    source=plan["source_id"]
    for o in reg.values():
        if o.get("source_id")!=source:I.append(issue("foreign_evidence",None,detail=str(o.get("id"))))
    for c in plan["candidates"]:
        cid=c["id"]
        if cid in ids:raise ValueError("duplicate candidate id")
        ids.add(cid)
        if canonical(c.get("kind")) not in KINDS:I.append(issue("unknown_candidate_kind",cid))
        if c.get("status") not in STATES:I.append(issue("invalid_status",cid))
        if not finite_bounds(c.get("bounds")):I.append(issue("invalid_candidate_bounds",cid))
        rs=refs(c);ev=evidence(c,reg)
        if len(rs)!=len(set(rs)) or any(k not in reg or reg[k].get("source_id")!=source for k in rs):I.append(issue("missing_or_foreign_evidence",cid))
        if c.get("status")=="observed" and (not c.get("source_evidence",{}).get("observed") or not ev or not any(observed_kind(q,c.get("kind")) for q in ev)):
            I.append(issue("unverified_observed_semantics",cid))
        # Source evidence may carry bounded pixels from independent original
        # raster probes. The coordinator never fabricates or deletes pixels.
        if c.get("source_evidence",{}).get("confidence") is not None:
            p=c["source_evidence"]["confidence"]
            if not isinstance(p,(int,float)) or not math.isfinite(p) or not 0<=p<=1:I.append(issue("invalid_confidence",cid))
    a,b=plan.get("source_ink_pixels"),plan.get("residual_ink_pixels")
    if a is not None or b is not None:
        if not isinstance(a,int) or not isinstance(b,int) or a<0 or not 0<=b<=a:I.append(issue("invalid_residual_accounting",None))
    return I
def evidence_attr(ev,key,default=None):
    vals=[q.get("metrics",{}).get(key) for q in ev if key in q.get("metrics",{})]
    return vals[0] if len(vals)==1 or (vals and all(v==vals[0] for v in vals)) else default
def specialist(plan,kind):
    reg=registry(plan);issues=[];proposals=[]
    for c in plan["candidates"]:
        if c.get("kind")!=kind:continue
        e=evidence(c,reg);cid=c["id"];reasons=[]
        # Explicit source-backed data supplied by extractor or independent
        # verifier. A neural prediction score never replaces visible evidence.
        if not e or not any(observed_kind(q,kind) for q in e):reasons.append("source_symbol_not_verified")
        if kind=="wall":
            t=evidence_attr(e,"thickness_m");support=evidence_attr(e,"source_coverage")
            if not isinstance(t,(int,float)) or not .075<=t<=.425:reasons.append("wall_thickness_unverified")
            if not isinstance(support,(int,float)) or support<.70:reasons.append("wall_ink_unverified")
        if kind=="window":
            jamb=evidence_attr(e,"opposing_jambs");rails=evidence_attr(e,"supported_rails");coverage=evidence_attr(e,"window_precision")
            if jamb is not True or not isinstance(rails,int) or rails<3:reasons.append("glazing_symbol_unverified")
            if not isinstance(coverage,(int,float)) or coverage<.90:reasons.append("independent_window_support_low")
        if kind=="door":
            r=evidence_attr(e,"radius_m");arc=evidence_attr(e,"arc_support");leaf=evidence_attr(e,"leaf_support");jamb=evidence_attr(e,"opposing_jambs")
            if jamb is not True or not isinstance(r,(int,float)) or not .55<=r<=1.25:reasons.append("door_jamb_radius_unverified")
            if not isinstance(arc,(int,float)) or not isinstance(leaf,(int,float)) or min(arc,leaf)<.92:reasons.append("independent_arc_leaf_support_low")
        for reason in reasons:issues.append(issue(reason,cid,"warning","Keep original evidence; semantic interpretation not independently verified."))
        if reasons:proposals.append(proposal(c,"review",";".join(reasons)))
    return result(kind,issues,proposals)
def audit_walls(plan):return specialist(plan,"wall")
def audit_doors(plan):return specialist(plan,"door")
def audit_windows(plan):return specialist(plan,"window")
def audit_fixture_context(plan):
    # Independently recompute room-source binding, not reuse fixture expert's
    # issue list or model score. Room type is a warning, never object identity.
    registry0=registry(plan);rooms={r.get("id"):r for r in plan.get("rooms",[])}
    I=[]
    for c in plan["candidates"]:
        k=canonical(c.get("kind"));room=rooms.get(c.get("room_id"))
        if k not in BATH|COOK:continue
        if room is None:
            I.append(issue("fixture_room_unverified",c["id"],"warning","Room association lacks original evidence."));continue
        room_kind=canonical(room.get("kind"));b=room.get("bounds");cb=c.get("bounds")
        bound=finite_bounds(b) and finite_bounds(cb) and cb[0]>=b[0]-.03 and cb[1]>=b[1]-.03 and cb[2]<=b[2]+.03 and cb[3]<=b[3]+.03
        source=(room.get("source_evidence",{}).get("observed") is True and any(q.get("source_id")==plan["source_id"] and q.get("type") in {"source_room_label","source_room_type","source_label"} and canonical(q.get("kind"))==room_kind and q.get("room_id")==room.get("id") for q in evidence(room,registry0)))
        if not bound or not source:
            I.append(issue("fixture_room_unverified",c["id"],"warning","Room metric bounds or literal source label unverified."))
        if (k in BATH and room_kind in {"kitchen","cocina"}) or (k in COOK and room_kind in {"bathroom","bath","bano","toilette"}):
            if source:I.append(issue("fixture_room_context_conflict",c["id"],"warning","Source room association unusual; verify symbol and original geometry."))
    return I
def independent_review(plan):
    # Independent exact registry/invariant audit is always run, not dependent
    # on any expert's proposal. It computes source warnings plus fixed role
    # checks anew; model weights cannot waive them.
    I=audit_source(plan)
    for expert in (audit_walls,audit_doors,audit_windows):I.extend(expert(plan)["issues"])
    I.extend(audit_fixture_context(plan))
    return I
def score(plan,issues):
    states={q["id"]:q["status"] for q in plan["candidates"]}
    active=[i for i in issues if i.get("candidate_id") is None or states.get(i.get("candidate_id"))!="review"]
    return (sum(i["severity"]=="error" for i in active),sum(i["severity"]=="warning" for i in active),sum(v=="review" for v in states.values()))
def run_experts(plan,experts):
    found=[]
    for expert in experts:
        v=expert(copy.deepcopy(plan))
        if not isinstance(v,dict) or not isinstance(v.get("expert"),str) or not isinstance(v.get("issues"),list) or not isinstance(v.get("proposals"),list):raise ValueError("invalid expert contract")
        found.append(v)
    return found
def apply_proposals(plan,results):
    p=copy.deepcopy(plan);reg=registry(p);byid={q["id"]:q for q in p["candidates"]};offers=defaultdict(list);decisions=[]
    for r in results:
        for q in r["proposals"]:
            offers[q.get("candidate_id")].append((r["expert"],q))
    for cid,choices in sorted(offers.items(),key=lambda z:str(z[0])):
        c=byid.get(cid)
        if not c:
            decisions.append({"candidate_id":cid,"decision":"rejected","reason":"cannot create new geometry"});continue
        valid=[]
        for name,q in choices:
            action=q.get("action");ids=set(ref_id(x) for x in q.get("evidence_refs",[]))
            if action not in {"review","reject","reclassify"}:
                decisions.append({"candidate_id":cid,"expert":name,"decision":"rejected","reason":"invalid mutation"});continue
            if not ids.issubset(set(refs(c))):
                decisions.append({"candidate_id":cid,"expert":name,"decision":"rejected","reason":"proposal adds unobserved reference"});continue
            if action=="reclassify":
                kind=q.get("kind");ev=[reg[i] for i in ids if i in reg and reg[i].get("observed") is True and reg[i].get("source_id")==p["source_id"]]
                support=[o for o in ev if observed_kind(o,kind)]
                origins={o.get("origin") for o in support if isinstance(o.get("origin"),str) and o.get("origin")}
                if canonical(kind) not in KINDS or len(origins)<2:
                    decisions.append({"candidate_id":cid,"expert":name,"decision":"rejected","reason":"new semantic class lacks two independently registered source observations"});continue
            valid.append((name,q))
        if not valid:continue
        kinds={q.get("kind") for _,q in valid if q["action"]=="reclassify"}
        # Rejection never erases original ink/object. Conflicts are sent to
        # review instead of blindly choosing the highest model probability.
        if len(kinds)>1 or any(q["action"] in {"review","reject"} for _,q in valid):
            c["status"]="review";reason="review/uncertain/conflict; geometry retained";decision="review"
        elif kinds and c["kind"]!=next(iter(kinds)):
            c["kind"]=next(iter(kinds));c["status"]="proposal";reason="source-backed alternate classification; not certified";decision="reclassify"
        else:reason="no effective change";decision="unchanged"
        decisions.append({"candidate_id":cid,"decision":decision,"reason":reason,"experts":[n for n,_ in valid]})
    return p,decisions
def coordinate(plan,experts=None,reviewer=independent_review,max_rounds=MAX_ROUNDS):
    if plan.get("unit")!="m" or not isinstance(plan.get("source_id"),str):raise ValueError("verified metre calibration and source_id required")
    if not isinstance(max_rounds,int) or not 1<=max_rounds<=MAX_ROUNDS:raise ValueError("bounded recursive passes")
    if not isinstance(plan.get("candidates"),list):raise ValueError("candidates required")
    # Reject non-finite, unserializable input before processing.
    fixed=source_signature(plan);p=copy.deepcopy(plan)
    experts=list(experts) if experts is not None else [audit_walls,audit_doors,audit_windows,audit_fixtures]
    journal=[];seen={sha(p)};stop="max_rounds"
    for step in range(1,max_rounds+1):
        reports=run_experts(p,experts)
        # Source audit and independent reviewer always run on both models.
        def measure(q):
            I=audit_source(q)+reviewer(copy.deepcopy(q))
            # Deduplicate structured identical issues; retain expert issues
            # as diagnostics, not a self-certified grading signal.
            return list({stable(i):i for i in I}.values())
        before=measure(p);old=score(p,before)
        candidate,decisions=apply_proposals(p,reports)
        if source_signature(candidate)!=fixed:raise RuntimeError("source geometry/evidence/residual mutated")
        after=measure(candidate);new=score(candidate,after);fingerprint=sha(candidate)
        accepted=new<old and fingerprint not in seen
        journal.append({"pass":step,"beforeScore":old,"afterScore":new,"accepted":accepted,"experts":reports,"decisions":decisions,"independentBefore":before,"independentAfter":after,"sourceSHA256":fixed,"proposedSHA256":fingerprint})
        if not accepted:
            stop="cycle_or_no_change" if fingerprint in seen else "no_independent_improvement";break
        p=candidate;seen.add(fingerprint)
    return {"status":"review_required","plan":p,"stop":stop,"journal":journal,"sourceSHA256":fixed,"sourceUnchanged":source_signature(p)==fixed,"automaticGeometryChanges":0,"residualUnchanged":p.get("residual_ink_pixels")==plan.get("residual_ink_pixels")}
