"""Audita la biblioteca de detalles: DXF publicado contra el que vuelve del DWG (lo deja build-detail-library.mjs en /tmp)."""
import json,hashlib,pathlib,ezdxf
D=pathlib.Path(__file__).resolve().parent.parent/'axo/detail-library'
J=json.loads((D/'validation.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):
    d=ezdxf.readfile(p);a=d.audit();b=[x for x in d.blocks if not x.name.startswith('*')]
    lines=sorted((e.dxf.layer,*(round(v,6) for v in (*e.dxf.start,*e.dxf.end))) for x in [d.modelspace(),*b] for e in x if e.dxftype()=='LINE')
    return d,a,b,lines,{l.dxf.name:l.dxf.lineweight for l in d.layers if l.dxf.name not in('0','Defpoints')}
for f in J['files']:
    k=f['file'][:-4];d,a,b,l,w=read(D/(k+'.dxf'));d2,a2,b2,l2,w2=read('/tmp/detail-'+k+'.dxf')
    f.update(block_entities=sum(len(x) for x in b),roundtrip_lines_equal=l==l2 and len(l)>0,roundtrip_layer_lineweights_equal=all(w2.get(n)==v for n,v in w.items()),dxfaudit_errors=len(a.errors)+len(a2.errors),dxfaudit_fixes=len(a.fixes)+len(a2.fixes),dwg_sha256=sha(D/(k+'.dwg')),dxf_sha256=sha(D/(k+'.dxf')))
    print(k,len(l),f['roundtrip_lines_equal'],f['roundtrip_layer_lineweights_equal'],f['dxfaudit_errors'],f['dxfaudit_fixes'],d.units,d2.units)
(D/'validation.json').write_text(json.dumps(J,indent=2,ensure_ascii=False)+'\n')
