"""Second-pass source-class proposal verification of native DK block and anisotropic INSERT; not semantic approval."""
import pathlib,argparse,json,ezdxf
from validate_roundtrip import entity_sig,inserts,matrix_bounds,vec,rnd
from semantic_variant_pilot import define_dk

def sig(e):
 if e.dxftype()=='ARC':d=e.dxf;return('ARC',vec(d.center),rnd(d.radius),rnd(d.start_angle),rnd(d.end_angle))
 return entity_sig(e)
def bs(d,n):return sorted(sig(e) for e in d.blocks[n])
def main(root,out):
 original=ezdxf.new();name=define_dk(original,root);report=[]
 for p in sorted(out.glob('*-proposal-NOT-APPROVED.dxf')):
  a=ezdxf.readfile(p);b=ezdxf.readfile(p.with_name(p.stem+'-roundtrip.dxf'));assert a.units==b.units==6;assert inserts(a)==inserts(b),(p,'transform mismatch');assert matrix_bounds(a)==matrix_bounds(b),(p,'exploded bbox differs')
  for n in {r[0] for r in inserts(a)}:assert n==name and bs(a,n)==bs(b,n)==bs(original,n),(p,'native DK geometry differs')
  aa=a.audit();ab=b.audit();assert not aa.errors and not ab.errors
  report.append({'file':p.name,'insertions':len(inserts(a)),'units':6,'catalogue_native_primitives_equal':True,'position_rotation_anisotropic_scale_and_layers_equal':True,'exploded_bounds_equal':True,'audit_errors':len(aa.errors)+len(ab.errors),'audit_fixes':len(aa.fixes)+len(ab.fixes)})
 print(json.dumps(report,indent=2));(out/'variant-roundtrip-validation.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':
 c=argparse.ArgumentParser();c.add_argument('--repo',required=True,type=pathlib.Path);c.add_argument('--out',required=True,type=pathlib.Path);a=c.parse_args();main(a.repo,a.out)
