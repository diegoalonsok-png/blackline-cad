"""Extiende la biblioteca de dibujo propia (research/seleccion/lib.py) con recorte por contorno real:
cada pieza que se apoya encima oculta exactamente lo que tapa. Todas las medidas en metros."""
import math, random, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "seleccion"))
from lib import Dw
from shapely.geometry import LineString, Polygon, Point, MultiPoint, box
from shapely.ops import unary_union
from shapely import affinity
C, D_ = "CONTORNO", "DETALLE"
def suave(pts, n=10):
    m = len(pts); out = []
    for i in range(m):
        p0, p1, p2, p3 = pts[i-1], pts[i], pts[(i+1) % m], pts[(i+2) % m]
        for k in range(n):
            t = k/n; out.append(tuple(.5*(2*p1[j]+(p2[j]-p0[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(3*p1[j]-p0[j]-3*p2[j]+p3[j])*t**3) for j in (0, 1)))
    return Polygon(out).buffer(0)
def redondo(x, y, w, h, r):
    r = min(r, w/2-1e-4, h/2-1e-4); return box(x+r, y+r, x+w-r, y+h-r).buffer(r, 12) if r > 0 else box(x, y, x+w, y+h)
def tramo(p, q, r1, r2): return unary_union([Point(p).buffer(r1, 12), Point(q).buffer(r2, 12)]).convex_hull
def funde(gs, r=.02): u = unary_union(gs); return u.buffer(r, 8).buffer(-2*r, 8).buffer(r, 8) if r else u
class G(Dw):
    def at(s, x, y, rot=0, mir=1): o = Dw.at(s, x, y, rot, mir); o.__class__ = G; return o
    def bounds(s):  # incluye la flecha de los arcos, para que el bloque empiece exactamente en 0,0
        b = Dw.bounds(s); P = [p for q in s.p if q[0] == "P" for p in s._xy(q)]
        return min([b[0]]+[p[0] for p in P]), min([b[1]]+[p[1] for p in P]), max([b[2]]+[p[0] for p in P]), max([b[3]]+[p[1] for p in P])
    def _g(s, g): from shapely.ops import transform; return transform(lambda x, y, z=None: s.pt(x, y) if not hasattr(x, "__len__") else tuple(zip(*[s.pt(a, b) for a, b in zip(x, y)])), g)
    def _filtra(s, viejo, reg, dentro):
        out = []
        for q in viejo:
            g = LineString(s._xy(q)); 
            if dentro:
                if reg.contains(g): out.append(q); continue
                d = g.intersection(reg)
            else:
                if not g.intersects(reg): out.append(q); continue
                d = g.difference(reg)
            if d.is_empty: continue
            from shapely.ops import linemerge
            if d.geom_type == "MultiLineString": d = linemerge(d)
            for x in getattr(d, "geoms", [d]):
                if x.geom_type == "LineString" and x.length > .006: out.append(("P", [(a, c, 0) for a, c in x.coords], False, q[3], False))
        return out
    def tapa(s, g): s.p[:] = s._filtra(s.p, s._g(g).buffer(-.0015), False)
    def dentro(s, g, f):
        antes = s.p[:]; s.p[:] = []; f(s); n = s.p[:]; s.p[:] = antes + s._filtra(n, s._g(g), True)
    def forma(s, g, ly=C, tapa=True):
        if tapa: s.tapa(g)
        for x in getattr(g, "geoms", [g]):
            if x.geom_type != "Polygon" or x.area < 1e-5: continue
            for an in [x.exterior, *x.interiors]:
                an = an.simplify(.0006); s.poly(list(an.coords)[:-1], True, ly)
        return g
    def R(s, x, y, w, h, r=0, ly=C): g = redondo(x, y, w, h, r); s.tapa(g); (s.rr(x, y, w, h, r, ly) if r else s.r(x, y, w, h, ly)); return g
    def O(s, x, y, r, ly=C): g = Point(x, y).buffer(r, 24); s.tapa(g); s.c(x, y, r, ly); return g
    def E(s, x, y, rx, ry, ly=C): g = affinity.scale(Point(x, y).buffer(1, 24), rx, ry); s.tapa(g); s.e(x, y, rx, ry, ly); return g
    def B(s, pts, ly=C): return s.forma(suave(pts), ly)
    def PG(s, pts, ly=C): g = Polygon(pts); s.tapa(g); s.poly(pts, True, ly); return g
