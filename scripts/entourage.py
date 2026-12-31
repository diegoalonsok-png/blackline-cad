"""Blackline · personas, autos y árboles para las vistas de las láminas de Axo (31 dic 2026).
Toma una selección de los bloques vectoriales de la biblioteca Blocks, une sus tramos en polilíneas, saca la silueta para taparlos
con gris y escribe axo/entourage-data.mjs. Coordenadas en centímetros, con el pie en y=0 y el eje en x=0.
python3 scripts/entourage.py"""
import re,json,os
from collections import defaultdict
from shapely.geometry import LineString,Polygon,MultiPolygon
from shapely.ops import unary_union,polygonize
R=os.path.join(os.path.dirname(__file__),'..');P=R+'/assets/block-previews/v1/olymp3-ca-'
C={b['id']:b for b in json.load(open(R+'/assets/block-library/v1/catalog.json'))['blocks']}
# id: (categoría, vista, es, en, alto o largo real en m)
S=[('pers016','person','el','Mujer de frente','Woman, front',1.68),('pers017','person','el','Hombre caminando','Man walking',1.78),('pers034','person','el','Mujer caminando','Woman walking',1.70),('pers038','person','el','Hombre de perfil','Man, side',1.78),('pers039','person','el','Mujer de perfil','Woman, side',1.68),('pers042','person','el','Hombre con mano en el bolsillo','Man, hand in pocket',1.78),('pers144','person','el','Mujer con remera','Woman, casual',1.70),('pers143','person','el','Mujer pensativa','Woman thinking',1.70),('pers175','person','el','Persona con bolsas','Person with bags',1.75),('pers173','person','el','Hombre con maletín','Man with briefcase',1.80),
('pers056','person','el','Pareja','Couple',1.80),('pers045','person','el','Pareja conversando','Couple talking',1.80),('pers159','person','el','Pareja caminando','Couple walking',1.80),('pers046','person','el','Familia caminando','Family walking',1.80),('pers048','person','el','Madre e hijo','Mother and child',1.70),('pers163','person','el','Pareja con cochecito','Couple with stroller',1.80),('pers110','person','el','Mujer con perro','Woman with dog',1.70),('pers073','person','el','Persona sentada','Seated person',1.30),
('auto037','car','el','Sedán deportivo','Sport sedan',4.6),('auto062','car','el','Sedán','Sedan',4.7),('auto105','car','el','Familiar','Estate car',4.7),('auto031','car','el','Hatchback','Hatchback',4.1),('auto048','car','el','Compacto','Compact car',3.6),('auto039','car','el','Coupé','Coupé',4.4),('auto005','car','el','Pick-up doble cabina','Crew-cab pickup',5.2),('auto057','car','el','Auto de frente','Car, front',1.78),('auto125','car','el','Auto de atrás','Car, rear',1.78),
('auto096','car','pl','Hatchback en planta','Hatchback, plan',4.2),('auto137','car','pl','Sedán en planta','Sedan, plan',4.7),('auto131','car','pl','Familiar en planta','Estate car, plan',4.7),('auto143','car','pl','Coupé en planta','Coupé, plan',4.5),('auto145','car','pl','Sedán compacto en planta','Compact sedan, plan',4.4),
('arb-014','tree','el','Árbol de copa redonda','Round-crown tree',7),('arb-015','tree','el','Árbol en abanico','Fan-shaped tree',7),('arb-018','tree','el','Árbol de otoño','Bare tree',7.5),('arb-020','tree','el','Árbol estilizado','Stylised tree',6.5),('arb-023','tree','el','Árbol fino','Slender tree',6.5),('arb-007','tree','el','Árbol joven','Young tree',5.5),('arb-009','tree','el','Árbol de copa oval','Oval-crown tree',8),('arb-013','tree','el','Fresno','Ash tree',9),('arb-016','tree','el','Álamo','Poplar',9),('arb-006','tree','el','Árbol de varios troncos','Multi-stem tree',7),('arb-019','tree','el','Árbol con hojas','Leafy tree',6.5),('arb-044','tree','el','Jacarandá','Jacaranda',8),('arb-054','tree','el','Pino','Pine',9),('arb-058','tree','el','Árbol frondoso','Broad tree',8),('arb-068','tree','el','Copa simple','Simple crown',7),('arb-046','tree','el','Abeto','Spruce',9),('arb-001','tree','el','Ciprés','Cypress',9),('arb-074','tree','el','Palmera pindó','Queen palm',7),('arb-082','tree','el','Palmera','Palm',8),('arb-077','tree','el','Palmera alta','Tall palm',9),
('arb-plan003','tree','pl','Árbol en planta, ramas','Tree plan, branches',5),('arb-plan015','tree','pl','Árbol en planta, ramas gruesas','Tree plan, heavy branches',5),('arb-plan028','tree','pl','Árbol en planta, radial','Tree plan, radial',4),('arb-plan033','tree','pl','Árbol en planta, cinco ramas','Tree plan, five branches',5),('arb-plan048','tree','pl','Árbol en planta, copa ligera','Tree plan, light crown',5),('arb-plan007','tree','pl','Arbusto en planta','Shrub plan',2),('arb-plan025','tree','pl','Copa en planta','Crown plan',4.5)]
num=re.compile(r'-?\d+(?:\.\d+)?')
def chains(seg):
    adj=defaultdict(list)
    for i,(a,b) in enumerate(seg): adj[a].append(i); adj[b].append(i)
    used=set();out=[]
    def walk(p,i):
        l=[p]
        while i is not None:
            used.add(i);a,b=seg[i];p=b if p==a else a;l.append(p);n=[j for j in adj[p] if j not in used];i=n[0] if len(n)==1 and len(adj[p])==2 else None
        return l
    for i,(a,b) in enumerate(seg):
        if i in used: continue
        for p in (a,b):
            if len(adj[p])!=2 and i not in used: out.append(walk(p,i))
    for i,(a,b) in enumerate(seg):
        if i not in used: out.append(walk(a,i))
    return out
