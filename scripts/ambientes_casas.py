"""Casas propias de Blackline en más de una planta (26 dic 2026). Las plantas van una al lado de la otra en la misma hoja,
con su título y su nivel, como se dibujan en obra: Axo las reconoce, las encima por la escalera y les pone la losa entre pisos.
Coordenadas interiores en metros: x de izquierda a derecha, y desde el frente (la calle abajo) hacia el fondo."""
from shapely.geometry import Polygon
import ambientes_kit
ambientes_kit.LAYERS.setdefault('VEHICULOS', (8, 18)); ambientes_kit.LAYERS.setdefault('VEGETACION', (3, 13)); ambientes_kit.LAYERS.setdefault('BARANDAS', (8, 18))
C = 'house'
CARS = {}   # id → [(x, y)] autos de la cochera: van al DXF como bloque AUTO, que Axo reconoce por su nombre

def car_shapes():
    """Auto moderno visto desde arriba, 1,85 × 4,60, con el frente hacia +y: carrocería redondeada, parabrisas, techo,
    luneta, espejos, capó, ópticas y puertas. Lo usan la miniatura y el bloque AUTO del DXF. [(puntos, cerrado)]"""
    import math
    def rr(x0, y0, x1, y1, rb, rt, n=8):
        P = []
        for cx, cy, r, a in ((x1 - rb, y0 + rb, rb, -90), (x1 - rt, y1 - rt, rt, 0), (x0 + rt, y1 - rt, rt, 90), (x0 + rb, y0 + rb, rb, 180)):
            for i in range(n + 1):
                t = math.radians(a + 90 * i / n); P.append((round(cx + r * math.cos(t), 4), round(cy + r * math.sin(t), 4)))
        return P
    S = [(rr(-.925, 0, .925, 4.6, .30, .55), True),                                     # carrocería: cola recta, trompa redondeada
         ([(-.66, 2.60), (.66, 2.60), (.80, 3.16), (-.80, 3.16)], True),                 # parabrisas
         (rr(-.68, 1.34, .68, 2.56, .10, .10, 4), True),                                  # techo
         ([(-.72, .92), (.72, .92), (.66, 1.30), (-.66, 1.30)], True),                    # luneta
         (rr(-1.06, 2.86, -.925, 3.04, .04, .04, 3), True), (rr(.925, 2.86, 1.06, 3.04, .04, .04, 3), True),   # espejos
         ([(-.56, 3.30), (-.42, 4.30)], False), ([(.56, 3.30), (.42, 4.30)], False),       # nervios del capó
         ([(-.86, 4.22), (-.52, 4.50)], False), ([(.86, 4.22), (.52, 4.50)], False),       # ópticas
         ([(-.86, .16), (-.56, .05)], False), ([(.86, .16), (.56, .05)], False),           # faros traseros
         ([(-.925, 2.20), (-.80, 2.20)], False), ([(.925, 2.20), (.80, 2.20)], False),     # puertas
         ([(-.925, 1.20), (-.80, 1.20)], False), ([(.925, 1.20), (.80, 1.20)], False)]
    return S

def car(r, x, y):
    """Auto moderno visto desde arriba, 1,85 × 4,60, con el frente hacia +y."""
    r.at(x, y)
    for P, c in car_shapes(): r.poly('VEHICULOS', P, c, c)
    r.at(0, 0)

def cars_dxf(path, P):
    """Suma al DXF el bloque AUTO y lo inserta en cada lugar de la cochera."""
    import ezdxf
    d = ezdxf.readfile(path); b = d.blocks.new('AUTO'); a = {'layer': '0'}
    for Q, c in car_shapes(): b.add_lwpolyline(Q, close=c, dxfattribs=a)
    m = d.modelspace()
    for x, y in P: m.add_blockref('AUTO', (x, y), dxfattribs={'layer': 'VEHICULOS'})
    d.saveas(path)

