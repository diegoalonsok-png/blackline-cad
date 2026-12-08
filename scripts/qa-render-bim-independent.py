import json, pathlib, hashlib, math, sys
from PIL import Image, ImageStat, ImageDraw, ImageOps
import ifcopenshell, ifcopenshell.geom, ifcopenshell.validate
root=pathlib.Path("qa-render-bim")
f=ifcopenshell.open(str(root/"house.ifc"))
assert f.schema=="IFC4", f.schema
expected={"IfcWall":8,"IfcDoor":1,"IfcWindow":5,"IfcOpeningElement":6,"IfcBuildingStorey":2,"IfcColumn":1}
counts={k:len(f.by_type(k)) for k in expected}
assert counts==expected,(counts,expected)
assert len(f.by_type("IfcRelVoidsElement"))==6
assert len(f.by_type("IfcRelFillsElement"))==6
from ifcopenshell.util.element import get_psets
wall=next(w for w in f.by_type("IfcWall") if w.Name=="South reference wall")
q=get_psets(wall,qtos_only=True).get("Qto_WallBaseQuantities",{})
assert math.isclose(q["NetVolume"],3.708,abs_tol=1e-6),q
curved=next(w for w in f.by_type("IfcWall") if w.Name=="Upper south wall")
cq=get_psets(curved,qtos_only=True).get("Qto_WallBaseQuantities",{})
curved_area=3*1.4*96*math.sin(2*math.pi/96)/8
assert math.isclose(cq["NetVolume"],(24-curved_area)*.2,abs_tol=1e-6),cq
void=curved.HasOpenings[0].RelatedOpeningElement
profile=void.Representation.Representations[0].Items[0].SweptArea
assert profile.is_a("IfcArbitraryClosedProfileDef"),profile.is_a()
settings=ifcopenshell.geom.settings()
from ifcopenshell.util.shape import get_volume
actual_volumes={}
for elem,expected_volume in [(wall,3.708),(curved,(24-curved_area)*.2)]:
    actual=get_volume(ifcopenshell.geom.create_shape(settings,elem).geometry)
    actual_volumes[elem.Name]={"mesh_volume_m3":actual,"expected_m3":expected_volume,"absolute_error_m3":abs(actual-expected_volume)}
    assert math.isclose(actual,expected_volume,abs_tol=1e-5),(elem.Name,actual,expected_volume)
errors=[]
for e in f.by_type("IfcElement"):
    if e.is_a("IfcOpeningElement"): continue
    try: ifcopenshell.geom.create_shape(settings,e)
    except Exception as exc: errors.append({"id":e.id(),"class":e.is_a(),"error":str(exc)})
logger=ifcopenshell.validate.json_logger()
ifcopenshell.validate.validate(f,logger)
schema_errors=[x for x in logger.statements if x.get("level")=="error"]
renders=[]
for name in ["daylight","overcast","warm","blue-hour","graphite","watercolor"]:
    p=root/(name+".png")
    with Image.open(p) as im:
        im=im.convert("RGB")
        stat=ImageStat.Stat(im)
        assert min(im.size)>=100
        assert max(stat.stddev)>5, (name,"flat image")
        renders.append({"name":name,"pixels":list(im.size),"channelStdDev":stat.stddev,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()})
assert len({r["sha256"] for r in renders})==6
# Actual exported renders for human visual assessment; no generated placeholders.
sheet=Image.new("RGB",(1600,1050),"#eeeeee")
draw=ImageDraw.Draw(sheet)
for i,r in enumerate(renders):
    x=20+(i%2)*790; y=20+(i//2)*345
    with Image.open(root/(r["name"]+".png")) as im:
        thumb=ImageOps.contain(im.convert("RGB"),(770,305))
        sheet.paste(thumb,(x+(770-thumb.width)//2,y+28+(305-thumb.height)//2))
    draw.text((x,y+4),r["name"]+"  |  "+str(r["pixels"][0])+" x "+str(r["pixels"][1]),fill="#222222")
sheet.save(root/"render-contact-sheet.png")
report={"meshVolumes":actual_volumes,"schema":f.schema,"counts":counts,"referenceWall":q,"curvedWall":cq,"geometryErrors":errors,"schemaErrors":len(schema_errors),"renders":renders,"limitations":"Image statistics detect blank/duplicate output, not visual quality or photorealism. Manual visual assessment required."}
(root/"independent-report.json").write_text(json.dumps(report,indent=2,default=str))
print(json.dumps(report,default=str))
assert not errors,errors
assert not schema_errors, schema_errors[:3]
