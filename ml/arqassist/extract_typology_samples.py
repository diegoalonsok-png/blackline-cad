"""Read selected native plans without modifying the catalogue.

A frozen selection makes the first pilot reproducible; only the a-variant of each
chosen program/scheme/area is used. This is a room-rectangle and room-count
screen, not a complete CAD, furniture, access or regulatory audit.
"""
import argparse, json, math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]/'assets/arq-tipologias/v1'
CODES="""T-M-025a T-M-028a T-M-030a T-M-032a T-M-035a T-M-038a
T-1D-042a T-1D-050a T-1D-060a T-2D-055a T-2D-075a T-2D-090a T-2D2B-075a T-2D2B-100a
T-3D-100a T-3D-120a T-3D-150a T-4D-150a T-4D-180a T-4D-250a T-3DE-130a T-3DE-180a
T-2D-B-080a T-2D-B-090a T-3D-B-095a T-3D-B-100a T-3D-B-110a T-3D-B-120a
T-1D-L-060a T-1D-L-065a T-2D-L-075a T-2D-L-080a T-2D-L-090a T-3D-L-100a T-3D-L-110a T-3D-L-120a T-3D-L-130a
T-2D-H-100a T-2D-H-110a T-3D-H-125a T-3D-H-135a T-3D-H-150a T-4D-H-160a T-4D-H-180a T-4D-H-200a T-4D-H-220a""".split()
CAT={'dorm':0,'bath':1,'suite':1,'toil':1,'toilette':1,'living':2,'mono':2,'kitchen':3,'kitchenette':3,'hall':4,'laundry':5,'lav':5,'study':6,'office':6,'estudio':6}
def fmt(v):
    return f'{float(v):.5f}'.rstrip('0').rstrip('.') or '0'
def extract(root,code,meta):
    p=json.loads((root/(code+'.json')).read_text())
    if p.get('units')!='m' or p.get('schema')!='blackline.architecture.v1' or not p.get('rooms'): raise ValueError(code+' invalid plan')
    rooms=p['rooms']; rs=[r['clearBounds'] for r in rooms]
    if len({r['id'] for r in rooms})!=len(rooms): raise ValueError(code+' repeated room ID')
    if any(len(q)!=4 or not all(math.isfinite(v) for v in q) or min(q[2:])<=0 for q in rs): raise ValueError(code+' invalid bounds')
    for i,a in enumerate(rs):
        for b in rs[i+1:]:
            if min(a[0]+a[2],b[0]+b[2])-max(a[0],b[0])>1e-6 and min(a[1]+a[3],b[1]+b[3])-max(a[1],b[1])>1e-6: raise ValueError(code+' overlapping rooms')
    X=min(q[0] for q in rs); Y=min(q[1] for q in rs); W=max(q[0]+q[2] for q in rs)-X; H=max(q[1]+q[3] for q in rs)-Y
    groups=[[0.,0.,0.] for _ in range(7)]; beds=baths=0
    for room in rooms:
        k=CAT[room['kind']]; beds+=int(k==0); baths+=int(k==1)
        x,y,w,h=room['clearBounds']; z=w*h; groups[k][0]+=z; groups[k][1]+=z*(x+w/2-X)/W; groups[k][2]+=z*(y+h/2-Y)/H
    if (beds,baths)!=(meta['dorms'],meta['baths']): raise ValueError(code+' program counts do not match')
    area=float(meta['area'])
    if area<=0 or sum(g[0] for g in groups)>area+1e-5: raise ValueError(code+' invalid area')
    flat=[v for a,mx,my in groups for v in (a/area,mx/a if a else 0,my/a if a else 0)]
    return ' '.join([code,meta['scheme']]+[fmt(v) for v in [area,beds,baths,int(meta['kitchenOpen']),*meta['dims'],*flat]])
def main():
    p=argparse.ArgumentParser();p.add_argument('--catalogue',type=Path,default=ROOT);p.add_argument('--output',type=Path,required=True);args=p.parse_args()
    index={x['code']:x for x in json.loads((args.catalogue/'index.json').read_text())}
    lines=[extract(args.catalogue,c,index[c]) for c in CODES]
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text('\n'.join(lines)+'\n')
    print('Extracted',len(lines),'native-plan descriptors; no source file changed.')
if __name__=='__main__':main()