def add(room, base):
    def shell(r, P, ox, t=.20):
        """Muro exterior siguiendo el contorno P (corrido ox en x), hacia afuera."""
        g = Polygon([(x + ox, y) for x, y in P]); r.w.append(g.buffer(t, join_style=2).difference(g))


    def titulo(r, ox, t, nivel):
        r.at(0, 0); r.text(t, ox + 5.5, -2.35, .40); r.text(nivel, ox + 5.5, -2.95, .22)

    @room('amb-casa-2p-01', 'Casa en dos plantas con cochera para dos autos, tres dormitorios y cubierta verde',
          'Two-storey house with double carport, three bedrooms and green roof', C, 11.0, 14.0, .20)
    def f(r):
        r.w.clear(); OX = 15.0; t = .15; h = t / 2
        W = lambda x0, y0, x1, y1: r.wall(x0, y0, x1, y1)
        # ---------- PLANTA BAJA ----------
        shell(r, [(0, 0), (11, 0), (11, 14), (0, 14)], 0)
        r.cut(6.0 + h, -.25, 11.25, 0)                           # cochera abierta al frente
        r.cut(11.0, -.25, 11.25, .6)                             # pilar suelto en la esquina de la cochera
        r.wall(10.75, 0, 11.20, .45)
        W(0, 4.0 - h, 6.0, 4.0 + h); r.cut(3.6, 3.9, 4.5, 4.1); r.door(3.6, 4.0, .9, 0, 90)          # estar → hall
        W(6.0 - h, 0, 6.0 + h, 10.0); r.cut(5.9, 5.6, 6.1, 6.45); r.door(6.0, 5.6, .85, 90, -90)        # hall → estudio
        r.cut(5.9, 8.75, 6.1, 9.45); r.door(6.0, 8.75, .7, 90, -90)                                    # pasillo → toilette
        W(6.0, 5.0 - h, 11.0, 5.0 + h); r.cut(9.5, 4.9, 10.35, 5.1); r.door(9.5, 5.0, .85, 0, 90)      # cochera → estudio
        W(2.6 - h, 4.0, 2.6 + h, 8.5); r.cut(2.5, 4.0 + h, 2.7, 5.35)                                  # escalera abierta al hall
        W(0, 8.5 - h, 2.6, 8.5 + h); W(6.0, 8.5 - h, 11.0, 8.5 + h)
        W(0, 10.45 - h, 2.4, 10.45 + h); W(6.0, 10.0 - h, 11.0, 10.0 + h); r.cut(9.2, 9.9, 9.95, 10.1); r.door(9.95, 10.0, .75, 180, -90)
        W(2.4 - h, 8.5, 2.4 + h, 10.45); r.cut(2.3, 8.75, 2.5, 9.45); r.door(2.4, 9.45, .7, -90, 90)    # pasillo → baño
        W(8.2 - h, 8.5, 8.2 + h, 10.0)
        # vanos: puerta de entrada, ventanas
        r.cut(4.7, -.25, 5.65, 0); r.door(5.65, 0, .95, 180, -90)
        r.win((.8, -.2, 3.8, 0), 0, 0, 2); r.win((-.2, 1.0, 0, 3.0), 0, 0, 2); r.win((-.2, 5.6, 0, 7.4), 0, 0, 1); r.win((-.2, 8.85, 0, 9.55), 0, 0, 1)
        r.win((11.0, 5.4, 11.2, 7.4), 0, 0, 2); r.win((11.0, 8.9, 11.2, 9.6), 0, 0, 1); r.win((11.0, 11.0, 11.2, 13.0), 0, 0, 2)
        r.win((.8, 14.0, 5.2, 14.2), 0, 0, 4); r.win((6.6, 14.0, 8.6, 14.2), 0, 0, 2)
        # escalera: dos tramos de 8 pedadas de 0,28 y descanso al fondo; se sube por el tramo de la derecha
        r.stairs(1.38, 5.10, 2.48, 7.34, 8); r.stairs(.08, 5.10, 1.18, 7.34, 8); r.at(0, 0); r.line('ESCALERA', (1.93, 5.25), (1.93, 7.0)); r.poly('ESCALERA', [(1.83, 6.82), (1.93, 7.0), (2.03, 6.82)], False, False); r.text('Sube', 1.93, 4.80, .14)
        # estar
        r.sofa(0.0, 2.0, -90, 2.3); r.table(1.55, 2.0, .38); r.armchair(3.4, 1.2, 60); r.armchair(3.4, 2.8, 120); r.tv(6.0 - h, 2.0, 90, 1.6); r.rug(.9, .7, 4.0, 3.3)
        # cocina comedor estar del fondo
        r.fridge(6.6, 14.0, 180); r.top(7.0, 13.38, 10.92, 14.0); r.sink(8.4, 14.0, 180, .8, .45, 2); r.hob(10.0, 14.0, 180)
        r.top(7.4, 11.4, 9.8, 12.3); r.stool(7.9, 11.0); r.stool(8.6, 11.0); r.stool(9.3, 11.0)
        r.dining(.9, 11.2, 4.3, 12.4, 3)
        # baños, lavadero, estudio
        r.shower(0, 8.5 + h, .90, 10.45 - h, 'W'); r.glass(.90, 8.5 + h, .90, 10.45 - h); r.wc(1.24, 10.45 - h, 180, False); r.bidet(1.90, 10.45 - h, 180); r.basin(1.55, 8.5 + h, 0, .5, .36, .07)
        r.wc(8.2 - h, 9.0, 90); r.basin(6.9, 10.0 - h, 180, .45, .34, .07)
        r.top(8.2 + h, 8.5 + h, 9.2, 10.0 - h); r.sink(8.2 + h, 9.2, -90, .5, .42, 1)
        r.desk(8.4, 7.75, 10.92, 8.5 - h); r.chair(9.65, 7.35, 0); r.closet(10.32, 5.0 + h, 10.92, 7.2, .6, False)
        CARS['amb-casa-2p-01'] = [(7.25, .2), (9.75, .2)]
        r.at(0, 0)
        for t_, x, y in [('Estar', 2.4, 3.55), ('Hall', 4.3, 7.2), ('Escalera', 1.3, 4.45), ('Estudio', 8.5, 6.6), ('Cochera', 8.5, .55), ('Baño', 1.6, 9.45),
                         ('Toilette', 7.1, 8.85), ('Lavadero', 10.1, 8.85), ('Cocina comedor', 5.5, 12.9)]:
            r.text(t_, x, y, .18)
        r.cota('h', -.85, [0, 2.6, 6.0, 11.0]); r.cota('h', -1.35, [0, 11.0])
        r.cota('v', -.85, [0, 4.0, 8.5, 10.45, 14.0]); r.cota('v', -1.35, [0, 14.0])
        titulo(r, 0, 'PLANTA BAJA', 'N.P.T. +0,00')
        # ---------- PLANTA ALTA ----------
        X = lambda v: v + OX
        WA = lambda x0, y0, x1, y1: r.wall(X(x0), y0, X(x1), y1)
        CA = lambda x0, y0, x1, y1: r.cut(X(x0), y0, X(x1), y1)
        shell(r, [(0, 4), (6, 4), (6, 0), (11, 0), (11, 12), (0, 12)], OX)
        WA(2.6 - h, 4.0, 2.6 + h, 8.5); CA(2.5, 4.0, 2.7, 5.35)                                      # escalera abierta al hall
        WA(0, 8.5 - h, 11.0, 8.5 + h); CA(3.2, 8.4, 4.0, 8.6); r.door(X(3.2), 8.5, .8, 0, 90)          # hall → dormitorio principal
        CA(5.15, 8.4, 5.95, 8.6); r.door(X(5.95), 8.5, .8, 180, -90)                                 # hall → dormitorio 2
        WA(5.0 - h, 8.5, 5.0 + h, 12.0)
        WA(6.0 - h, 4.0, 6.0 + h, 8.5); CA(5.9, 4.35, 6.1, 5.15); r.door(X(6.0), 4.35, .8, 90, -90)  # hall → dormitorio 3
        CA(5.9, 6.75, 6.1, 7.45); r.door(X(6.0), 6.75, .7, 90, -90)                                  # hall → baño
        WA(6.0, 5.6 - h, 11.0, 5.6 + h); CA(9.6, 5.5, 10.3, 5.7); r.door(X(9.6), 5.6, .7, 0, -90)      # dormitorio 3 → su baño
        WA(8.5 - h, 5.6, 8.5 + h, 8.5)
        CA(3.4, 3.75, 4.9, 4.0); r.door(X(3.4), 4.0, .75, 0, -90, True); r.door(X(4.9), 4.0, .75, 180, 90, True)   # hall → terraza
        r.win((X(1.0), 12.0, X(4.0), 12.2), 0, 0, 2); r.win((X(-.2), 9.5, X(0), 11.0), 0, 0, 1); r.win((X(6.0), 12.0, X(9.6), 12.2), 0, 0, 2); r.win((X(11.0), 9.5, X(11.2), 11.0), 0, 0, 1)
        r.win((X(7.0), -.2, X(10.0), 0), 0, 0, 2); r.win((X(11.0), 1.0, X(11.2), 3.0), 0, 0, 2); r.win((X(11.0), 6.6, X(11.2), 7.6), 0, 0, 1); r.win((X(-.2), 5.6, X(0), 7.4), 0, 0, 1)
        r.stairs(X(1.38), 5.10, X(2.48), 7.34, 8); r.stairs(X(.08), 5.10, X(1.18), 7.34, 8); r.at(0, 0); r.line('ESCALERA', (X(.63), 7.0), (X(.63), 5.25)); r.poly('ESCALERA', [(X(.53), 5.43), (X(.63), 5.25), (X(.73), 5.43)], False, False); r.text('Baja', X(1.93), 4.80, .14)
        r.rect('BARANDAS', X(.08), 7.34, X(2.48), 7.40)
        # dormitorios
        r.bed(X(2.5), 12.0, 180, 1.6); r.night(X(1.3), 12.0, 180, .45); r.night(X(3.7), 12.0, 180, .45); r.closet(X(0), 8.5 + h, X(.62), 10.6, .6, False)
        r.bed(X(8.0), 12.0, 180, 1.4); r.night(X(6.9), 12.0, 180, .42); r.night(X(9.1), 12.0, 180, .42); r.closet(X(10.38), 8.5 + h, X(11.0), 10.6, .6, False)
        r.bed(X(11.0), 2.4, 90, 1.4); r.night(X(11.0), 1.3, 90, .42); r.night(X(11.0), 3.5, 90, .42); r.closet(X(6.0 + h), 0, X(6.67), 3.6, .6, False)
        # baños de arriba
        r.basin(X(6.85), 8.5 - h, 180, .5, .36, .07); r.shower(X(7.45), 7.45, X(8.5 - h), 8.5 - h, 'N'); r.glass(X(7.45), 7.45, X(8.5 - h), 7.45); r.wc(X(8.5 - h), 6.3, 90)
        r.basin(X(9.6), 8.5 - h, 180, .55, .36, .07); r.wc(X(11.0), 7.7, 90); r.shower(X(8.5 + h), 5.6 + h, X(9.5), 6.75, 'S'); r.glass(X(9.5), 5.6 + h, X(9.5), 6.75)
        # terraza y cubierta verde
        r.at(0, 0); r.rect('BARANDAS', X(-.20), -.20, X(6.0), -.12); r.rect('BARANDAS', X(-.20), -.12, X(-.12), 3.80)
        r.armchair(X(1.0), 2.6, 120); r.armchair(X(1.0), 1.2, 60); r.table(X(1.95), 1.9, .3); r.table(X(4.3), 1.8, .4); r.chair(X(4.3), 1.15, 0); r.chair(X(4.3), 2.45, 180); r.plant(X(5.5), .35, .3)
        r.at(0, 0); r.rect('VEGETACION', X(-.2), 12.2, X(11.2), 14.2)
        for i in range(1, 22): x = -.2 + i * .52; r.line('VEGETACION', (X(x), 12.2), (X(x - 1.0), 14.2) if x - 1.0 > -.2 else (X(-.2), 12.2 + (x + .2) * 2.0))
        r.at(0, 0)
        for t_, x, y in [('Dormitorio principal', 2.5, 9.1), ('Dormitorio 2', 8.0, 9.1), ('Dormitorio 3', 8.5, 4.6), ('Hall', 4.3, 7.2), ('Baño', 7.25, 6.2),
                         ('Baño', 10.0, 7.1), ('Terraza', 3.0, 3.35), ('Cubierta verde', 5.5, 13.2), ('Escalera', 1.3, 4.45)]:
            r.text(t_, X(x), y, .18)
        r.cota('h', -.85, [X(0), X(6.0), X(11.0)]); r.cota('h', -1.35, [X(0), X(11.0)])
        r.cota('v', 11.0 + OX + .85, [0, 4.0, 5.6, 8.5, 12.0, 14.0]); r.cota('v', 11.0 + OX + 1.35, [0, 14.0])
        titulo(r, OX, 'PLANTA ALTA', 'N.P.T. +3,20')