items=[]
for (id,cat,view,es,en,size) in S:
    svg=open(P+id+'.svg').read(); seg=[]
    for d in re.findall(r'<path[^>]* d="([^"]+)"',svg):
        for m in re.findall(r'M([^M]+)',d):
            v=[float(x) for x in num.findall(m)];p=list(zip(v[::2],v[1::2]));seg+=[(p[i],p[i+1]) for i in range(len(p)-1) if p[i]!=p[i+1]]
    X=[p[0] for s in seg for p in s];Y=[p[1] for s in seg for p in s];x0,x1,y0,y1=min(X),max(X),min(Y),max(Y)
    k=size*100/((x1-x0) if cat=='car' and id not in('auto057','auto125') or view=='pl' else (y1-y0)) if not id in('auto057','auto125') else size*100/(x1-x0)
    cx=(x0+x1)/2;cy=(y0+y1)/2 if view=='pl' else y1
    f=lambda p:(round((p[0]-cx)*k,1),round((cy-p[1])*k,1)); L=[]
    for c in chains(list({tuple(sorted(s)) for s in seg})):
        ls=LineString([f(p) for p in c]);q=ls.simplify({'person':.35,'car':.5,'tree':1.2}[cat]);
        if q.length>.6: L.append([v for p in q.coords for v in p])
    F=[]
    if cat!='tree' or id in('arb-068',):
        lines=[LineString(list(zip(l[::2],l[1::2]))) for l in L];gap={'person':1.2,'car':2.5,'tree':4}[cat]
        polys=list(polygonize(unary_union(lines)));u=unary_union([p.buffer(.05) for p in polys]+[]) if polys else Polygon()
        # Los contornos que no llegan a cerrar se cierran con un margen chico y se vuelve a la medida.
        w=unary_union([l.buffer(gap) for l in lines]);h=unary_union([Polygon(g.exterior) for g in getattr(w,'geoms',[w])]) if cat=='car' else unary_union([Polygon(g.exterior,[i for i in g.interiors if False]) for g in getattr(w,'geoms',[w])])
        if cat=='person':
            # Se conservan los huecos entre piernas y brazos: solo se rellenan las caras encerradas por líneas de la figura.
            h=unary_union([p for p in polys]) if polys and unary_union(polys).area>.55*h.area else h
            u=h
        else: u=h.buffer(-gap)
        for g in getattr(u,'geoms',[u]):
            if g.is_empty or g.area<4: continue
            g=g.simplify(.5);F.append([[round(v,1) for p in r.coords[:-1] for v in p] for r in [g.exterior,*g.interiors]])
    w=(x1-x0)*k;h=(y1-y0)*k
    items.append(dict(id=id,cat=cat,view=view,es=es,en=en,w=round(w),h=round(h),L=L,F=F))
enc=lambda l:[int(round(v*10)) if False else (int(v) if float(v).is_integer() else v) for v in l]
for i in items:
    i['L']=[enc(l) for l in i['L']]; i['F']=[[enc(r) for r in g] for g in i['F']]
open(R+'/axo/entourage-data.mjs','w').write('/* Generado por scripts/entourage.py desde la biblioteca Blocks. No editar a mano. cm; pie en y=0. */\nexport default '+json.dumps(items,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(items),os.path.getsize(R+'/axo/entourage-data.mjs')//1024,'KB')
# hoja de control
o='';x=y=0;row=0
for i in items:
    s=.16 if i['cat']=='car' and i['view']=='pl' else .16 if i['cat']=='car' else .1 if i['cat']=='tree' else .42
    W=i['w']*s+8
    if x+W>640: x=0;y+=95
    b=y+90 if i['view']=='el' else y+50
    pt=lambda l,c=False:'M'+'L'.join(f'{x+W/2+l[j]*s:.2f} {b-l[j+1]*s:.2f}' for j in range(0,len(l),2))+('Z' if c else '')
    for g in i['F']: o+=f'<path d="{"".join(pt(r,True) for r in g)}" fill="#e3e6e8" fill-rule="evenodd"/>'
    o+=f'<path d="{"".join(pt(l) for l in i["L"])}" fill="none" stroke="#6b7176" stroke-width=".18"/><text x="{x+2}" y="{y+6}" font-size="3" fill="red">{i["id"]}</text>';x+=W
import sys
if len(sys.argv)>1:open(sys.argv[1],'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 {y+100}" width="2560"><rect width="640" height="{y+100}" fill="#fff"/>{o}</svg>')
