"""Compare actual inserted geometry (corrected for rotation) against its design sizes."""
from collections import defaultdict
import json
import ezdxf
from ezdxf import bbox
from collection import OUT, ITEMS
from plans import PENS

sizes={'QUEEN':(1.6,2),'SINGLE':(.9,2),'INODORO':(.40,.7),'BIDET':(.36,.56),
       'VANITORY':(.9,.5),'DUCHA':(.9,.9),'HELADERA':(.7,.673),'MESA_4':(1.3,1.69),
       'MESA_6':(2.44,1.74),'BACHA_DOBLE':(.84,.48),'ANAFE_INDUCCION':(.6,.5),
       'TV':(1.5,.3),'MESA_LUZ':(.46,.44),'SOFA_2':(1.7,.92),'SOFA_3':(2.3,.92),
       'ESCRITORIO':(1.4,1.13),'LAVARROPAS':(.60,.62)}
sizes.update({'PATIO_'+code.upper():(w,d) for code,_,_,_,w,d,_,_ in ITEMS})


def nominal(name):
    key=name[3:]
    if key.startswith(('SLIDER_','WINDOW_')):return tuple(float(n)/1000 for n in key.split('_')[1:])
    if key.startswith('DOOR_'):
        w,t=[float(n)/1000 for n in key.split('_')[1:3]]
        return (w,w+t-.07)
    if key.startswith(('PLACARD_','MESADA_')):return (float(key.split('_')[1])/100,.60)
    return sizes[key]


def audit():
    seen={}
    for item in json.loads((OUT/'plans.json').read_text()):
        key=item['id']
        doc=ezdxf.readfile(OUT/(key+'.dxf'))
        checks=doc.audit()
        assert not checks.errors and not checks.fixes and doc.units==6
        for name,(color,weight) in PENS.items():
            assert doc.layers.get(name).dxf.lineweight==weight
        for entity in doc.modelspace().query('INSERT'):
            name=entity.dxf.name
            bounds=bbox.extents([entity]).size
            rotation=entity.dxf.rotation
            w,d=nominal(name)
            width,depth=(bounds.y,bounds.x) if rotation%180==90 else (bounds.x,bounds.y)
            assert abs(w-width)<.002 and abs(d-depth)<.002,(name,w,d,width,depth)
            assert entity.dxf.xscale==entity.dxf.yscale==1
            rec=seen.setdefault(name,{'design_m':[round(w,5),round(d,5)],'measured_m':[round(width,5),round(depth,5)],'layer':entity.dxf.layer,'instances':defaultdict(int)})
            rec['instances'][key]+=1
    print(sum(sum(info['instances'].values()) for info in seen.values()),'references checked')
    (OUT/'audit.json').write_text(json.dumps(seen,indent=2,sort_keys=True)+'\n')


if __name__=='__main__':audit()
