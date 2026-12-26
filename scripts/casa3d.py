"""Equipamiento de una casa, dibujo propio: python3 scripts/casa3d.py <salida.json> [id…]   después: node scripts/casa3d.mjs <salida.json>"""
import sys,json,importlib
from casa3d_kit import Obj,MAT
SET=[]
for m in('casa3d_1','casa3d_2'):
    try:SET+=importlib.import_module(m).SET
    except ModuleNotFoundError:pass
out={'mat':MAT,'items':[]}
for i,en,es,cat,f in SET:
    if len(sys.argv)>2 and i not in sys.argv[2:]:continue
    o=Obj();f(o);n=sum(map(len,o.m.values()));z=[v[2] for l in o.m.values() for t in l for v in t];print(i,n,'z',round(min(z),3),round(max(z),3));out['items'].append(dict(id=i,en=en,es=es,cat=cat,m=o.m))
json.dump(out,open(sys.argv[1],'w'))
