"""Tests of explicit source evidence and safe fixture ontology; not image-model accuracy."""
import copy
import json
from pathlib import Path
import unittest
from fixture_expert import audit_fixtures

SOURCE = "synthetic-fixture-test:plan"
def evidence(refs, observed=True, confidence=.95):
    return {"observed":observed,"refs":refs,"confidence":confidence}
def make_plan():
    rooms=[{"id":"B","kind":"bathroom","bounds":[0,0,5,4],"source_evidence":evidence(["room-b"])},
           {"id":"K","kind":"kitchen","bounds":[6,0,11,4],"source_evidence":evidence(["room-k"])},
           {"id":"T","kind":"toilette","bounds":[12,0,15,4],"source_evidence":evidence(["room-t"])}]
    obs=[{"id":"room-b","kind":"bathroom","type":"source_room_label","room_id":"B","source_id":SOURCE,"observed":True},
         {"id":"room-k","kind":"kitchen","type":"source_room_label","room_id":"K","source_id":SOURCE,"observed":True},
         {"id":"room-t","kind":"toilette","type":"source_room_label","room_id":"T","source_id":SOURCE,"observed":True}]
    return {"source_id":SOURCE,"unit":"m","rooms":rooms,"candidates":[],"observations":obs}
def add(p,cid,kind,room_id,bounds,source_kinds=(),status="observed",observed=True):
    refs=[]
    for index,(k,typ) in enumerate(source_kinds):
        oid=cid+"-obs-"+str(index);refs.append(oid)
        p["observations"].append({"id":oid,"source_id":p["source_id"],"observed":True,"kind":k,"type":typ,"candidate_id":cid,"bounds":bounds,
                                  "origin":"literal-source" if typ=="source_label" else "independent-visual-inspection"})
    p["candidates"].append({"id":cid,"kind":kind,"geometry":{"type":"rect","bounds":bounds},"bounds":bounds,"room_id":room_id,"source_evidence":evidence(refs,observed),"status":status})
    return p["candidates"][-1]
def source_pair(k):
    return [(k,"source_label"),(k,"source_symbol")]
def actions(out,cid):
    return [p for p in out["proposals"] if p["candidate_id"]==cid]

