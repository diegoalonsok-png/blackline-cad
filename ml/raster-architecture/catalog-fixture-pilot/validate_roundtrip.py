"""Audit roundtrip against catalogue definitions, insert transform/layers and exploded CAD geometry."""
import argparse, pathlib, json, collections, math
import ezdxf
from ezdxf import bbox, path
from catalog_fixture_pilot import load_catalog,define

def rnd(v):return round(float(v),7)
def vec(v):return tuple(rnd(x) for x in v)
def entity_sig(e):
 t=e.dxftype();d=e.dxf
 if t=='LINE':return (t,tuple(sorted([vec(d.start),vec(d.end)])))
 if t=='CIRCLE':return(t,vec(d.center),rnd(d.radius))
 if t=='ELLIPSE':return(t,vec(d.center),vec(d.major_axis),rnd(d.ratio),rnd(d.start_param),rnd(d.end_param))
 if t=='LWPOLYLINE':return(t,e.closed,tuple(tuple(rnd(x) for x in p) for p in e.get_points('xyb')))
 raise ValueError(t)
def block_sig(d,n):return sorted(entity_sig(e) for e in d.blocks[n])
def inserts(d):return sorted((e.dxf.name,e.dxf.layer,vec(e.dxf.insert),rnd(e.dxf.rotation),rnd(e.dxf.xscale),rnd(e.dxf.yscale)) for e in d.modelspace().query('INSERT'))
def matrix_bounds(d):
 out=[]
 for e in d.modelspace().query('INSERT'):
  b=bbox.extents(e.virtual_entities());out.append((e.dxf.name,e.dxf.layer,vec(b.extmin),vec(b.extmax)))
 return sorted(out)
def main(root,out):
 blocks=load_catalog(root);original=ezdxf.new();names={define(original,b):b for b in blocks};reports=[]
 for p in sorted(out.glob('*-proposal-NOT-APPROVED.dxf')):
  a=ezdxf.readfile(p);b=ezdxf.readfile(p.with_name(p.stem+'-roundtrip.dxf'));assert a.units==b.units==6
  assert inserts(a)==inserts(b),(p,'insert properties');assert matrix_bounds(a)==matrix_bounds(b),(p,'exploded extents')
  for n in {q[0] for q in inserts(a)}:assert block_sig(a,n)==block_sig(b,n)==block_sig(original,n),(p,n,'catalogue native primitive equality')
  aa=a.audit();ab=b.audit();assert not aa.errors and not ab.errors,(p,aa.errors,ab.errors)
  reports.append({'file':p.name,'inserts':len(inserts(a)),'original_block_geometry_equal':True,'transform_equal':True,'exploded_bounds_equal':True,'units':6,'audit_errors':0,'audit_fixes':len(aa.fixes)+len(ab.fixes)})
 print(json.dumps(reports,indent=2));(out/'roundtrip-validation.json').write_text(json.dumps(reports,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();main(a.repo,a.out)
