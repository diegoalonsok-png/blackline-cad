"""Independently inspect the generated vector PDF, without using CAD2D3D's scale math."""
import json, math, pathlib, sys
import fitz
results=[]
for scale in (20,50,100):
    filename=pathlib.Path(f"cad-scale-1-{scale}.pdf")
    with fitz.open(filename) as doc:
        assert len(doc)==1, (filename,"page count")
        page=doc[0]
        assert abs(page.rect.width*25.4/72-420)<0.1, (filename,"A3 width")
        assert abs(page.rect.height*25.4/72-297)<0.1, (filename,"A3 height")
        expected=5000/scale
        lines=[]
        for drawing in page.get_drawings():
            for item in drawing["items"]:
                if item[0]=="l":
                    p,q=item[1:3]
                    if abs(p.y-q.y)<0.01:
                        lines.append(math.hypot(p.x-q.x,p.y-q.y)*25.4/72)
        assert lines, (filename,"no horizontal vector line")
        measured=min(lines,key=lambda x:abs(x-expected))
        error=abs(measured-expected)
        result={"scale":scale,"expected_mm":expected,"measured_mm":round(measured,6),"error_mm":round(error,6),"page_mm":[round(page.rect.width*25.4/72,3),round(page.rect.height*25.4/72,3)],"passed":error<=0.1}
        results.append(result)
        print(json.dumps(result))
pathlib.Path("cad-pdf-scale-verification.json").write_text(json.dumps(results,indent=2)+"\n")
sys.exit(0 if all(r["passed"] for r in results) else 1)
