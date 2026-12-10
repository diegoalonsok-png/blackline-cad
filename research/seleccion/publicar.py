"""Publica la colección: DXF y SVG de cada bloque y ambiente + índice. Después: node publicar-dwg.mjs"""
import json, pathlib
from lib import Dw
from lista import B
from ambientes import A
OUT = pathlib.Path(__file__).resolve().parents[2] / "assets/seleccion/v1"; OUT.mkdir(parents=True, exist_ok=True)
rows = []
def sale(id, es, en, cat, d, tipo, w=None, h=None, px=420):
    x0, y0, x1, y1 = d.bounds(); d.dxf(OUT / f"{id}.dxf"); (OUT / f"{id}.svg").write_text(d.svg(px))
    rows.append({"id": id, "es": es, "en": en, "cat": cat, "type": tipo, "w": round(w or x1-x0, 2), "d": round(h or y1-y0, 2)})
for i, n, e, c, f in B:
    d = Dw(0, 0); f(d); sale("sel-" + i, n, e, c, d, "block")
for i, n, e, c, a in A:
    assert not a.err, (i, a.err); sale("sel-" + i, n, e, c, a.fin(n), "room", a.W, a.D, 640)
(OUT / "index.json").write_text(json.dumps({"schema": "blackline-seleccion-v1", "units": "m", "license": "© Blackline CAD", "items": rows}, ensure_ascii=False, separators=(",", ":")).replace('},{', '},\n{') + "\n"); print(len(rows))
