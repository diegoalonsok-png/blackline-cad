"""Replay two exact NOT APPROVED stock raster hypotheses and recursive Foreman.

Only minimal source-bound research candidate geometry is stored. Original JPG
hash, pixel calibration (recovered from exact v1 artifact), counts and residual
are verified; the full DXF and all source contrast are regenerated on each run.
No expiring workflow artifact or neural checkpoint is needed for this replay.
"""
from pathlib import Path
import argparse,json,subprocess,tempfile
from PIL import Image
from coordinator import coordinate
ROOT=Path(__file__).resolve().parents[2]
def run(out):
    out.mkdir(parents=True,exist_ok=True);data=json.loads(Path(__file__).with_name("stock_replay_fixtures.json").read_text());summaries=[]
    for q in data["fixtures"]:
        split=q["split"];jpg=ROOT/"assets/arq-tipologias/v1"/(q["id"]+".jpg")
        with tempfile.TemporaryDirectory() as d:
            raw=Path(d)/"source.rgba";fixture=Path(d)/"fixture.json";fixture.write_text(json.dumps(q))
            with Image.open(jpg) as image:
                rgba=image.convert("RGBA");w,h=rgba.size;raw.write_bytes(rgba.tobytes())
            plan=json.loads(subprocess.check_output(["node",str(Path(__file__).with_name("stock_ledger_bridge.cjs")),str(jpg),str(raw),str(w),str(h),str(fixture)],cwd=ROOT,timeout=120))
        result=coordinate(plan)
        assert result["sourceUnchanged"] and result["residualUnchanged"] and result["automaticGeometryChanges"]==0
        assert plan["calibrationVerifiedByExactWallReconstruction"]
        assert any(c["kind"]=="door" and c["status"]=="review" for c in result["plan"]["candidates"])
        assert {c["id"] for c in plan["candidates"]}=={c["id"] for c in result["plan"]["candidates"]}
        assert all(c["geometry"]==d["geometry"] for c,d in zip(plan["candidates"],result["plan"]["candidates"]))
        experts={v["expert"] for j in result["journal"] for v in j["experts"]}
        summary={"id":q["id"],"split":split,"source":plan["source_id"],"calibrationMetresPerPixel":plan["calibrationMetresPerPixel"],"candidates":len(plan["candidates"]),"walls":sum(c["kind"]=="wall" for c in plan["candidates"]),"windows":sum(c["kind"]=="window" for c in plan["candidates"]),"doors":sum(c["kind"]=="door" for c in plan["candidates"]),"doorsReview":sum(c["kind"]=="door" and c["status"]=="review" for c in result["plan"]["candidates"]),"fixturesDetected":0,"passes":len(result["journal"]),"acceptedPasses":sum(j["accepted"] for j in result["journal"]),"sourceInk":plan["source_ink_pixels"],"residualInkUnchanged":plan["residual_ink_pixels"],"experts":sorted(experts),"stop":result["stop"],"published":False}
        for k in ("walls","windows","doors","sourceInk","residualInkUnchanged"):assert summary[k]==q["counts"][k]
        print("REAL STOCK FOREMAN JOURNAL",json.dumps(summary),flush=True)
        (out/(q["id"]+"-journal.json")).write_text(json.dumps(result,indent=2));summaries.append(summary)
    (out/"summary.json").write_text(json.dumps(summaries,indent=2))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--out",type=Path,required=True);z=a.parse_args();run(z.out)