if __name__ == '__main__':
    # Sólo las casas: dibuja cada una y la suma al índice sin tocar los demás ambientes ni las vistas de baños.
    import sys, os, json
    sys.argv = sys.argv[:1]; import ambientes as A, ambientes_casas as M   # el módulo que usó ambientes, con sus autos
    I = os.path.join(A.OUT, 'index.json'); D = json.load(open(I)); have = {x['id']: i for i, x in enumerate(D['items'])}
    n = lambda v, s: (f'{v:.2f}').replace('.', s)
    for id, es, en, cat, W, Dp, t, f in A.L:
        if not id.startswith('amb-casa-'): continue
        r = A.Room(); r.shell(W, Dp, t); f(r); r.dxf(f'{A.OUT}/{id}.dxf', .13); M.cars_dxf(f'{A.OUT}/{id}.dxf', M.CARS.get(id, []))
        for x, y in M.CARS.get(id, []): M.car(r, x, y)
        r.svg(f'{A.OUT}/{id}.svg', .13)
        it = dict(id=id, es=f'{es} · {n(W, ",")} × {n(Dp, ",")} m', en=f'{en} · {n(W, ".")} × {n(Dp, ".")} m', cat=cat, type='room', w=W, d=Dp)
        if id in have: D['items'][have[id]] = it
        else: D['items'].insert(next(i for i, x in enumerate(D['items']) if x['id'] == 'amb-depto-02') + 1, it)
    json.dump(D, open(I, 'w'), ensure_ascii=False, indent=0); print(len(D['items']), 'ambientes')
