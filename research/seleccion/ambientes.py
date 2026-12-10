"""Ambientes completos en planta, armados con los muebles de la colección. Cada uno se revisa: nada se pisa ni tapa puertas."""
from muebles import *
from lib import Dw
from shapely.geometry import box
E_ = .15
def medir(f): q = Dw(0, 0); return f(q)
class Amb:
    """vanos: ('P',muro,pos,ancho[,lado]) puerta · ('V',muro,pos,ancho) ventana · ('H',muro,pos,ancho) paso libre. muro N/S/E/O."""
    def __init__(s, W, D, vanos, int_=(), nombre=""):
        s.W, s.D, s.b = W, D, Dw(W, D); s.cajas = []; s.err = []; b = s.b
        hueco = []; 
        for v in vanos:
            m, p, a = v[1:4]; hueco.append({"N": box(p, D-.01, p+a, D+E_+.01), "S": box(p, -E_-.01, p+a, .01), "O": box(-E_-.01, p, .01, p+a), "E": box(W-.01, p, W+E_+.01, p+a)}[m])
        g = box(-E_, -E_, W+E_, D+E_).difference(box(0, 0, W, D))
        for h in hueco: g = g.difference(h)
        for r in int_: g = g.union(box(*r))
        for x in getattr(g, "geoms", [g]):
            # poché: polígono simple por tramo
            if x.interiors: 
                for part in (box(-9, -9, W/2, 99), box(W/2, -9, 99, 99)):
                    y = x.intersection(part)
                    for z in getattr(y, "geoms", [y]): b.poly(list(z.exterior.coords)[:-1], True, "MURO", True)
            else: b.poly(list(x.exterior.coords)[:-1], True, "MURO", True)
        for v in vanos:
            m, p, a = v[1:4]; q = {"N": b.at(p, D), "S": b.at(p+a, 0, 180), "O": b.at(0, p, 90), "E": b.at(W, p+a, 270)}[m]  # local: x a lo largo, y hacia afuera
            if v[0] == "V": q.r(0, 0, a, E_, "DETALLE"); q.l(0, E_/2-.015, a, E_/2-.015); q.l(0, E_/2+.015, a, E_/2+.015)
            if v[0] == "P":
                izq = len(v) < 5 or v[4] == "i"
                if izq: q.r(0, -a, .035, a, "CONTORNO"); q.a(0, 0, a, -90, 0)
                else: q.r(a-.035, -a, .035, a, "CONTORNO"); q.a(a, 0, a, 180, 270)
                zona = {"N": box(p, D-a, p+a, D), "S": box(p, 0, p+a, a), "O": box(0, p, a, p+a), "E": box(W-a, p, W, p+a)}[m]; s.cajas.append(("puerta", zona))
    def pon(s, f, muro=None, pos=0, xy=None, rot=0, tapa=True, libre=False):
        w, d = medir(f); W, D = s.W, s.D
        if xy: x, y = xy; rot = rot; w2, d2 = (w, d) if rot % 180 == 0 else (d, w); base = {0: (x, y), 90: (x+d, y), 180: (x+w, y+d), 270: (x, y+w)}[rot]; caja = box(x, y, x+w2, y+d2)
        else:
            base, rot, caja = {"N": ((pos, D-d), 0, box(pos, D-d, pos+w, D)), "S": ((pos+w, d), 180, box(pos, 0, pos+w, d)), "O": ((d, pos), 90, box(0, pos, d, pos+w)), "E": ((W-d, pos+w), 270, box(W-d, pos, W, pos+w))}[muro]
        b = s.b
        if tapa and any(n == "alf" for n, _ in s.cajas): b.sobre(lambda q: f(q.at(*base, rot)))
        else: f(b.at(*base, rot))
        if not libre:
            for n, c in s.cajas:
                if n != "alf" and c.intersection(caja).area > .012: s.err.append(f"{n} pisado {c.intersection(caja).area:.2f}")
            if not box(-.03, -.03, W+.03, D+.03).contains(caja): s.err.append("fuera")
            s.cajas.append(("mueble", caja))
        return s
    def alf(s, x, y, w, d): alfombra(s.b.at(x, y), w, d); s.cajas.append(("alf", box(x, y, x+w, y+d))); return s
    def fin(s, t):
        b, W, D = s.b, s.W, s.D; h = .13
        for y, a, c in ((-E_-.35, 0, W),): b.l(a, y, c, y); [b.l(x-.05, y-.05, x+.05, y+.05) for x in (a, c)]; [b.l(x, y+.08, x, y-.08) for x in (a, c)]; b.tx(W/2, y-.13, .13, f"{W:.2f}".replace(".", ","))
        x = -E_-.35; b.l(x, 0, x, D); [b.l(x-.05, y-.05, x+.05, y+.05) for y in (0, D)]; [b.l(x-.08, y, x+.08, y) for y in (0, D)]; b.tx(x-.22, D/2, .13, f"{D:.2f}".replace(".", ","))
        return b