class FixtureEvidence(unittest.TestCase):
    def test_supported_corrections_and_unsupported_objects_remain_review(self):
        p=make_plan()
        add(p,"wrong_1","sofa","B",[.2,.2,2.0,1.0],source_pair("tub"))
        add(p,"wrong_2","kitchen","B",[3,.3,3.55,.95],source_pair("bidet"))
        add(p,"wrong_3","table","B",[.2,2.8,1.2,3.3],source_pair("basin"))
        add(p,"wrong_4","wc","K",[7,.2,7.8,.75],source_pair("kitchen_sink"))
        add(p,"fake_oven","oven","B",[3,2,3.8,2.6],(),status="proposal",observed=False)
        add(p,"fake_fridge","fridge","B",[4,.2,4.7,.95],())
        add(p,"actual_wc","wc","K",[8,1,8.4,1.7],source_pair("wc"))
        add(p,"wrong_size","sofa","B",[.1,1.1,.5,1.5],source_pair("tub"))
        add(p,"watercloset","wc","T",[12.2,.3,12.6,.95],[("wc","source_label")])
        add(p,"other_wall","wall","B",[0,0,5,.2],(),status="observed")
        before=copy.deepcopy(p);out=audit_fixtures(p)
        self.assertEqual(p,before);self.assertEqual(out,audit_fixtures(p))
        for cid,expected in [("wrong_1","tub"),("wrong_2","bidet"),("wrong_3","basin"),("wrong_4","kitchen_sink")]:
            self.assertEqual([(a["action"],a.get("kind")) for a in actions(out,cid)],[("reclassify",expected)])
            self.assertEqual(len(actions(out,cid)[0]["evidence_refs"]),2)
        self.assertEqual(actions(out,"fake_oven")[0]["action"],"reject")
        for cid in ["fake_fridge","wrong_size","actual_wc"]:
            self.assertEqual(actions(out,cid)[0]["action"],"review")
        self.assertEqual(actions(out,"other_wall"),[])
        self.assertEqual(actions(out,"watercloset"),[])
        self.assertFalse(any(k in a for a in out["proposals"] for k in ("geometry","move","x","y","bounds")))

    def test_bidet_without_wc_is_local_warning_toilette_is_valid(self):
        p=make_plan()
        add(p,"bidet-b","bidet","B",[1,1,1.4,1.6],[("bidet","source_label")])
        add(p,"wc-t","wc","T",[12.2,1,12.6,1.7],[("wc","source_label")])
        add(p,"wc-unseen","wc","B",[2,1,2.4,1.7],(),status="proposal",observed=False)
        out=audit_fixtures(p)
        self.assertEqual([q["candidate_id"] for q in out["issues"] if q["code"]=="fixture_bidet_without_wc"],["bidet-b"])
        self.assertEqual(actions(out,"wc-t"),[])
        add(p,"wc-real","wc","B",[3,1,3.4,1.7],[("wc","source_label")])
        self.assertFalse(any(q["code"]=="fixture_bidet_without_wc" for q in audit_fixtures(p)["issues"]))

    def test_wrong_source_and_claimed_refs_cannot_create_semantic_object(self):
        p=make_plan()
        c=add(p,"spoof","sofa","B",[.3,.3,2,.95],source_pair("tub"))
        p["observations"][-1]["source_id"]="another-plan"
        c["source_evidence"]["refs"].append({"id":"forged","type":"source_symbol","kind":"tub","observed":True})
        add(p,"same-origin","sofa","B",[2,.9,3.8,1.6],source_pair("tub"))
        p["observations"][-1]["origin"]=p["observations"][-2]["origin"]
        add(p,"conflict","table","B",[.2,2,1.2,2.5],[("basin","source_label"),("tub","source_symbol")])
        add(p,"bad-binding","wc","K",[8,1,8.7,1.5],source_pair("kitchen_sink"))
        p["observations"][-1]["candidate_id"]="not-bad-binding"
        add(p,"origin-missing","sofa","B",[.3,3,2,3.8],source_pair("tub"))
        p["observations"][-1].pop("origin")
        out=audit_fixtures(p)
        self.assertFalse(any(q["action"]=="reclassify" for q in out["proposals"]))
        self.assertEqual(len(out["proposals"]),5)

    def test_mixed_or_unverified_room_no_guess(self):
        p=make_plan()
        add(p,"fake-bath","fixture","B",[.3,.3,2,.95],source_pair("tub"))
        p["rooms"][0]["source_evidence"]["refs"].append("mixed")
        p["observations"].append({"id":"mixed","source_id":SOURCE,"kind":"living","type":"source_room_label","room_id":"B","observed":True})
        out=audit_fixtures(p)
        self.assertEqual(actions(out,"fake-bath")[0]["action"],"review")
        p["unit"]="cm"
        out=audit_fixtures(p)
        self.assertEqual(out["issues"][0]["code"],"fixture_contract_invalid")
        self.assertEqual(out["proposals"],[])

    def test_real_repository_labelled_plan_control(self):
        # Source from our existing generated CAD corpus, not an imagined raster
        # interpretation. A single literal catalog name is enough to preserve a
        # previously labelled object, but never acts as independent visual evidence.
        path=Path(__file__).resolve().parents[1]/"calco"/"plantas_motor.jsonl"
        with path.open(encoding="utf-8") as data:
            first=json.loads(next(data))
        self.assertEqual(first["id"],"p000003")
        source="ml/calco/plantas_motor.jsonl#"+first["id"]
        p={"source_id":source,"unit":"m","rooms":[],"candidates":[],"observations":[]}
        def xywh(b):
            return [b[0],b[1],b[0]+b[2],b[1]+b[3]]
        for r in first["rooms"]:
            if r["kind"] not in {"bathroom","kitchen"}:continue
            oid="room:"+r["id"]
            p["rooms"].append({"id":r["id"],"kind":r["kind"],"bounds":xywh(r["clearBounds"]),"source_evidence":evidence([oid])})
            p["observations"].append({"id":oid,"source_id":source,"observed":True,"type":"source_room_type","kind":r["kind"],"room_id":r["id"]})
        known={"san-wc":"wc","san-bidet":"bidet","san-ducha":"shower","kq-heladera":"fridge","kq-bacha":"kitchen_sink"}
        for i,b in enumerate(first["blocks"]):
            if b["catalogId"] not in known:continue
            kind=known[b["catalogId"]]
            x,y=b["envelope"][:2]
            rid=next(r["id"] for r in p["rooms"] if r["bounds"][0]-.03<=x<=r["bounds"][2]+.03 and r["bounds"][1]-.03<=y<=r["bounds"][3]+.03)
            add(p,"block:"+str(i),kind,rid,xywh(b["envelope"]),[(kind,"source_block_name")])
        self.assertEqual(len(p["candidates"]),5)
        self.assertEqual(audit_fixtures(p),{"expert":"fixtures","issues":[],"proposals":[]})

if __name__=="__main__":
    unittest.main()
