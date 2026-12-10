"""Planta de San Lorenzo (Florencia) dibujada desde su módulo: crujía de 5,60 m, nave de dos módulos, naves laterales de uno.
Dibujo esquemático propio, no calcado. Uso: python3 san_lorenzo.py salida.svg"""
import sys, math
from shapely.geometry import box, Point, Polygon
from shapely.ops import unary_union
m = 5.6
B = lambda a, b, c, d: box(min(a, c), min(b, d), max(a, c), max(b, d))
church, octo_c = [], (0, 86.2)
church.append(B(-2*m, 0, 2*m, 8*m)); church.append(B(-3*m, 8*m, 3*m, 10*m))
church += [B(-m, 10*m+.8, m, 12*m+.4), B(-4.6, 10*m, 4.6, 10*m+.8)]
for s in (-1, 1):
    for k in range(7):
        y = k*m; church += [B(s*11.9, y+.45, s*15.4, y+m-.45), B(s*11.2, y+.95, s*11.9, y+m-.95)]
    church += [B(s*11.9, 7*m+.2, s*16.8, 8*m-.7), B(s*12.5, 8*m-.7, s*16.2, 8*m)]
    for a, b in ((6.4, 11.2), (11.9, 16.8)): church += [B(s*a, 10*m+.7, s*b, 10*m+6), B(s*(a+.5), 10*m, s*(b-.5), 10*m+.7)]
    for a, b in ((8*m+.4, 8*m+5.2), (8*m+5.9, 10*m-.3)): church += [B(s*17.5, a, s*22.8, b), B(s*16.8, a+.5, s*17.5, b-.5)]
    church += [B(s*17.8, 57.6, s*29.2, 69), B(s*29.2, 61.5, s*30, 65.1), B(s*30, 61.2, s*33.6, 65.4), B(s*19.6, 10*m-.3, s*21, 57.6)]
    for a, b in ((57.6, 60.5), (66.1, 69)): church += [B(s*30, a, s*33.6, b), B(s*29.2, a+.9, s*30, b-.9)]
church = unary_union(church)
oc = lambda r: Polygon([(octo_c[0]+r/math.cos(math.pi/8)*math.cos(math.pi/8+i*math.pi/4), octo_c[1]+r/math.cos(math.pi/8)*math.sin(math.pi/8+i*math.pi/4)) for i in range(8)])
hall = oc(13.2); niches = []
for i in range(8):
    a = i*math.pi/4; c, s = math.cos(a), math.sin(a)
    pts = [(12.5, -3.4), (15.8, -3.4), (15.8, 3.4), (12.5, 3.4)]; niches.append(Polygon([(x*c-y*s, octo_c[1]+x*s+y*c) for x, y in pts]))
hall = unary_union([hall]+niches)
butt = []
for i in range(8):
    a = math.pi/8+i*math.pi/4; x, y = 17.4*math.cos(a), octo_c[1]+17.4*math.sin(a)
    if y > 75: p = Polygon([(16-.0, -2.4), (20.6, -2.4), (20.6, 2.4), (16, 2.4)]); c, s = math.cos(a), math.sin(a); butt.append(Polygon([(u*c-v*s, octo_c[1]+u*s+v*c) for u, v in p.exterior.coords]))
passage = B(-1.7, 67, 1.7, 72)
voids = unary_union([church, hall])
solid = unary_union([church.buffer(.8, join_style=2), oc(17.4), *butt, B(-4.2, 68, 4.2, 70)]).difference(voids).difference(passage)
solid = solid.difference(unary_union([B(-1.6, -2, 1.6, .5), B(-9.4, -2, -7.4, .5), B(7.4, -2, 9.4, .5)]))
win = [B(s*15, k*m+2.1, s*16.6, k*m+3.5) for s in (-1, 1) for k in range(7)]
for w in win: solid = solid.difference(w)
piers = [Point(s*m, k*m).buffer(.48) for s in (-1, 1) for k in range(1, 8)] + [B(s*m-.75, y-.75, s*m+.75, y+.75) for s in (-1, 1) for y in (8*m, 10*m)] + [B(s*m-.5, 0, s*m+.5, .6) for s in (-1, 1)]
pil = [B(s*11.2, k*m-.4, s*10.85, k*m+.4) for s in (-1, 1) for k in range(1, 9)]
altar = [B(-2.2, 64, 2.2, 65.4)]
S = 14; X0, X1, Y0, Y1 = -43, 43, -13, 118; tx = lambda x: (x-X0)*S; ty = lambda y: (Y1-y)*S
def path(g):
    gs = getattr(g, 'geoms', [g]); return ''.join('M'+' L'.join(f'{tx(x):.1f},{ty(y):.1f}' for x, y in r.coords)+'Z' for p in gs for r in [p.exterior, *p.interiors])
