"""Publica la colección «galerías»: DXF y SVG por bloque, índice para Blackline Blocks y módulo nativo para CAD2D3D.
Después: node publicar-dwg.mjs. Dibujos originales Blackline, a medida real, en metros."""
import json, pathlib
from shapely.geometry import LineString
from catalogo import *
from catalogo2 import B2
B = B+B2
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT/"assets/galerias/v1"; OUT.mkdir(parents=True, exist_ok=True)
CAT = {"sofas": "Mobiliario", "chairs": "Mobiliario", "tables": "Mobiliario", "furniture": "Mobiliario", "bed": "Dormitorio", "kitchen": "Cocina · equipos", "bath": "Sanitarios", "office": "Oficina", "other": "Escaleras", "windows": "Puertas y ventanas", "lighting": "Iluminación", "land": "Exterior", "people": "Personas", "symbols": "Símbolos"}
filas, nat = [], []
for i, es, en, cat, tipo, f in B:
    g = G(0, 0); f(g); x0, y0, x1, y1 = g.bounds()
    g.p = [(q[0], [(p[0]-x0, p[1]-y0, p[2]) for p in q[1]], *q[2:]) if q[0] == "P" else (q[0], (q[1][0]-x0, q[1][1]-y0), *q[2:]) for q in g.p]
    w, d = round(x1-x0, 3), round(y1-y0, 3); id = "gal-"+i
    g.dxf(OUT/f"{id}.dxf"); (OUT/f"{id}.svg").write_text(g.svg(420)); filas.append({"id": id, "es": es, "en": en, "cat": cat, "view": tipo, "w": w, "d": d})
    P = []; mm = lambda v: round(v*1000)
    for q in g.p:
        e = 0 if q[3] in ("CONTORNO", "MURO") else 1
        if q[0] == "C": P.append(["c", e, mm(q[1][0]), mm(q[1][1]), mm(q[2])])
        elif q[0] == "T": P.append(["t", mm(q[1][0]), mm(q[1][1]), mm(q[2]), q[3]])
        else:
            L_ = LineString(g._xy(q)).simplify(.0012); c = [mm(v) for p in L_.coords for v in p]
            if q[2] and len(c) > 4: c = c[:-2]
            P.append(["p" if q[2] else "l", e, *c])
    nat.append([id, es, en, CAT[cat], w, d, P])
(OUT/"index.json").write_text(json.dumps({"schema": "blackline-galerias-v1", "units": "m", "license": "© Blackline CAD", "items": filas}, ensure_ascii=False, separators=(",", ":")).replace("},{", "},\n{")+"\n")
js = '''/* CAD2D3D · Galerías de estudio: living, comedor, dormitorio, cocina, baño, iluminación, vegetación y personas.
 * Dibujos originales Blackline a medida real (coordenadas en milímetros). Generado por research/galerias/publicar.py: no editar a mano. */
(function(){'use strict';
const L=window.CAD2D_ARQ_LIBRARY;if(!L||!Array.isArray(L.library))return;
const rows=%s;
const ids=new Set(L.library.map(x=>x.id)),st=[{width:.15},{width:.05}];let n=0;
for(const [id,name,en,cat,w,d,prims] of rows){if(ids.has(id))continue;
 L.library.push({id,name,en,tags:[en],cat,family:'galerias',w,d,wMin:w*.5,wMax:w*2,dMin:d*.5,dMax:d*2,lockAspect:true,pro:false,paidOnly:false,hideFromGallery:false,author:'Biblioteca Blackline',
  gen(b,W){const k=W/w/1000;for(const t of prims){
   if(t[0]==='c')b.circle(t[2]*k,t[3]*k,t[4]*k,st[t[1]]);
   else if(t[0]==='t')b.text(t[1]*k-t[4].length*t[3]*k*.31,(t[2]-t[3]/2)*k,t[4],t[3]*k);
   else{const p=[];for(let i=2;i<t.length;i+=2)p.push([t[i]*k,t[i+1]*k]);if(p.length===2)b.line(p[0][0],p[0][1],p[1][0],p[1][1],st[t[1]]);else b.poly(p,t[0]==='p',st[t[1]])}
  }}});ids.add(id);n++;if(!L.categories.includes(cat))L.categories.push(cat)}
window.CAD2D_GALERIAS=Object.freeze({count:n,ids:rows.map(r=>r[0])});
})();
''' % json.dumps(nat, ensure_ascii=False, separators=(",", ":")).replace('],["gal-', '],\n["gal-')
(ROOT/"assets/cad2d-galerias.js").write_text(js); print(len(filas), "bloques", len(js)//1024, "KB")
# Páginas por categoría de Blackline Blocks: suma la colección a la instantánea. Después: python scripts/build-block-pages.py
import re
page = (ROOT/"blocks/index.html").read_text(); LAB = {k: (a, b) for k, a, b in re.findall(r"(\w+):\['([^']*)','([^']*)'\]", page[page.index("const labels={"):page.index("const lex=")])}
for l, q in (("es", 0), ("en", 1)):
    p = ROOT/f"scripts/data/blocks-snapshot-{l}.json"; S = json.loads(p.read_text())
    for c in {r["cat"] for r in filas}:
        old = [x for x in S.get(c, {"items": []})["items"] if "/galerias/" not in x["img"]]; own = [{"n": r[l], "img": f"/assets/galerias/v1/{r['id']}.svg", "d": f"{r['w']:.2f} × {r['d']:.2f} m", "h": "2D · "+LAB[c][q], "src": r["es"] if q else "Blackline CAD", "f": ["DWG", "DXF"]} for r in filas if r["cat"] == c]
        S[c] = {"total": f"{len(old)+len(own)} "+("resources" if q else "recursos"), "items": own+old}
    p.write_text(json.dumps(S, ensure_ascii=False))