P, V, H = (lambda m, p, a=.8, l="i": ("P", m, p, a, l)), (lambda m, p, a: ("V", m, p, a)), (lambda m, p, a: ("H", m, p, a))
mk = lambda f, *a: (lambda b: f(b, *a))
A = []
def add(id, es, en, cat, a): A.append((id, es, en, cat, a))
# ---------- dormitorios
a = Amb(3.6, 3.5, [P("E", .1, .8), V("O", 1.0, 1.4)]); a.alf(.4, .75, 2.3, 1.5); a.pon(mk(cama, 1.6), "N", .72).pon(mesaluz, "N", .18).pon(mesaluz, "N", 2.36).pon(mk(placard, 2.4), "S", .1); add("dorm-01", "Dormitorio principal con placard", "Main bedroom with wardrobe", "bedroom", a)
a = Amb(4.4, 4.2, [P("S", 3.5, .8, "d"), V("O", 1.2, 1.8)]); a.alf(.55, 1.0, 3.0, 2.0); a.pon(mk(cama, 2.0, 2.1), "N", 1.1).pon(mesaluz, "N", .5).pon(mesaluz, "N", 3.2).pon(mk(placard, 2.7), "S", .1).pon(sillon, None, xy=(3.45, 1.4), rot=270); add("dorm-02", "Dormitorio en suite amplio con sillón", "Large bedroom with armchair", "bedroom", a)
a = Amb(3.4, 3.4, [P("S", 2.5, .8, "d"), V("N", 1.15, 1.1)]); a.alf(1.1, 1.1, 1.2, 1.6); a.pon(mk(cama, .9, 2.0), xy=(.0, 2.4-1.0), rot=0).pon(mk(cama, .9, 2.0), xy=(2.5, 1.4), rot=0).pon(mk(placard, 1.8), "S", .1); add("dorm-03", "Dormitorio doble para chicos", "Twin children's bedroom", "bedroom", a)
a = Amb(2.9, 3.6, [P("S", 2.0, .8, "d"), V("N", 1.2, 1.4)]); a.pon(mk(cama, .9, 2.0), xy=(0, 1.6)).pon(escritorio, None, xy=(2.9-1.15, 1.9), rot=270).pon(mk(placard, 1.6), "S", .1); add("dorm-04", "Dormitorio juvenil con escritorio", "Teen bedroom with desk", "bedroom", a)
a = Amb(3.0, 3.0, [P("S", .1, .8), V("N", .9, 1.2)]); a.alf(.85, .95, 1.4, 1.2); a.pon(cuna, "O", 1.5).pon(sillon, xy=(2.1, 2.1), rot=270).pon(mk(placard, 1.6), "E", .1); add("dorm-05", "Cuarto de bebé", "Nursery", "bedroom", a)
a = Amb(6.4, 4.2, [P("S", .15, .85), V("N", 1.1, 1.8), V("E", 2.9, .6)], [(4.0, 0, 4.1, 1.25), (4.0, 2.05, 4.1, 4.2), (4.1, 2.05, 4.75, 2.15), (5.5, 2.05, 6.4, 2.15)]); a.alf(.55, 1.2, 2.9, 1.7); a.pon(mk(cama, 1.8, 2.1), "N", 1.0).pon(mesaluz, "N", .4).pon(mesaluz, "N", 2.9).pon(mk(placard, 2.0), "E", .0).pon(mk(vanitory, 1.1, 1), xy=(5.2, 3.7)).pon(mk(ducha, .9, .9), xy=(4.1, 3.3)).pon(inodoro, None, xy=(5.7, 2.25), rot=270).pon(mk(rack, 1.6), xy=(1.3, 0), rot=180); add("dorm-06", "Suite con vestidor y baño", "Suite with dressing room and bath", "bedroom", a)
a = Amb(3.2, 4.0, [P("E", .1, .8), V("N", .9, 1.4)]); a.pon(mk(cama, 1.4, 1.98), "O", 1.2).pon(mesaluz, xy=(0, 2.65), rot=90).pon(mk(placard, 2.1), "S", .05).pon(escritorio, "E", 1.9); add("dorm-07", "Dormitorio con estudio", "Bedroom with study", "bedroom", a)
# ---------- estar y comedor
a = Amb(4.4, 4.6, [H("S", 3.2, 1.0), V("N", 1.1, 2.2)]); a.alf(.9, 1.1, 2.7, 2.3); a.pon(mk(sofa, 3, 2.3), "O", 1.1).pon(ratona, xy=(1.45, 1.7), rot=90).pon(sillon, xy=(2.0, 3.2)).pon(mk(rack, 2.0), "E", 1.25); add("estar-01", "Estar con sofá y sillón", "Living room with sofa and armchair", "living", a)
a = Amb(4.6, 4.8, [H("S", .3, 1.1), V("E", 1.2, 2.2)]); a.alf(.9, 1.3, 2.9, 1.9); a.pon(sofaL, "N", .1).pon(ratonas, xy=(.7, 2.0)).pon(relax, xy=(3.3, 1.2), rot=180).pon(mk(rack, 2.0), "S", 1.7); add("estar-02", "Estar con sofá en L", "Living room with sectional sofa", "living", a)
a = Amb(4.4, 7.4, [P("S", .2, .9), V("N", .9, 2.6), V("E", 1.0, 1.6)]); a.alf(1.0, 4.0, 2.4, 2.3); a.pon(mk(sofa, 3, 2.3), "O", 4.0).pon(ratona, xy=(1.5, 4.6), rot=90).pon(mk(rack, 2.0), "E", 4.15).pon(sillon, xy=(1.75, 6.1)).pon(mk(mesa, 6, 1.6), xy=(1.2, 1.4)); add("estar-03", "Estar comedor", "Living and dining room", "living", a)
a = Amb(3.6, 4.2, [H("S", 1.2, 1.2), V("N", .9, 1.8)]); a.pon(mk(mesa, 8, 2.1, 1.0), xy=(.88, .95), rot=90); add("comedor-01", "Comedor para ocho", "Dining room for eight", "living", a)
a = Amb(3.4, 3.4, [H("O", .3, 1.0), V("E", .9, 1.6)]); a.pon(mk(redonda, 6, .65), xy=(.63, .75)); add("comedor-02", "Comedor con mesa redonda", "Dining room with round table", "living", a)
a = Amb(5.2, 5.2, [H("S", .3, 1.2), V("N", .8, 1.4), V("N", 3.0, 1.4), V("E", 1.8, 1.6)]); a.alf(.95, 1.9, 2.4, 2.4); a.pon(mk(sofa, 3, 2.2), "O", 2.0).pon(ratona, xy=(1.4, 2.5), rot=90).pon(sillon, xy=(2.6, 2.0), rot=270).pon(sillon, xy=(2.6, 3.2), rot=270).pon(piano, xy=(3.6, .75), rot=0); add("estar-04", "Sala con piano", "Music and living room", "living", a)
# ---------- cocinas
a = Amb(3.7, 2.2, [P("S", 2.7, .8, "d"), V("N", .3, 1.1)]); a.pon(mk(linea, 3.6), "N", .05); add("cocina-01", "Cocina lineal", "Single-wall kitchen", "kitchen", a)
a = Amb(3.6, 3.3, [P("S", 2.6, .8, "d"), V("N", .9, 1.2)]); a.pon(mk(cocinaL, 2.8, 2.2), xy=(0, 1.1)); add("cocina-02", "Cocina en L", "L-shaped kitchen", "kitchen", a)
a = Amb(2.9, 3.4, [P("S", 1.05, .8), V("N", .9, 1.1)]); a.pon(mk(cocinaU, 2.9, 2.5), xy=(0, .9)); add("cocina-03", "Cocina en U", "U-shaped kitchen", "kitchen", a)
a = Amb(4.8, 4.4, [H("S", 3.5, 1.1), V("N", .6, 1.6), V("O", 1.0, 1.4)]); a.pon(mk(linea, 4.2, True, True), "N", .3).pon(mk(isla, 2.4, .95, 4, None), xy=(1.1, 1.05)); add("cocina-04", "Cocina con isla y desayunador", "Kitchen with island", "kitchen", a)
a = Amb(2.5, 4.2, [P("S", .85, .8), V("N", .85, .8)]); a.pon(mk(linea, 3.0), "O", 1.0).pon(mk(bajo, 3.0), "E", 1.0); add("cocina-05", "Cocina paralela", "Galley kitchen", "kitchen", a)
a = Amb(4.0, 5.2, [P("S", 3.0, .8, "d"), V("N", .5, 1.4), V("O", 1.0, 1.6)]); a.pon(mk(cocinaL, 3.0, 2.2), xy=(0, 3.0)).pon(mk(mesa, 6, 1.6), xy=(.4, .75)); add("cocina-06", "Cocina comedor diario", "Eat-in kitchen", "kitchen", a)
# ---------- baños (inodoro y bidet juntos sobre una pared lateral; lavatorio en otra)
a = Amb(1.4, 1.9, [P("S", .1, .7), V("N", .45, .5)]); a.pon(inodoro, "E", 1.1).pon(lavatorio, "N", .1); add("bano-01", "Toilette", "Powder room", "bathroom", a)
a = Amb(1.6, 2.6, [P("S", .1, .75), V("N", .5, .6)]); a.pon(mk(ducha, 1.6, .9), "N", 0).pon(inodoro, "E", 1.15).pon(mk(vanitory, .7, 1, .45), "O", .95); add("bano-02", "Baño compacto con ducha", "Compact shower bathroom", "bathroom", a)
a = Amb(1.9, 2.8, [P("S", .1, .8), V("N", .65, .6)]); a.pon(mk(banera, 1.9, .75), "N", 0).pon(inodoro, "E", 1.5).pon(bidet, "E", 1.0).pon(mk(vanitory, .9), "O", .98); add("bano-03", "Baño completo con bañera", "Full bathroom with tub", "bathroom", a)
a = Amb(2.8, 3.2, [P("S", .1, .8), V("N", 1.0, .8)]); a.pon(mk(banera, 1.75, .8), "N", 0).pon(mk(ducha, 1.0, 1.1), xy=(1.8, 2.1)).pon(inodoro, "E", 1.25).pon(bidet, "E", .7).pon(mk(vanitory, 1.3, 2), "O", 1.0); add("bano-04", "Baño principal con bañera y ducha", "Main bathroom with tub and shower", "bathroom", a)
a = Amb(3.4, 3.2, [P("S", .1, .8), V("N", 1.1, 1.2)]); a.pon(exenta, "N", .85).pon(inodoros, "E", 1.5).pon(bidet, "E", .95).pon(mk(vanitory, 1.5, 2), "O", .95); add("bano-05", "Baño en suite con bañera exenta", "Ensuite with freestanding tub", "bathroom", a)
a = Amb(2.3, 2.5, [P("S", .1, .9), V("N", .85, .6)]); a.pon(inodoro, "E", .55).pon(mk(walkin, 1.2, 1.0), xy=(1.1, 1.5)).pon(lavatorio, "O", 1.2); add("bano-06", "Baño accesible", "Accessible bathroom", "bathroom", a)
# ---------- oficina
a = Amb(3.2, 3.2, [P("S", .1, .8), V("N", .8, 1.6)]); a.alf(.5, 1.2, 2.2, 1.7); a.pon(mk(escritorio, 1.8, .8), "E", .8).pon(sillon, xy=(.2, 2.0), rot=90); add("estudio-01", "Estudio en casa", "Home office", "office", a)
a = Amb(5.0, 3.8, [P("S", .15, .9), V("N", .8, 3.2)]); a.pon(mk(reunion, 8), xy=(.35, .98)); add("estudio-02", "Sala de reunión", "Meeting room", "office", a)