o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {(X1-X0)*S} {(Y1-Y0)*S}" font-family="Helvetica,Arial"><rect width="100%" height="100%" fill="#fff"/>']
L = lambda a, b, c, d, st='stroke="#777" stroke-width="1.3" stroke-dasharray="7 5"': o.append(f'<line x1="{tx(a):.1f}" y1="{ty(b):.1f}" x2="{tx(c):.1f}" y2="{ty(d):.1f}" {st}/>')
for s in (-1, 1):
    L(s*m, 0, s*m, 10*m)
    for k in range(1, 8): L(s*m, k*m, s*2*m, k*m)
    for k in range(8): L(s*m, k*m, s*2*m, k*m+m, 'stroke="#bbb" stroke-width="1"'); L(s*2*m, k*m, s*m, k*m+m, 'stroke="#bbb" stroke-width="1"')
for y in (8*m, 10*m): L(-m, y, m, y)
for cx, cy, r in ((0, 9*m, m), (-23.5, 63.3, 5.5), (23.5, 63.3, 5.5), (-31.8, 63.3, 1.7), (31.8, 63.3, 1.7)): o.append(f'<circle cx="{tx(cx)}" cy="{ty(cy)}" r="{r*S}" fill="none" stroke="#777" stroke-width="1.3" stroke-dasharray="7 5"/>')
for i in range(8): a = math.pi/8+i*math.pi/4; L(0, octo_c[1], 13.2/math.cos(math.pi/8)*math.cos(a), octo_c[1]+13.2/math.cos(math.pi/8)*math.sin(a))
o.append(f'<path d="{path(solid)}" fill="#111" fill-rule="evenodd"/>')
for w in win:
    x0, y0, x1, y1 = w.intersection(church.buffer(.8, join_style=2)).bounds
    for x in (15.4, 16.2): s = 1 if x0+x1 > 0 else -1; L(s*x, y0, s*x, y1, 'stroke="#111" stroke-width="1.6"')
for p in piers+pil: o.append(f'<path d="{path(p)}" fill="#111"/>')
for p in altar: o.append(f'<path d="{path(p)}" fill="#fff" stroke="#111" stroke-width="2"/>')
for i in range(3): e = -1.2-i*.7; L(-18+0, e, 18, e, 'stroke="#111" stroke-width="1.2"')
T = lambda x, y, t, z=15, w='normal', an='middle': o.append(f'<text x="{tx(x):.0f}" y="{ty(y):.0f}" font-size="{z}" font-weight="{w}" text-anchor="{an}" stroke="#fff" stroke-width="5" paint-order="stroke" fill="#111">{t}</text>')
T(0, 20, 'NAVE'); T(0, 50, 'CRUCERO'); T(-23.5, 63, 'SACRISTÍA VIEJA', 13); T(23.5, 63, 'SACRISTÍA NUEVA', 13); T(0, 60.5, 'PRESBITERIO', 13); T(0, 86, 'CAPILLA DE LOS PRÍNCIPES', 14)
T(-41, 113.5, 'SAN LORENZO · FLORENCIA', 30, 'bold', 'start'); T(-41, 110.6, 'Filippo Brunelleschi, desde 1421 · Sacristía Nueva: Miguel Ángel · planta esquemática', 16, 'normal', 'start')
for i in range(4): o.append(f'<rect x="{tx(-41+5*i)}" y="{ty(-9)}" width="{5*S}" height="8" fill="{"#111" if i%2==0 else "#fff"}" stroke="#111"/>')
for v in (0, 5, 10, 20): T(-41+v, -8.4, str(v)+(' m' if v == 20 else ''), 13)
T(41, -10.4, 'Dibujo: Blackline CAD', 12, 'normal', 'end')
open(sys.argv[1], 'w').write('\n'.join(o)+'</svg>')
