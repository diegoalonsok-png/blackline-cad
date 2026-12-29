"""Apply recursive coordinator to actual NOT APPROVED research DXF artifacts.
Input report is the exact v1 compiled artifact from run 52417782133.
No truth labels used by the coordinator, no source geometry changed.
"""
from pathlib import Path
import argparse,json,subprocess,tempfile
from PIL import Image
from coordinator import coordinate
ROOT=Path(__file__).resolve().parents[2]
def run(artifact,out):
    out.mkdir(parents=True,exist_ok=True);report=json.loads((artifact/"report.json").read_text());results=[]
    # Fixed, distinct actual stock examples with source wall, window and
    # learned door candidate blocks. No use of DXF truth to choose labels.
    for split in ("validation","holdout"):
        q=next((x for x in sorted(report["compiled"],key=lambda x:x["id"]) if x["split"]==split and x["proposalDoors"]>0 and x["baseline"]["windowLines"]>0 and not x["diagnosticNotSelected"]),None)
        if not q:raise ValueError("missing source-contrast research control "+split)
        jpg=ROOT/"assets/arq-tipologias/v1"/(q["id"]+".jpg")
        dxf=artifact/"drawings"/(q["id"]+"-proposal-NOT-APPROVED.dxf")
        with tempfile.TemporaryDirectory() as d:
            raw=Path(d)/"source.rgba"
            with Image.open(jpg) as image:
                rgba=image.convert("RGBA");w,h=rgba.size;raw.write_bytes(rgba.tobytes())
            plan=json.loads(subprocess.check_output(["node",str(Path(__file__).with_name("stock_ledger_bridge.cjs")),str(jpg),str(raw),str(w),str(h),str(dxf)],cwd=ROOT,timeout=120))
        result=coordinate(plan)
        assert result["sourceUnchanged"] and result["residualUnchanged"] and result["automaticGeometryChanges"]==0
        assert plan["calibrationVerifiedByExactWallReconstruction"]
        assert any(c["kind"]=="door" and c["status"]=="review" for c in result["plan"]["candidates"])
        assert {c["id"] for c in plan["candidates"]}=={c["id"] for c in result["plan"]["candidates"]}
        assert all(c["geometry"]==d["geometry"] for c,d in zip(plan["candidates"],result["plan"]["candidates"]))
        experts={v["expert"] for j in result["journal"] for v in j["experts"]}
        summary={"id":q["id"],"split":split,"source":plan["source_id"],"calibrationMetresPerPixel":plan["calibrationMetresPerPixel"],"candidates":len(plan["candidates"]),"walls":sum(c["kind"]=="wall" for c in plan["candidates"]),"windows":sum(c["kind"]=="window" for c in plan["candidates"]),"doors":sum(c["kind"]=="door" for c in plan["candidates"]),"doorsReview":sum(c["kind"]=="door" and c["status"]=="review" for c in result["plan"]["candidates"]),"fixturesDetected":0,"passes":len(result["journal"]),"acceptedPasses":sum(j["accepted"] for j in result["journal"]),"sourceInk":plan["source_ink_pixels"],"residualInkUnchanged":plan["residual_ink_pixels"],"experts":sorted(experts),"stop":result["stop"],"published":False}
        print("REAL STOCK FOREMAN JOURNAL",json.dumps(summary),flush=True)
        print("STOCK REPLAY FIXTURE",json.dumps({"id":q["id"],"split":split,"source":plan["source_id"],"calibrationMetresPerPixel":plan["calibrationMetresPerPixel"],"raster":[w,h],"counts":{k:summary[k] for k in ("walls","windows","doors","sourceInk","residualInkUnchanged")},"doorGeometry":[c["geometry"] for c in plan["candidates"] if c["kind"]=="door"]}),flush=True)
        (out/(q["id"]+"-journal.json")).write_text(json.dumps(result,indent=2))
        results.append(summary)
    (out/"summary.json").write_text(json.dumps(results,indent=2))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("artifact",type=Path);a.add_argument("--out",type=Path,required=True);z=a.parse_args();run(z.artifact,z.out)
