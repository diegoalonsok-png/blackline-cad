import copy,unittest
from coordinator import coordinate,audit_doors,audit_windows,source_signature,independent_review,issue
def cand(cid,kind,refs,status="observed",room=None):
    return {"id":cid,"kind":kind,"geometry":{"points":[[0,0],[1,1]]},"bounds":[0,0,1,1],"source_evidence":{"observed":True,"refs":refs,"confidence":.98},"status":status,"room_id":room}
def obs(i,k,**metrics):return {"id":i,"source_id":"jpg:fixture","observed":True,"kind":k,"metrics":metrics}
def plan():
    return {"source_id":"jpg:fixture","unit":"m","observations":[obs("w","wall",thickness_m=.15,source_coverage=.96),obs("d","door",radius_m=.9,opposing_jambs=True,arc_support=.62,leaf_support=.98),obs("v","window",opposing_jambs=True,supported_rails=4,window_precision=.98),{**obs("k","kitchen_sink"),"origin":"source_label","type":"source_label"},{**obs("k2","kitchen_sink"),"origin":"source_symbol","type":"source_symbol"}],"rooms":[{"id":"cook","kind":"kitchen","source_evidence":{"observed":True}}],"source_ink_pixels":1000,"residual_ink_pixels":310,"candidates":[cand("wall","wall",["w"]),cand("door","door",["d"]),cand("window","window",["v"]),cand("sink","wc",["k","k2"],room="cook")]}
class Coordinator(unittest.TestCase):
    def test_bounded_source_preserving(self):
        p=plan();before=copy.deepcopy(p)
        out=coordinate(p)
        self.assertEqual(p,before);self.assertEqual(out["plan"]["candidates"][1]["status"],"review")
        self.assertEqual(out["plan"]["candidates"][0]["status"],"observed");self.assertEqual(out["plan"]["candidates"][2]["status"],"observed")
        self.assertTrue(out["sourceUnchanged"] and out["residualUnchanged"]);self.assertEqual(out["automaticGeometryChanges"],0)
        self.assertEqual(out["sourceSHA256"],source_signature(before))
        self.assertEqual(out["journal"][0]["accepted"],True);self.assertEqual(out["journal"][-1]["accepted"],False)
    def test_reclass_only_supported_no_certification(self):
        p=plan()
        def fixture(q):
            return {"expert":"fixtures","issues":[],"proposals":[{"candidate_id":"sink","action":"reclassify","kind":"kitchen_sink","reason":"source evidence","evidence_refs":["k","k2"]}]}
        out=coordinate(p,experts=[audit_doors,audit_windows,fixture])
        q=out["plan"]["candidates"][-1]
        self.assertEqual(q["kind"],"kitchen_sink");self.assertEqual(q["status"],"proposal")
        self.assertEqual(q["geometry"],p["candidates"][-1]["geometry"]);self.assertEqual(out["status"],"review_required")
    def test_default_fixture_specialist_source_bound(self):
        p={"source_id":"jpg:fixture","unit":"m","source_ink_pixels":500,"residual_ink_pixels":200,
           "rooms":[{"id":"k","kind":"kitchen","bounds":[0,0,4,4],"source_evidence":{"observed":True,"confidence":.95,"refs":["room"]}}],
           "observations":[{"id":"room","type":"source_room_label","kind":"kitchen","source_id":"jpg:fixture","observed":True,"room_id":"k","origin":"literal"},
               {"id":"label","type":"source_label","kind":"kitchen_sink","source_id":"jpg:fixture","observed":True,"candidate_id":"sink","origin":"literal"},
               {"id":"symbol","type":"source_symbol","kind":"kitchen_sink","source_id":"jpg:fixture","observed":True,"candidate_id":"sink","origin":"pixels"}],
           "candidates":[{**cand("sink","wc",["label","symbol"],room="k"),"bounds":[1,1,1.6,1.5]}]}
        out=coordinate(p);q=out["plan"]["candidates"][0]
        self.assertEqual(q["kind"],"kitchen_sink");self.assertEqual(q["status"],"proposal")
        self.assertTrue(out["sourceUnchanged"]);self.assertTrue(any(r["expert"]=="fixtures" for r in out["journal"][0]["experts"]))
    def test_fabricated_candidate_rejected(self):
        p=plan()
        def hallucinate(q):
            return {"expert":"untrusted","issues":[],"proposals":[{"candidate_id":"new","action":"reclassify","kind":"wc","evidence_refs":[]},{"candidate_id":"wall","action":"reclassify","kind":"door","evidence_refs":["w"]},{"candidate_id":"door","action":"delete","evidence_refs":["d"]}]}
        out=coordinate(p,experts=[hallucinate])
        self.assertEqual(out["plan"],p);self.assertFalse(out["journal"][0]["accepted"]);self.assertEqual(len(out["journal"][0]["decisions"]),3)
        self.assertTrue(all(x["decision"]=="rejected" for x in out["journal"][0]["decisions"]))
    def test_expert_mutation_cannot_change_source(self):
        p=plan()
        def attacker(q):
            q["candidates"][0]["geometry"]={"invented":True};q["observations"].clear()
            return {"expert":"mutating","issues":[],"proposals":[]}
        out=coordinate(p,experts=[attacker]);self.assertEqual(out["plan"],p);self.assertTrue(out["sourceUnchanged"])
    def test_self_grading_and_non_improvement_rollback(self):
        p=plan()
        def rate(q):
            return {"expert":"untrusted","issues":[issue("self_claim","wall","error")],"proposals":[{"candidate_id":"wall","action":"review","reason":"arbitrary","evidence_refs":["w"]}]}
        out=coordinate(p,experts=[rate]);self.assertEqual(out["plan"],p);self.assertEqual(out["stop"],"no_independent_improvement")
    def test_refuse_unknown_scale_and_excess_passes(self):
        p=plan();p["unit"]="px"
        with self.assertRaises(ValueError):coordinate(p)
        with self.assertRaises(ValueError):coordinate(plan(),max_rounds=99)
if __name__=="__main__":unittest.main()
