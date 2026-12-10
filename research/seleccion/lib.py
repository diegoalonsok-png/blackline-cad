"""Dibujo de bloques y ambientes en planta: una sola geometría → DXF (metros, por capas) y SVG."""
import math, json, pathlib
K = math.tan(math.pi / 8)
LW = {"MURO": 2.6, "CONTORNO": 1.7, "DETALLE": 0.8, "OCULTO": 0.8, "TEXTO": 0}
class Dw:
    def __init__(s, w, d): s.w, s.d, s.p, s.t = w, d, [], (1, 0, 0, 0, 1)  # cos, sin, tx, ty, espejo
    def at(s, x, y, rot=0, mir=1):
        o = Dw.__new__(Dw); o.w, o.d, o.p = s.w, s.d, s.p; a = math.radians(rot); X, Y = s.pt(x, y); c, n, _, _, m = s.t
        ca, sa = math.cos(a), math.sin(a)
        o.t = ((c*ca - m*n*sa), (n*ca + m*c*sa), X, Y, m*mir); return o
    def pt(s, x, y):
        c, n, tx, ty, m = s.t; return (tx + c*x - n*m*y, ty + n*x + c*m*y)
    def poly(s, pts, closed=False, ly="DETALLE", fill=False):
        s.p.append(("P", [s.pt(p[0], p[1]) + ((p[2] if len(p) > 2 else 0) * s.t[4],) for p in pts], closed, ly, fill))
    def l(s, a, b, c, d, ly="DETALLE"): s.poly([(a, b), (c, d)], ly=ly)
    def r(s, x, y, w, h, ly="CONTORNO", fill=False): s.poly([(x, y), (x+w, y), (x+w, y+h), (x, y+h)], True, ly, fill)
    def rr(s, x, y, w, h, r, ly="CONTORNO"):
        r = min(r, w/2, h/2); pts = []
        for px, py, b in ((x+r, y, 0), (x+w-r, y, K), (x+w, y+r, 0), (x+w, y+h-r, K), (x+w-r, y+h, 0), (x+r, y+h, K), (x, y+h-r, 0), (x, y+r, K)): pts.append((px, py, b))
        s.poly(pts, True, ly)
    def c(s, x, y, r, ly="DETALLE"): s.p.append(("C", s.pt(x, y), r, ly))
    def a(s, x, y, r, a0, a1, ly="DETALLE", n=0):
        b = math.tan(math.radians(a1-a0)/4) if abs(a1-a0) <= 180 else None
        f = lambda q: (x + r*math.cos(math.radians(q)), y + r*math.sin(math.radians(q)))
        if b is None: m = (a0+a1)/2; s.a(x, y, r, a0, m, ly); s.a(x, y, r, m, a1, ly)
        else: s.poly([f(a0)+(b,), f(a1)], ly=ly)
    def e(s, x, y, rx, ry, ly="DETALLE", a0=0, a1=360):
        n = 72; pts = [(x+rx*math.cos(math.radians(a0+(a1-a0)*i/n)), y+ry*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n + (a1-a0 < 360))]
        s.poly(pts, a1-a0 >= 360, ly)
    def cv(s, pts, closed=False, ly="DETALLE", n=10):
        P = list(pts); m = len(P); out = []
        g = (lambda i: P[i % m]) if closed else (lambda i: P[max(0, min(m-1, i))])
        for i in range(m if closed else m-1):
            p0, p1, p2, p3 = g(i-1), g(i), g(i+1), g(i+2)
            for k in range(n):
                t = k/n; out.append(tuple(.5*(2*p1[j] + (p2[j]-p0[j])*t + (2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t + (3*p1[j]-p0[j]-3*p2[j]+p3[j])*t**3) for j in (0, 1)))
        if not closed: out.append(P[-1])
        s.poly(out, closed, ly)
    def tx(s, x, y, h, t): s.p.append(("T", s.pt(x, y), h, t, "TEXTO"))
    def _xy(s, q):
        if q[0] == "C": return [(q[1][0]+q[2]*math.cos(i*math.pi/24), q[1][1]+q[2]*math.sin(i*math.pi/24)) for i in range(49)]
        P, cl = q[1], q[2]; out = []; n = len(P)
        for i in range(n if cl else n-1):
            a, b = P[i], P[(i+1) % n]; out.append(a[:2]); g = a[2]
            if abs(g) > 1e-9:
                th = 4*math.atan(g); ch = math.hypot(b[0]-a[0], b[1]-a[1]); R = ch/2/math.sin(th/2); ang = math.atan2(b[1]-a[1], b[0]-a[0]); cx, cy = a[0]+R*math.cos(ang+math.pi/2-th/2), a[1]+R*math.sin(ang+math.pi/2-th/2); a0 = math.atan2(a[1]-cy, a[0]-cx); m = max(2, int(abs(th)/.13))
                out += [(cx+abs(R)*math.cos(a0+th*k/m), cy+abs(R)*math.sin(a0+th*k/m)) for k in range(1, m)]
        out.append(P[0][:2] if cl else P[-1][:2]); return out
    def sobre(s, f, desde=0):
        """Dibuja f tapando lo que queda debajo (recorta lo dibujado antes)."""
        from shapely.geometry import LineString, MultiPoint
        antes = s.p[:]; s.p[:] = []; r = f(s); nuevo = s.p[:]; s.p[:] = antes; viejo = antes[desde:]
        hull = MultiPoint([p for q in nuevo if q[0] != "T" for p in s._xy(q)]).convex_hull.buffer(-.002); out = []
        for q in viejo:
            if q[0] == "T" or (q[0] == "P" and q[4]): out.append(q); continue
            g = LineString(s._xy(q))
            if not g.intersects(hull): out.append(q); continue
            d = g.difference(hull)
            for x in getattr(d, "geoms", [d]):
                if x.length > .004: out.append(("P", [(a, c, 0) for a, c in x.coords], False, q[3] if q[0] == "C" else q[3], False))
        s.p[desde:] = out + nuevo; return r
    # ---- salida
    def bounds(s):
        xs, ys = [], []
        for q in s.p:
            if q[0] == "P": xs += [p[0] for p in q[1]]; ys += [p[1] for p in q[1]]
            elif q[0] == "C": xs += [q[1][0]-q[2], q[1][0]+q[2]]; ys += [q[1][1]-q[2], q[1][1]+q[2]]
            else: xs += [q[1][0]-.28, q[1][0]+.28]; ys += [q[1][1]-.1, q[1][1]+.1]
        return min(xs), min(ys), max(xs), max(ys)
    def svg(s, px=420):
        x0, y0, x1, y1 = s.bounds(); m = max(x1-x0, y1-y0)*.06; x0 -= m; y0 -= m; x1 += m; y1 += m; S = px/max(x1-x0, y1-y0)
        X = lambda x: f"{(x-x0)*S:.1f}"; Y = lambda y: f"{(y1-y)*S:.1f}"; o = []
        for q in s.p:
            if q[0] == "P":
                P, cl, ly, fill = q[1:]; d = f"M{X(P[0][0])} {Y(P[0][1])}"; n = len(P)
                for i in range(n if cl else n-1):
                    a, b = P[i], P[(i+1) % n]
                    if abs(a[2]) > 1e-9:
                        ch = math.hypot(b[0]-a[0], b[1]-a[1]); R = ch*(1+a[2]**2)/(4*abs(a[2]))*S; d += f"A{R:.1f} {R:.1f} 0 {int(abs(a[2])>1)} {int(a[2]<0)} {X(b[0])} {Y(b[1])}"
                    else: d += f"L{X(b[0])} {Y(b[1])}"
                o.append(f'<path d="{d}{"Z" if cl else ""}" fill="{"#111" if fill else "none"}" stroke-width="{LW[ly]*(px/420)}"' + (' stroke-dasharray="5 4"' if ly == "OCULTO" else "") + "/>")
            elif q[0] == "C": o.append(f'<circle cx="{X(q[1][0])}" cy="{Y(q[1][1])}" r="{q[2]*S:.1f}" fill="none" stroke-width="{LW[q[3]]*(px/420)}"/>')
            else: o.append(f'<text x="{X(q[1][0])}" y="{Y(q[1][1])}" font-size="{max(q[2]*S,9):.1f}" fill="#111" stroke="none" text-anchor="middle" font-family="Helvetica,Arial">{q[3]}</text>')
        W, H = (x1-x0)*S, (y1-y0)*S
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}"><rect width="100%" height="100%" fill="#fff"/><g stroke="#111" stroke-linecap="round" stroke-linejoin="round">' + "".join(o) + "</g></svg>"
    def dxf(s, path):
        import ezdxf
        from ezdxf.enums import TextEntityAlignment as A
        doc = ezdxf.new("R2010", setup=["linetypes"]); doc.units = 6
        for n, col, lw in (("MURO", 7, 50), ("CONTORNO", 7, 30), ("DETALLE", 8, 13), ("OCULTO", 9, 13), ("TEXTO", 3, 13)):
            y = doc.layers.add(n, color=col); y.dxf.lineweight = lw
            if n == "OCULTO": y.dxf.linetype = "DASHED"
        doc.header["$LTSCALE"] = .05; ms = doc.modelspace()
        for q in s.p:
            if q[0] == "P":
                P = [tuple(round(v, 5) for v in p) for p in q[1]]
                if q[4]: ms.add_hatch(color=250, dxfattribs={"layer": q[3]}).paths.add_polyline_path([(p[0], p[1], p[2]) for p in P], is_closed=True)
                if len(P) == 2 and not P[0][2]: ms.add_line(P[0][:2], P[1][:2], dxfattribs={"layer": q[3]})
                else: ms.add_lwpolyline(P, format="xyb", close=q[2], dxfattribs={"layer": q[3]})
            elif q[0] == "C": ms.add_circle(q[1], q[2], dxfattribs={"layer": q[3]})
            else: ms.add_text(q[3], height=q[2], dxfattribs={"layer": "TEXTO"}).set_placement(q[1], align=A.MIDDLE_CENTER)
        doc.saveas(path)
