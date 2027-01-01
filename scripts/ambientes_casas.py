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


    # ---------- Cuatro casas en lote angosto (30 dic 2026) ----------
    # Programa de las láminas de referencia (lote angosto, cochera doble, patios, tres dormitorios arriba), con dibujo propio:
    # la escalera en U queda en el mismo lugar en las dos plantas, así Axo las encima por ella.
    def lote(r, id, W, estudio=False, patio=False, galeria=False, OXG=4.5):
        r.w.clear(); t = .15; h = t / 2; OX = W + OXG; D = 14.0
        Wl = lambda x0, y0, x1, y1: r.wall(x0, y0, x1, y1)
        # ---------- PLANTA BAJA ----------
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], 0)
        r.cut(.15, -.25, 5.25, 0)                                                     # cochera doble abierta al frente
        Wl(5.4 - h, 0, 5.4 + h, 5.6); Wl(0, 5.6 - h, 5.4, 5.6 + h)
        r.cut(.6, 5.5, 1.4, 5.7); r.door(.6, 5.6, .8, 0, 90)                           # cochera → lavadero
        e0 = 5.4 + (W - 5.4) / 2 - .9 if W - 5.4 > 2.4 else 5.65; r.cut(e0, -.25, e0 + .95, 0); r.door(e0 + .95, 0, .95, 180, -90)   # entrada
        tx = W - 1.6; Wl(tx - h, 3.4, tx + h, 5.6 + h); Wl(tx, 3.4 - h, W, 3.4 + h); Wl(tx, 5.6 - h, W, 5.6 + h)                    # toilette
        r.cut(tx - h, 4.45, tx + h, 5.2); r.door(tx, 5.2, .7, -90, 90); r.wc(W, 4.0, 90); r.basin(W - .55, 5.6 - h, 180, .45, .34, .07)
        Wl(2.6 - h, 5.6, 2.6 + h, 9.0); Wl(0, 9.0 - h, 2.6, 9.0 + h)                   # lavadero
        r.cut(1.6, 8.9, 2.4, 9.1); r.door(2.4, 9.0, .8, 180, 90)
        r.top(1.9, 5.6 + h, 2.6 - h, 6.9); r.sink(2.6 - h, 6.25, 90, .5, .42, 1); r.washer(.05, 7.6); r.at(0, 0)
        # escalera en U: tramo de subida a la izquierda desde el estar, descanso contra la cochera, tramo de llegada a la derecha
        r.stairs(2.75, 6.76, 3.85, 9.0, 8); r.stairs(4.05, 6.76, 5.15, 9.0, 8); r.at(0, 0); r.rect('ESCALERA', 2.75, 5.6 + h, 5.15, 6.76); r.line('ESCALERA', (3.30, 8.85), (3.30, 7.0)); r.poly('ESCALERA', [(3.20, 7.18), (3.30, 7.0), (3.40, 7.18)], False, False); r.text('Sube', 3.30, 9.35, .14)
        if estudio:
            Wl(6.4 - h, 5.6, 6.4 + h, 9.0); Wl(6.4, 9.0 - h, W, 9.0 + h); r.cut(6.4 - h, 7.9, 6.4 + h, 8.7); r.door(6.4, 7.9, .8, 90, -90)
            r.desk(W - .62, 6.0, W, 8.4); r.chair(W - .95, 7.2, -90); r.ward(6.4 + h, 5.6 + h, 8.2, 6.22, 'ee', 'hinge', 'N')
        elif patio:
            px = 6.8; Wl(px - h, 5.6, px + h, 9.0); Wl(px, 9.0 - h, W, 9.0 + h); Wl(px, 5.6 - h, tx, 5.6 + h); r.win((px - h, 6.0, px + h, 8.6), 0, 0, 2); r.win((px + .4, 9.0 - h, W - .4, 9.0 + h), 0, 0, 3)
            r.at(0, 0); r.rect('PISO', px + h, 5.6 + h, W, 9.0 - h); r.plant(px + 1.0, 7.3, .45); r.plant(W - .6, 6.3, .3); r.plant(W - .6, 8.3, .3)
        else:
            r.ward(W - .6, 5.6 + h, W, 8.2, 're', 'slide', 'W')
        # estar, comedor y cocina al fondo
        r.top(0, 9.8, .62, 12.9); r.sink(0, 10.7, -90, .8, .45, 2); r.hob(0, 12.1, -90); r.fridge(0, 13.3, -90)
        r.top(1.45, 10.4, 2.35, 12.2); r.stool(2.68, 10.85, 90); r.stool(2.68, 11.75, 90)
        r.dining(3.25, 9.9, 5.05, 10.8, 3); r.sofa(W, 12.1, 90, 2.3); r.table(W - 1.75, 12.1, .38); r.armchair(W - 3.2, 13.2, -120)
        r.win((.8, 14.0, W - .8, 14.2), 0, 0, 4)
        # patio del fondo
        r.at(0, 0); r.rect('PISO', 0, 14.2, W, 17.2)
        for i in range(1, int(W / .3)): r.line('PISO', (i * .3, 14.2), (i * .3, 16.2))
        r.rect('VEGETACION', 0, 16.2, W, 17.2); r.plant(1.2, 16.7, .4); r.plant(W - 1.2, 16.7, .4)
        if galeria:
            r.at(0, 0); r.rect('ESCALERA', 0, 14.2, W, 14.32); [r.line('ESCALERA', (x, 14.2), (x, 16.2), True) for x in (.2, W / 2, W - .2)]; r.at(0, 0); r.top(W - 2.2, 15.6, W, 16.2); r.text('Parrilla', W - 1.1, 15.4, .14); r.dining(1.4, 14.9, 3.4, 15.8, 3)
        CARS[id] = [(1.45, .25), (3.95, .25)]
        r.at(0, 0)
        for t_, x, y in [('Cochera', 2.7, 5.15), ('Lavadero', 1.3, 8.45), ('Toilette', tx + .55, 3.75), ('Hall', (5.4 + tx) / 2, 2.0), ('Escalera', 3.95, 6.3),
                         ('Cocina comedor estar', W / 2 + .8, 13.6), ('Patio' if not galeria else 'Galería y patio', W / 2, 17.55)] + ([('Estudio', (6.4 + W) / 2, 8.75)] if estudio else []) + ([('Patio', (6.8 + W) / 2, 8.75)] if patio else []):
            r.text(t_, x, y, .18)
        r.cota('h', -.85, [0, 5.4, W]); r.cota('h', -1.35, [0, W]); r.cota('v', -.85, [0, 5.6, 9.0, 14.0]); r.cota('v', -1.35, [0, 14.0])
        titulo(r, 0, 'PLANTA BAJA', 'N.P.T. +0,00')
        # ---------- PLANTA ALTA ----------
        X = lambda v: v + OX
        WA = lambda x0, y0, x1, y1: r.wall(X(x0), y0, X(x1), y1)
        CA = lambda x0, y0, x1, y1: r.cut(X(x0), y0, X(x1), y1)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], OX)
        WA(0, 4.2 - h, W, 4.2 + h); WA(4.2 - h, 0, 4.2 + h, 4.2)
        CA(3.1, 4.1, 3.9, 4.3); r.door(X(3.9), 4.2, .8, 180, 90); CA(4.5, 4.1, 5.3, 4.3); r.door(X(4.5), 4.2, .8, 0, -90)
        r.bed(X(0), 2.0, -90, 1.4); r.night(X(0), .9, -90, .42); r.night(X(0), 3.1, -90, .42); r.ward(X(3.58), 0, X(4.2 - h), 2.4, 'rRe', 'slide', 'W')
        r.bed(X(W), 2.0, 90, 1.4); r.night(X(W), .9, 90, .42); r.night(X(W), 3.1, 90, .42); r.ward(X(4.2 + h), 0, X(4.82), 2.4, 'rRc', 'slide', 'E')
        r.win((X(1.0), -.2, X(3.2), 0), 0, 0, 2); r.win((X(5.2), -.2, X(W - .6), 0), 0, 0, 2)
        WA(2.6 - h, 5.6, 2.6 + h, 10.2); WA(0, 5.6 - h, 2.6, 5.6 + h); CA(1.0, 5.5, 1.75, 5.7); r.door(X(1.0), 5.6, .75, 0, 90)                 # baño
        r.tub(X(1.3), 9.8, 180, 1.7, .80, 'in'); r.wc(X(0), 7.8, -90); r.bidet(X(0), 7.15, -90); r.top(X(2.08), 6.7, X(2.6 - h), 8.3); r.basin(X(2.6 - h), 7.5, 90, .5, .36, .07)
        r.at(0, 0); r.rect('BARANDAS', X(2.75), 6.70, X(2.80), 9.0); r.rect('BARANDAS', X(2.75), 6.70, X(5.15), 6.76)
        r.stairs(X(2.75), 6.76, X(3.85), 9.0, 8); r.stairs(X(4.05), 6.76, X(5.15), 9.0, 8); r.at(0, 0); r.rect('ESCALERA', X(2.75), 5.6 + h, X(5.15), 6.76); r.line('ESCALERA', (X(4.6), 8.85), (X(4.6), 7.0)); r.poly('ESCALERA', [(X(4.5), 7.18), (X(4.6), 7.0), (X(4.7), 7.18)], False, False); r.text('Baja', X(4.6), 9.45, .14)
        if patio:
            px = 6.8; WA(px - h, 5.6 - h, px + h, 9.0 + h); WA(px, 5.6 - h, W, 5.6 + h); WA(px, 9.0 - h, W, 9.0 + h); r.win((X(px - h), 6.0, X(px + h), 8.6), 0, 0, 2); r.at(0, 0); r.text('Vacío del patio', X((px + W) / 2), 7.3, .14)
        else:
            r.ward(X(W - .6), 4.2 + h, X(W), 6.6, 'ee', 'hinge', 'W'); r.armchair(X(W - .7), 8.4, -90); r.table(X(W - .7), 7.55, .25)
        WA(0, 10.2 - h, W, 10.2 + h); CA(3.0, 10.1, 3.8, 10.3); r.door(X(3.0), 10.2, .8, 0, 90)
        sb = W - 2.6; WA(sb - h, 10.2, sb + h, 14.0); CA(sb - h, 12.6, sb + h, 13.3); r.door(X(sb), 13.3, .7, -90, 90)
        r.bed(X(2.5), 14.0, 180, 1.6); r.night(X(1.38), 14.0, 180, .45); r.night(X(3.62), 14.0, 180, .45); r.ward(X(sb - .62 - h), 10.2 + h, X(sb - h), 12.4, 'rRec', 'slide', 'W')
        # Baño grande (regla de Diego): bañera y ducha. Inodoro, bidé y lavatorio en la misma pared; la bañera, en la del fondo.
        r.shower(X(W - 1.0), 13.1, X(W), 14.0, 'N'); r.glass(X(W - 1.0), 13.1, X(W - 1.0), 14.0); r.tub(X(W - .85), 10.2 + h + .375, 0, 1.7, .75, 'in'); r.wc(X(W), 11.42, 90); r.bidet(X(W), 12.02, 90); r.top(X(W - .5), 12.34, X(W), 13.04); r.basin(X(W), 12.69, 90, .5, .36, .07)
        r.win((X(.8), 14.0, X(4.2), 14.2), 0, 0, 2); r.win((X(sb + .2), 14.0, X(W - 1.1), 14.2), 0, 0, 1)
        r.at(0, 0)
        for t_, x, y in [('Dormitorio 2', 2.1, 3.7), ('Dormitorio 3', (4.2 + W) / 2 - .4, 3.7), ('Baño', 1.3, 6.3), ('Hall', 4.0, 4.9), ('Escalera', 3.95, 6.3),
                         ('Dormitorio principal', sb / 2, 10.75), ('Baño', sb + 1.05, 11.55)] + ([] if patio else [('Estar íntimo', W - 1.4, 9.6)]):
            r.text(t_, X(x), y, .18)
        r.cota('h', -.85, [X(0), X(4.2), X(W)]); r.cota('h', -1.35, [X(0), X(W)])
        r.cota('v', W + OX + .85, [0, 4.2, 5.6, 10.2, 14.0]); r.cota('v', W + OX + 1.35, [0, 14.0])
        titulo(r, OX, 'PLANTA ALTA', 'N.P.T. +2,90')
    @room('amb-casa-2p-02', 'Casa en dos plantas en lote angosto, con cochera doble, tres dormitorios y patio al fondo',
          'Two-storey house on a narrow lot, with double garage, three bedrooms and back yard', C, 8.0, 14.0, .20)
    def f(r): lote(r, 'amb-casa-2p-02', 8.0)
    @room('amb-casa-2p-03', 'Casa en dos plantas con cochera doble, estudio, tres dormitorios y patio',
          'Two-storey house with double garage, study, three bedrooms and yard', C, 9.0, 14.0, .20)
    def f(r): lote(r, 'amb-casa-2p-03', 9.0, estudio=True)
    @room('amb-casa-2p-04', 'Casa en dos plantas con patio interior, cochera doble y tres dormitorios',
          'Two-storey house with inner courtyard, double garage and three bedrooms', C, 10.0, 14.0, .20)
    def f(r): lote(r, 'amb-casa-2p-04', 10.0, patio=True)
    @room('amb-casa-2p-05', 'Casa en dos plantas con galería y parrilla, cochera doble y tres dormitorios',
          'Two-storey house with porch and barbecue, double garage and three bedrooms', C, 8.66, 14.0, .20)
    def f(r): lote(r, 'amb-casa-2p-05', 8.66, galeria=True)

    # ---------- Cuatro casas más (31 dic 2026) ----------
    # Programas pedidos por Diego (pileta y sala de juegos; patio interior; dormitorio en planta baja; lote angosto con frente libre),
    # con distribución, medidas y bloques propios. La escalera ocupa el mismo lugar en las dos plantas.
    def flecha(r, x, y0, y1, t, ty):
        s = .18 if y1 > y0 else -.18
        r.at(0, 0); r.line('ESCALERA', (x, y0), (x, y1)); r.poly('ESCALERA', [(x - .1, y1 - s), (x, y1), (x + .1, y1 - s)], False, False); r.text(t, x, ty, .14)
    def escU(r, x, y):
        """Escalera en U de dos tramos de 8 pedadas, descanso abajo en y, llegada en y+3,325."""
        r.stairs(x, y + 1.085, x + 1.1, y + 3.325, 8); r.stairs(x + 1.3, y + 1.085, x + 2.4, y + 3.325, 8); r.at(0, 0); r.rect('ESCALERA', x, y, x + 2.4, y + 1.085)
    def patio(r, W, y0, y1, deck=0):
        r.at(0, 0); r.rect('PISO', 0, y0, W, y1)
        if deck: [r.line('PISO', (i * .3, y0), (i * .3, y0 + deck)) for i in range(1, int(W / .3) + 1)]
    def capas(r, W, OX, ph, pv):
        r.cota('h', ph, [0, W]); r.cota('h', ph, [OX, OX + W]); r.cota('v', -.95, pv); r.cota('v', -1.75, [pv[0], pv[-1]]); r.cota('v', W + OX + .95, [pv[0], pv[-1]])

    @room('amb-casa-2p-06', 'Casa en dos plantas con pileta y galería, cochera doble, sala de juegos y tres dormitorios',
          'Two-storey house with pool and porch, double garage, games room and three bedrooms', C, 8.4, 14.0, .20)
    def f(r):
        W, D, OX, h = 8.4, 14.0, 13.0, .075; r.w.clear(); G = lambda *a: r.wall(*a)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], 0); r.cut(.15, -.25, 5.70, 0)
        G(5.9 - h, 0, 5.9 + h, 5.6 + h); G(0, 5.6 - h, 5.9, 5.6 + h)
        r.cut(6.05, -.25, 7.0, 0); r.door(7.0, 0, .95, 180, -90)                                                  # entrada
        r.cut(5.8, 1.9, 6.0, 2.7); r.door(5.9, 1.9, .8, 90, -90)                                                    # cochera → hall
        tx = 7.05; G(tx - h, 3.3, tx + h, 5.6 + h); G(tx, 3.3 - h, W, 3.3 + h); G(tx, 5.6 - h, W, 5.6 + h)
        r.cut(tx - h, 4.5, tx + h, 5.2); r.door(tx, 5.2, .7, -90, 90); r.wc(W, 3.95, 90); r.basin(W - .5, 5.6 - h, 180, .45, .34, .07)
        G(2.6 - h, 5.6, 2.6 + h, 9.0); escU(r, .05, 5.675); flecha(r, .60, 8.85, 7.0, 'Sube', 9.25)
        # cocina abierta con barra
        r.fridge(3.1, 5.6 + h, 0); r.top(3.5, 5.6 + h, 6.3, 6.3); r.sink(4.9, 5.6 + h, 0, .8, .45, 2)
        r.top(3.3, 8.1, 6.2, 8.8); r.hob(4.1, 8.1, 0); [r.stool(x, 9.1) for x in (3.9, 4.75, 5.6)]
        r.ward(W - .6, 5.6 + h, W, 7.9, 're', 'slide', 'W')
        # estar y comedor
        r.sofa(0, 11.9, -90, 2.3); r.table(1.75, 11.9, .38); r.armchair(3.1, 12.9, 120); r.dining(5.6, 10.6, 6.6, 13.0, 3)
        r.win((.8, 14.0, W - .8, 14.2), 0, 0, 4)
        # galería con parrilla, pileta y jardín
        patio(r, W, 14.2, 21.0, 2.6); r.dining(1.4, 15.0, 3.6, 15.9, 3); r.top(W - 2.4, 14.5, W - .2, 15.1); r.sink(W - .8, 14.5, 0, .5, .42, 1); r.at(0, 0); r.text('Parrilla', W - 1.9, 14.8, .14)
        r.at(0, 0); r.pool(.4, 17.4, 3.8, 20.6); r.lounger(4.5, 17.8, 0); r.at(0, 0); r.rect('VEGETACION', 5.4, 17.4, W - .2, 20.6); r.plant(6.9, 19.2, .8)
        CARS['amb-casa-2p-06'] = [(1.55, .25), (4.25, .25)]; r.at(0, 0)
        for t_, x, y in [('Cochera', 2.9, 5.15), ('Hall', 6.45, 2.9), ('Toilette', 7.75, 4.55), ('Escalera', 1.25, 6.2), ('Cocina', 4.8, 7.3), ('Estar comedor', 4.1, 9.9), ('Galería', 5.0, 16.4), ('Pileta', 2.1, 19.0), ('Jardín', 6.8, 17.75)]: r.text(t_, x, y, .18)
        capas(r, W, OX, -.95, [0, 5.6, 9.0, 14.0]); titulo(r, 0, 'PLANTA BAJA', 'N.P.T. +0,00')
        X = lambda v: v + OX; A = lambda a, b, c, d: r.wall(X(a), b, X(c), d); K = lambda a, b, c, d: r.cut(X(a), b, X(c), d)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], OX)
        A(0, 4.2 - h, W, 4.2 + h); K(4.4, 4.1, 5.2, 4.3); r.door(X(4.4), 4.2, .8, 0, -90)
        A(2.5 - h, 0, 2.5 + h, 4.2); K(2.4, 2.9, 2.6, 3.6); r.door(X(2.5), 3.6, .7, -90, -90)                       # vestidor → baño
        A(4.0 - h, 0, 4.0 + h, 4.2); K(3.9, 3.0, 4.1, 3.9)
        r.ward(X(2.5 + h), 0, X(3.12), 2.7, 'rRe', 'open', 'E'); r.shower(X(0), 0, X(1.1), 1.05, 'S'); r.glass(X(0), 1.05, X(1.1), 1.05); r.wc(X(0), 1.5, -90); r.bidet(X(0), 2.12, -90); r.top(X(0), 2.5, X(.5), 3.3); r.basin(X(0), 2.9, -90, .5, .36, .07); r.tub(X(.85), 4.2 - h - .375, 180, 1.7, .75, 'in')
        r.bed(X(W), 2.0, 90, 1.6); r.night(X(W), .8, 90, .42); r.night(X(W), 3.2, 90, .42)
        r.win((X(4.8), -.2, X(7.8), 0), 0, 0, 2); r.win((X(1.3), -.2, X(2.1), 0), 0, 0, 1)
        r.ward(X(0), 4.2 + h, X(2.0), 4.82, 'ee', 'hinge', 'N')
        A(2.6 - h, 5.6, 2.6 + h, 7.6); A(0, 5.6 - h, 2.6, 5.6 + h); escU(r, OX + .05, 5.675); flecha(r, X(1.9), 7.0, 8.85, 'Baja', 9.25)
        A(0, 10.2 - h, W, 10.2 + h); A(4.2 - h, 10.2, 4.2 + h, 14.0)
        K(3.2, 10.1, 4.0, 10.3); r.door(X(3.2), 10.2, .8, 0, 90); K(4.5, 10.1, 5.3, 10.3); r.door(X(5.3), 10.2, .8, 180, -90)
        A(5.9 - h, 5.6, 5.9 + h, 10.2); A(5.9, 5.6 - h, W, 5.6 + h); A(5.9, 7.9 - h, W, 7.9 + h)
        K(5.8, 6.0, 6.0, 6.7); r.door(X(5.9), 6.0, .7, 90, -90); r.wc(X(W), 7.35, 90); r.basin(X(6.9), 5.6 + h, 0, .5, .36, .07); r.shower(X(7.4), 5.6 + h, X(W), 6.7, 'S'); r.glass(X(7.4), 5.6 + h, X(7.4), 6.7)
        K(6.1, 10.1, 6.8, 10.3); r.door(X(6.1), 10.2, .7, 0, -90); r.wc(X(W), 9.6, 90); r.basin(X(6.5), 7.9 + h, 0, .5, .36, .07); r.shower(X(7.4), 7.9 + h, X(W), 9.0, 'S'); r.glass(X(7.4), 7.9 + h, X(7.4), 9.0)
        r.win((X(W), 6.9, X(W + .2), 7.6), 0, 0, 1); r.win((X(W), 9.2, X(W + .2), 9.9), 0, 0, 1)
        r.at(0, 0); r.game(X(3.4), 6.0, X(4.8), 8.5); r.at(0, 0); r.text('Mesa de juegos', X(4.1), 7.25, .12)
        r.bed(X(0), 12.4, -90, 1.4); r.night(X(0), 11.3, -90, .42); r.night(X(0), 13.5, -90, .42); r.ward(X(.05), 10.2 + h, X(2.6), 10.82, 'rRe', 'slide', 'N')
        r.bed(X(W), 12.4, 90, 1.4); r.night(X(W), 11.3, 90, .42); r.night(X(W), 13.5, 90, .42); r.ward(X(4.2 + h), 11.6, X(4.88), 13.9, 'rR', 'slide', 'E')
        r.win((X(.9), 14.0, X(3.4), 14.2), 0, 0, 2); r.win((X(5.2), 14.0, X(7.7), 14.2), 0, 0, 2); r.at(0, 0)
        for t_, x, y in [('Dormitorio principal', 5.6, 3.75), ('Vestidor', 3.55, .5), ('Baño', 1.6, 2.4), ('Sala de juegos', 4.2, 9.3), ('Escalera', 1.25, 6.2), ('Baño', 6.7, 7.2), ('Baño', 6.7, 9.3), ('Dormitorio 2', 2.8, 11.2), ('Dormitorio 3', 6.0, 10.9)]: r.text(t_, X(x), y, .18)
        titulo(r, OX, 'PLANTA ALTA', 'N.P.T. +2,90')

    @room('amb-casa-2p-07', 'Casa en dos plantas con patio interior, estudio, cocina con isla larga y tres dormitorios en suite',
          'Two-storey house with inner courtyard, study, long-island kitchen and three en-suite bedrooms', C, 9.6, 15.4, .20)
    def f(r):
        W, D, OX, h = 9.6, 15.4, 14.4, .075; r.w.clear(); G = lambda *a: r.wall(*a)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], 0); r.cut(3.75, -.25, 9.45, 0)                                    # cochera abierta
        G(3.6 - h, 0, 3.6 + h, 5.6 + h); G(0, 5.6 - h, W, 5.6 + h); G(0, 3.3 - h, 3.6, 3.3 + h); G(2.45 - h, 3.3, 2.45 + h, 5.6)
        r.cut(4.0, 5.5, 4.95, 5.7); r.door(4.95, 5.6, .95, 180, -90)                                                 # entrada bajo la cochera
        r.cut(2.45 + h, 5.5, 3.6 - h, 5.7); r.cut(2.65, 3.2, 3.45, 3.4); r.door(2.65, 3.3, .8, 0, -90)                 # paso al estudio
        r.cut(2.35, 4.6, 2.55, 5.3); r.door(2.45, 5.3, .7, -90, -90)                                                  # paso → baño
        r.shower(0, 3.3 + h, 1.0, 4.4, 'S'); r.glass(1.0, 3.3 + h, 1.0, 4.4); r.wc(0, 4.95, -90); r.basin(1.7, 3.3 + h, 0, .5, .36, .07)
        r.desk(0, .5, .7, 2.6); r.chair(1.1, 1.55, 90); r.ward(3.6 - h - .5, .3, 3.6 - h, 2.1, 'ee', 'open', 'W'); r.win((.9, -.2, 2.9, 0), 0, 0, 2)
        # patio interior
        G(3.2 - h, 6.7, 3.2 + h, 9.6); G(0, 9.6 - h, 3.2, 9.6 + h); G(0, 6.7 - h, 3.2, 6.7 + h); r.win((3.2 - h, 7.0, 3.2 + h, 9.3), 0, 0, 3); r.win((.5, 9.6 - h, 2.7, 9.6 + h), 0, 0, 2); r.win((.5, 6.7 - h, 2.7, 6.7 + h), 0, 0, 2)
        r.at(0, 0); r.rect('PISO', 0, 6.7 + h, 3.2 - h, 9.6 - h); r.plant(1.0, 8.0, .55); r.plant(2.3, 8.8, .4)
        # estar y escalera en U
        r.sofa(W, 7.8, 90, 2.3); r.table(W - 1.75, 7.8, .38)
        escU(r, 3.45, 5.675 + 1.1); flecha(r, 4.0, 9.95, 8.1, 'Sube', 10.3)
        G(6.0 - h, 6.7, 6.0 + h, 8.6); G(3.2, 6.7 - h, 6.0, 6.7 + h)
        # cocina comedor
        r.fridge(0, 10.2, -90); r.top(0, 10.6, .62, 14.6); r.sink(0, 12.0, -90, .8, .45, 2); r.top(1.6, 11.2, 2.5, 14.2); r.hob(2.05, 12.2, 0); [r.stool(2.85, y, 90) for y in (11.7, 12.5, 13.3)]
        r.dining(5.6, 11.6, 8.0, 12.6, 3); r.win((1.2, D, W - 1.0, D + .2), 0, 0, 4)
        patio(r, W, D + .2, D + 5.0, 1.6); r.at(0, 0); r.at(0, 0); r.rect('VEGETACION', 0, D + 1.8, W, D + 5.0); r.plant(2.0, D + 3.4, .8); r.plant(W - 1.6, D + 3.8, .6); r.at(0, 0); r.top(.1, D + .5, 1.8, D + 1.1); r.at(0, 0); r.text('Parrilla', .95, D + .8, .14)
        CARS['amb-casa-2p-07'] = [(5.25, .3), (8.0, .3)]; r.at(0, 0)
        for t_, x, y in [('Cochera', 6.6, 5.15), ('Baño', 1.7, 4.55), ('Estudio', 1.9, 2.95), ('Patio', 1.9, 7.15), ('Hall', 1.6, 6.15), ('Escalera', 4.65, 7.3), ('Estar', 7.0, 9.6), ('Cocina comedor', 4.4, 14.5), ('Jardín', W / 2, D + 2.2)]: r.text(t_, x, y, .18)
        capas(r, W, OX, -.95, [0, 5.6, 9.6, D]); titulo(r, 0, 'PLANTA BAJA', 'N.P.T. +0,00')
        X = lambda v: v + OX; A = lambda a, b, c, d: r.wall(X(a), b, X(c), d); K = lambda a, b, c, d: r.cut(X(a), b, X(c), d)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], OX)
        A(0, 5.6 - h, W, 5.6 + h); K(6.6, 5.5, 7.4, 5.7); r.door(X(6.6), 5.6, .8, 0, -90)
        A(4.2 - h, 0, 4.2 + h, 5.6); K(4.1, 3.9, 4.3, 4.8); A(0, 2.9 - h, 4.2, 2.9 + h); K(3.2, 2.8, 3.9, 3.0); r.door(X(3.9), 2.9, .7, 180, 90)   # vestidor y baño
        r.ward(X(0), 5.6 - h - .6, X(3.6), 5.6 - h, 'rRerc', 'open', 'S'); r.tub(X(1.0), .42, 0, 1.7, .80, 'in'); r.wc(X(0), 1.7, -90); r.bidet(X(0), 2.35, -90); r.top(X(1.4), 2.9 - h - .5, X(2.8), 2.9 - h); r.basin(X(2.1), 2.9 - h, 180, .5, .36, .07); r.win((X(2.3), -.2, X(3.5), 0), 0, 0, 1)
        r.bed(X(W), 2.4, 90, 1.8); r.night(X(W), 1.1, 90, .45); r.night(X(W), 3.7, 90, .45); r.win((X(5.0), -.2, X(8.6), 0), 0, 0, 3)
        A(3.2 - h, 6.7, 3.2 + h, 9.6); A(0, 9.6 - h, 3.2, 9.6 + h); A(0, 6.7 - h, 3.2, 6.7 + h); r.ward(X(.05), 5.6 + h, X(2.4), 6.22, 'eee', 'hinge', 'N'); r.win((X(3.2 - h), 7.1, X(3.2 + h), 9.2), 0, 0, 2); r.at(0, 0); r.at(0, 0); r.text('Vacío del patio', X(1.6), 8.2, .14)
        A(3.2, 6.7 - h, 6.0, 6.7 + h); escU(r, OX + 3.45, 5.675 + 1.1); flecha(r, X(5.3), 8.1, 9.95, 'Baja', 10.35)
        r.ward(X(W - .6), 6.2, X(W), 8.6, 'ee', 'hinge', 'W'); r.armchair(X(W - .7), 9.8, -90)
        A(0, 11.2 - h, W, 11.2 + h); K(2.9, 11.1, 3.7, 11.3); r.door(X(2.9), 11.2, .8, 0, 90); K(5.9, 11.1, 6.7, 11.3); r.door(X(6.7), 11.2, .8, 180, -90)
        A(3.9 - h, 11.2, 3.9 + h, D); A(5.7 - h, 11.2, 5.7 + h, D); A(3.9, 13.3 - h, 5.7, 13.3 + h)
        K(3.8, 13.7, 4.0, 14.4); r.door(X(3.9), 14.4, .7, -90, 90); K(5.6, 12.4, 5.8, 13.1); r.door(X(5.7), 12.4, .7, 90, 90)
        r.shower(X(3.9 + h), D - .9, X(5.7 - h), D, 'N'); r.glass(X(3.9 + h), D - .9, X(5.7 - h), D - .9); r.wc(X(5.7 - h), 14.05, 90); r.basin(X(4.8), 13.3 + h, 0, .45, .34, .07)
        r.shower(X(3.9 + h), 11.2 + h, X(4.9), 12.2, 'S'); r.glass(X(4.9), 11.2 + h, X(4.9), 12.2); r.wc(X(3.9 + h), 12.75, -90); r.basin(X(5.3), 11.2 + h, 0, .45, .34, .07)
        r.bed(X(0), 13.2, -90, 1.4); r.night(X(0), 12.1, -90, .42); r.night(X(0), 14.3, -90, .42); r.ward(X(.05), 11.2 + h, X(2.6), 11.82, 'rRe', 'slide', 'N')
        r.bed(X(W), 13.4, 90, 1.4); r.night(X(W), 12.3, 90, .42); r.night(X(W), 14.5, 90, .42); r.ward(X(7.0), 11.2 + h, X(W - .05), 11.82, 'rRe', 'slide', 'N')
        r.win((X(.8), D, X(3.2), D + .2), 0, 0, 2); r.win((X(6.4), D, X(8.8), D + .2), 0, 0, 2); r.at(0, 0)
        for t_, x, y in [('Dormitorio principal', 6.6, 4.9), ('Vestidor', 1.8, 4.2), ('Baño', 2.6, 1.7), ('Escalera', 4.65, 7.3), ('Hall', 7.4, 10.3), ('Dormitorio 2', 2.4, 14.7), ('Dormitorio 3', 7.0, 14.9), ('Baño', 4.6, 14.05), ('Baño', 5.1, 12.75)]: r.text(t_, X(x), y, .18)
        titulo(r, OX, 'PLANTA ALTA', 'N.P.T. +2,90')

    @room('amb-casa-2p-08', 'Casa en dos plantas con dormitorio en planta baja, despensa, sala de televisión y cuatro dormitorios',
          'Two-storey house with ground-floor bedroom, pantry, TV room and four bedrooms', C, 10.0, 16.0, .20)
    def f(r):
        W, D, OX, h = 10.0, 16.0, 14.8, .075; r.w.clear(); G = lambda *a: r.wall(*a)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], 0); r.cut(.15, -.25, 5.75, 0); r.cut(6.25, -.25, 9.85, 0)          # cochera y porche
        G(6.0 - h, 0, 6.0 + h, 5.4); G(0, 5.4 - h, W, 5.4 + h); r.cut(7.2, 5.3, 8.2, 5.5); r.door(8.2, 5.4, 1.0, 180, -90)
        r.at(0, 0); r.at(0, 0); r.rect('VEGETACION', 8.5, .6, 9.7, 4.6); r.plant(9.1, 1.6, .45); r.plant(9.1, 3.4, .45)
        # dormitorio y baño de planta baja
        G(6.15 - h, 5.4, 6.15 + h, 8.6); G(0, 8.6 - h, 6.15 + h, 8.6 + h); G(2.3 - h, 5.4, 2.3 + h, 8.6)
        r.cut(5.15, 8.5, 5.95, 8.7); r.door(5.15, 8.6, .8, 0, -90); r.cut(2.2, 7.6, 2.4, 8.3); r.door(2.3, 8.3, .7, -90, -90)
        r.bed(4.55, 5.4 + h, 0, 1.4); r.night(3.5, 5.4 + h, 0, .42); r.night(5.6, 5.4 + h, 0, .42); r.ward(2.3 + h, 5.4 + h, 2.95, 7.4, 'rR', 'slide', 'E')
        r.shower(0, 5.4 + h, 1.0, 6.6, 'S'); r.glass(0, 6.6, 1.0, 6.6); r.wc(0, 7.2, -90); r.basin(1.0, 8.6 - h, 180, .5, .36, .07); r.win((-.2, 7.6, 0, 8.3), 0, 0, 1)
        r.win((3.6, 5.4 - h, 5.4, 5.4 + h), 0, 0, 2)
        # despensa y toilette
        G(3.9 - h, 9.8, 3.9 + h, 11.6); G(5.3 - h, 9.8, 5.3 + h, 11.6); G(6.9 - h, 9.8, 6.9 + h, 11.6 + h); G(3.9, 9.8 - h, 6.9, 9.8 + h); G(3.9, 11.6 - h, 6.9, 11.6 + h)
        r.cut(4.25, 9.7, 4.95, 9.9); r.door(4.95, 9.8, .7, 180, -90); r.ward(3.9 + h, 11.05, 5.3 - h, 11.6 - h, 'ee', 'open', 'S')
        r.cut(5.6, 9.7, 6.3, 9.9); r.door(5.6, 9.8, .7, 0, 90); r.wc(6.9 - h, 10.9, 90); r.basin(5.75, 11.6 - h, 180, .45, .34, .07)
        # escalera en U contra la medianera
        G(7.3 - h, 7.0 - h, W, 7.0 + h); G(7.3 - h, 7.0, 7.3 + h, 9.0); escU(r, 7.55, 7.075); flecha(r, 8.1, 10.25, 8.4, 'Sube', 10.65)
        # cocina, comedor y estar
        r.top(0, 9.2, .62, 12.6); r.sink(0, 10.2, -90, .8, .45, 2); r.hob(0, 11.6, -90); r.fridge(0, 13.0, -90); r.top(1.7, 9.9, 2.6, 12.3); [r.stool(2.95, y, 90) for y in (10.4, 11.1, 11.8)]
        r.dining(1.6, 13.6, 4.0, 14.6, 3); r.sofa(W, 14.0, 90, 2.3); r.table(W - 1.75, 14.0, .38); r.armchair(W - 3.1, 15.0, -120)
        r.win((.8, D, 4.4, D + .2), 0, 0, 3); r.win((5.8, D, 9.2, D + .2), 0, 0, 3)
        patio(r, W, D + .2, D + 4.4, 1.8); r.at(0, 0); r.at(0, 0); r.top(.1, D + .5, 2.0, D + 1.1); r.at(0, 0); r.text('Parrilla', 1.05, D + .8, .14); r.at(0, 0); r.rect('VEGETACION', 0, D + 2.0, W, D + 4.4); r.plant(W - 1.8, D + 3.2, .7)
        CARS['amb-casa-2p-08'] = [(1.55, .3), (4.35, .3)]; r.at(0, 0)
        for t_, x, y in [('Cochera', 3.0, 5.05), ('Porche', 7.3, 2.4), ('Hall', 8.9, 6.2), ('Dormitorio 4', 4.6, 8.15), ('Baño', 1.5, 7.2), ('Despensa', 4.6, 10.4), ('Toilette', 6.1, 10.7), ('Escalera', 8.75, 7.6), ('Cocina', 1.3, 13.1), ('Comedor', 2.8, 15.3), ('Estar', 7.4, 12.6), ('Jardín', W / 2, D + 2.4)]: r.text(t_, x, y, .18)
        capas(r, W, OX, -.95, [0, 5.4, 8.6, 11.6, D]); titulo(r, 0, 'PLANTA BAJA', 'N.P.T. +0,00')
        X = lambda v: v + OX; A = lambda a, b, c, d: r.wall(X(a), b, X(c), d); K = lambda a, b, c, d: r.cut(X(a), b, X(c), d)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], OX)
        A(0, 6.6 - h, 7.3, 6.6 + h); K(6.2, 6.5, 7.0, 6.7); r.door(X(6.2), 6.6, .8, 0, -90)
        A(3.0 - h, 0, 3.0 + h, 6.6); K(2.9, 5.2, 3.1, 6.0); A(0, 3.6 - h, 3.0, 3.6 + h); K(1.9, 3.5, 2.6, 3.7); r.door(X(2.6), 3.6, .7, 180, 90)
        r.ward(X(0), 4.0, X(.62), 6.4, 'rRe', 'open', 'E'); r.shower(X(0), 0, X(1.1), 1.05, 'S'); r.glass(X(0), 1.05, X(1.1), 1.05); r.wc(X(0), 1.55, -90); r.bidet(X(0), 2.2, -90); r.tub(X(.85), 3.6 - h - .375, 180, 1.7, .75, 'in'); r.top(X(3.0 - h - .5), .9, X(3.0 - h), 2.3); r.basin(X(3.0 - h), 1.6, 90, .5, .36, .07); r.win((X(1.4), -.2, X(2.4), 0), 0, 0, 1)
        A(7.3 - h, 2.6, 7.3 + h, 6.6); A(7.3, 2.6 - h, W, 2.6 + h); K(7.2, 3.4, 7.4, 4.3); r.door(X(7.3), 3.4, .9, 90, 90)      # escritorio del dormitorio
        r.desk(X(W - .6), 3.4, X(W), 5.4); r.chair(X(W - .95), 4.4, 90); r.win((X(W), 3.6, X(W + .2), 5.2), 0, 0, 2)
        r.bed(X(3.0 + h), 2.6, -90, 1.8); r.night(X(3.0 + h), 1.3, -90, .45); r.night(X(3.0 + h), 3.9, -90, .45); r.win((X(4.2), -.2, X(9.2), 0), 0, 0, 4)
        A(7.3, 7.0 - h, W, 7.0 + h); A(7.3 - h, 6.6, 7.3 + h, 8.4); escU(r, OX + 7.55, 7.075); flecha(r, X(9.4), 8.4, 10.25, 'Baja', 10.65)
        A(2.6 - h, 6.6, 2.6 + h, 11.4); K(2.5, 9.6, 2.7, 10.35); r.door(X(2.6), 9.6, .75, 90, 90); r.tub(X(1.3), 7.1, 0, 1.7, .80, 'in'); r.wc(X(0), 8.4, -90); r.top(X(0), 9.2, X(.5), 10.7); r.basin(X(0), 9.95, -90, .5, .36, .07); r.win((X(-.2), 8.0, X(0), 8.8), 0, 0, 1)
        r.sofa(X(2.6 + h), 8.4, -90, 2.1); r.tv(X(7.3 - h), 7.6, 90, 1.4); r.table(X(4.3), 8.4, .35)
        A(0, 11.4 - h, W, 11.4 + h); A(5.0 - h, 11.4, 5.0 + h, D); K(3.8, 11.3, 4.6, 11.5); r.door(X(3.8), 11.4, .8, 0, 90); K(5.4, 11.3, 6.2, 11.5); r.door(X(6.2), 11.4, .8, 180, -90)
        r.bed(X(0), 13.9, -90, 1.0); r.bed(X(0), 15.3, -90, 1.0); r.night(X(0), 14.6, -90, .36); r.ward(X(.05), 11.4 + h, X(3.0), 12.02, 'rRe', 'slide', 'N'); r.desk(X(4.35), 13.4, X(5.0 - h), 15.0); r.chair(X(4.0), 14.2, -90)
        r.bed(X(W), 14.0, 90, 1.4); r.night(X(W), 12.9, 90, .42); r.night(X(W), 15.1, 90, .42); r.ward(X(6.8), 11.4 + h, X(W - .05), 12.02, 'rRe', 'slide', 'N')
        r.win((X(1.0), D, X(4.0), D + .2), 0, 0, 2); r.win((X(6.0), D, X(9.0), D + .2), 0, 0, 2); r.at(0, 0)
        for t_, x, y in [('Dormitorio principal', 5.4, 5.6), ('Vestidor', 1.7, 5.9), ('Baño', 1.6, 1.8), ('Escritorio', 8.4, 6.0), ('Sala de televisión', 5.0, 10.5), ('Baño', 1.6, 10.9), ('Escalera', 8.75, 7.6), ('Dormitorio 2', 2.6, 12.6), ('Dormitorio 3', 7.0, 12.7)]: r.text(t_, X(x), y, .18)
        titulo(r, OX, 'PLANTA ALTA', 'N.P.T. +2,90')

    @room('amb-casa-2p-09', 'Casa compacta en dos plantas con frente libre para dos autos, lavadero, cocina con isla y tres dormitorios',
          'Compact two-storey house with open forecourt for two cars, laundry, island kitchen and three bedrooms', C, 7.4, 17.4, .20)
    def f(r):
        W, D, OX, h, F = 7.4, 17.4, 12.2, .075, 5.4; r.w.clear(); G = lambda *a: r.wall(*a)
        shell(r, [(0, F), (W, F), (W, D), (0, D)], 0)
        r.at(0, 0); r.rect('PISO', 0, 0, W, F - .2); [r.line('PISO', (0, y * .6), (W, y * .6)) for y in range(1, 9)]
        r.cut(2.75, F - .25, 3.7, F); r.door(3.7, F, .95, 180, -90)
        G(2.6 - h, F, 2.6 + h, 8.8); escU(r, .05, F + .075); flecha(r, .60, 8.65, 6.8, 'Sube', 9.05)
        G(3.9 - h, F, 3.9 + h, 7.6); r.sofa(W, 7.4, 90, 2.1); r.table(W - 1.6, 7.4, .35); r.tv(3.9 + h, 7.0, -90, 1.1); r.win((4.6, F - .2, 6.9, F), 0, 0, 2)
        G(2.6 - h, 9.9, 2.6 + h, 14.2); G(0, 9.9 - h, 2.6, 9.9 + h); G(0, 11.5 - h, 2.6, 11.5 + h); G(0, 14.2 - h, 2.6 + h, 14.2 + h)
        r.cut(2.5, 10.3, 2.7, 11.0); r.door(2.6, 11.0, .7, -90, -90); r.wc(0, 10.7, -90); r.basin(1.3, 11.5 - h, 180, .45, .34, .07)
        r.cut(2.5, 12.0, 2.7, 12.8); r.door(2.6, 12.0, .8, 90, 90); r.top(0, 11.9, .62, 13.2); r.sink(0, 12.6, -90, .5, .42, 1); r.washer(.9, 13.5); r.at(0, 0); r.win((-.2, 12.2, 0, 13.0), 0, 0, 1)
        r.dining(3.7, 10.2, 6.1, 11.2, 3)
        r.fridge(W, 12.8, 90); r.top(W - .62, 13.2, W, 16.8); r.sink(W, 14.2, 90, .8, .45, 2); r.top(4.0, 13.4, 4.95, 16.0); r.hob(4.475, 14.0, 0); [r.stool(3.65, y, -90) for y in (13.9, 14.7, 15.5)]
        r.ward(0, 14.2 + h, 2.2, 14.88, 'ee', 'hinge', 'N'); r.win((.8, D, 6.4, D + .2), 0, 0, 4)
        patio(r, W, D + .2, D + 4.2, 1.6); r.at(0, 0); r.at(0, 0); r.top(.1, D + .5, 1.8, D + 1.1); r.at(0, 0); r.text('Parrilla', .95, D + .8, .14); r.at(0, 0); r.rect('VEGETACION', 0, D + 1.8, W, D + 4.2); r.plant(W - 1.6, D + 3.0, .6)
        CARS['amb-casa-2p-09'] = [(2.0, .35), (5.4, .35)]; r.at(0, 0)
        for t_, x, y in [('Estar', 5.6, 9.2), ('Hall', 3.25, 6.9), ('Escalera', 1.25, 6.0), ('Toilette', 1.6, 10.4), ('Lavadero', 1.6, 11.9), ('Comedor', 4.9, 11.9), ('Cocina', 5.9, 16.9), ('Jardín', W / 2, D + 2.2)]: r.text(t_, x, y, .18)
        capas(r, W, OX, -.95, [F, 9.9, 14.2, D]); titulo(r, 0, 'PLANTA BAJA', 'N.P.T. +0,00')
        X = lambda v: v + OX; A = lambda a, b, c, d: r.wall(X(a), b, X(c), d); K = lambda a, b, c, d: r.cut(X(a), b, X(c), d)
        shell(r, [(0, F), (W, F), (W, D), (0, D)], OX)
        A(2.6 - h, F, 2.6 + h, 7.3); escU(r, OX + .05, F + .075); flecha(r, X(1.9), 6.8, 8.65, 'Baja', 9.05)
        A(3.7 - h, F, 3.7 + h, 11.6); A(3.7, 11.6 - h, W, 11.6 + h); K(3.6, 10.5, 3.8, 11.3); r.door(X(3.7), 10.5, .8, 90, -90)
        A(5.3 - h, 9.2, 5.3 + h, 11.6); A(5.3, 9.2 - h, W, 9.2 + h); K(5.2, 9.6, 5.4, 10.3); r.door(X(5.3), 10.3, .7, -90, 90)
        r.shower(X(W - 1.0), 9.2 + h, X(W), 10.3, 'S'); r.glass(X(W - 1.0), 9.2 + h, X(W - 1.0), 10.3); r.wc(X(W), 11.0, 90); r.basin(X(6.0), 11.6 - h, 180, .5, .36, .07)
        r.bed(X(W), 7.4, 90, 1.6); r.night(X(W), 6.2, 90, .42); r.night(X(W), 8.6, 90, .42); r.ward(X(3.7 + h), 5.6, X(4.38), 8.6, 'rRer', 'slide', 'E'); r.win((X(4.6), F - .2, X(7.0), F), 0, 0, 2); r.win((X(W), 10.45, X(W + .2), 11.3), 0, 0, 1)
        A(0, 13.0 - h, W, 13.0 + h); A(3.0 - h, 13.0, 3.0 + h, D); A(4.5 - h, 13.0, 4.5 + h, D)
        K(1.9, 12.9, 2.7, 13.1); r.door(X(1.9), 13.0, .8, 0, 90); K(3.3, 12.9, 4.0, 13.1); r.door(X(3.3), 13.0, .7, 0, 90); K(4.8, 12.9, 5.6, 13.1); r.door(X(5.6), 13.0, .8, 180, -90)
        r.shower(X(3.0 + h), D - .95, X(4.5 - h), D, 'N'); r.glass(X(3.0 + h), D - .95, X(4.5 - h), D - .95); r.wc(X(4.5 - h), 15.6, 90); r.basin(X(4.5 - h), 14.6, 90, .45, .34, .07)
        r.bed(X(0), 15.6, -90, 1.4); r.night(X(0), 14.5, -90, .4); r.ward(X(0), 13.0 + h, X(1.75), 13.68, 'rR', 'slide', 'N')
        r.bed(X(W), 15.6, 90, 1.4); r.night(X(W), 14.5, 90, .4); r.ward(X(5.8), 13.0 + h, X(W), 13.68, 'rR', 'slide', 'N')
        r.win((X(.6), D, X(2.4), D + .2), 0, 0, 2); r.win((X(5.0), D, X(6.8), D + .2), 0, 0, 2); r.desk(X(0), 10.2, X(.6), 12.0); r.chair(X(1.0), 11.1, 90); r.win((X(-.2), 10.4, X(0), 11.8), 0, 0, 2); r.at(0, 0)
        for t_, x, y in [('Dormitorio principal', 5.6, 8.9), ('Baño', 6.0, 10.4), ('Escritorio', 2.2, 10.2), ('Escalera', 1.25, 6.0), ('Dormitorio 2', 1.5, 17.0), ('Baño', 3.65, 14.0), ('Dormitorio 3', 5.9, 17.0)]: r.text(t_, X(x), y, .18)
        titulo(r, OX, 'PLANTA ALTA', 'N.P.T. +2,90')

    # ---------- Dos casas más (1 ene 2027) ----------
    # Programas pedidos por Diego: patio al fondo con estar familiar arriba, y lote ancho con jardín lateral y doble altura. Distribución, medidas y bloques propios.
    @room('amb-casa-2p-10', 'Casa en dos plantas con patio al fondo, dormitorio en planta baja, estar familiar arriba y cinco dormitorios',
          'Two-storey house with back courtyard, ground-floor bedroom, upstairs family room and five bedrooms', C, 12.0, 15.0, .20)
    def f(r):
        W, D, OX, h = 12.0, 15.0, 16.8, .075; r.w.clear(); G = lambda *a: r.wall(*a)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], 0); r.cut(6.3, -.25, 11.85, 0)
        G(6.0 - h, 0, 6.0 + h, 5.4 + h); G(6.0, 5.4 - h, W, 5.4 + h); G(0, 5.4 - h, 3.0, 5.4 + h); r.cut(6.35, 5.3, 7.35, 5.5); r.door(7.35, 5.4, 1.0, 180, -90)
        # estar al frente
        r.win((1.0, -.2, 5.0, 0), 0, 0, 3); r.sofa(0, 2.6, -90, 2.2); r.table(1.75, 2.6, .38); r.tv(6.0 - h, 2.6, 90, 1.5); r.armchair(3.1, 4.5, 180)
        # escalera contra la medianera
        G(2.6 - h, 5.4, 2.6 + h, 7.3); escU(r, .05, 5.475); flecha(r, .60, 8.65, 6.8, 'Sube', 9.05)
        # toilette
        G(10.2 - h, 5.4, 10.2 + h, 7.0 + h); G(10.2, 7.0 - h, W, 7.0 + h); r.cut(10.1, 5.8, 10.3, 6.5); r.door(10.2, 5.8, .7, 90, -90); r.wc(W, 5.95, 90); r.basin(11.2, 7.0 - h, 180, .45, .34, .07)
        # cocina con isla y comedor
        r.fridge(W, 7.5, 90); r.top(W - .62, 7.9, W, 10.9); r.sink(W, 8.7, 90, .8, .45, 2); r.hob(W, 10.1, 90); r.top(9.4, 7.9, 10.3, 10.2); [r.stool(9.05, y, -90) for y in (8.3, 9.05, 9.8)]
        r.dining(4.2, 8.9, 6.6, 9.9, 3)
        # dormitorio con baño y patio al fondo
        G(0, 11.0 - h, W, 11.0 + h); G(5.6 - h, 11.0, 5.6 + h, D); G(1.9 - h, 11.0, 1.9 + h, D); r.win((6.4, 11.0 - h, 11.6, 11.0 + h), 0, 0, 4)
        r.cut(2.15, 10.9, 2.95, 11.1); r.door(2.15, 11.0, .8, 0, 90); r.cut(1.8, 12.0, 2.0, 12.7); r.door(1.9, 12.0, .7, 90, 90)
        r.shower(0, D - 1.05, 1.9 - h, D, 'N'); r.glass(0, D - 1.05, 1.1, D - 1.05); r.wc(0, 13.25, -90); r.basin(.9, 11.0 + h, 0, .5, .36, .07)
        r.bed(3.75, D, 180, 1.6); r.night(2.65, D, 180, .42); r.night(4.85, D, 180, .42); r.ward(3.3, 11.0 + h, 5.45, 11.68, 'rR', 'slide', 'N'); r.win((5.6 - h, 12.5, 5.6 + h, 14.1), 0, 0, 2)
        r.at(0, 0); r.rect('PISO', 5.6 + h, 11.0 + h, W, D); r.rect('VEGETACION', 5.6 + h, 13.7, W, D); [r.plant(x, 14.3, .42) for x in (6.6, 8.4, 11.0)]; r.lounger(8.0, 11.5); r.lounger(9.1, 11.5)
        CARS['amb-casa-2p-10'] = [(7.65, .3), (10.5, .3)]; r.at(0, 0)
        for t_, x, y in [('Cochera', 9.1, 5.05), ('Estar', 3.4, 1.0), ('Hall', 7.6, 6.5), ('Toilette', 11.0, 5.75), ('Escalera', 1.25, 6.0), ('Comedor', 5.4, 7.9), ('Cocina', 8.3, 7.5), ('Dormitorio 5', 4.1, 12.1), ('Baño', .9, 12.7), ('Patio', 10.4, 12.6)]: r.text(t_, x, y, .18)
        capas(r, W, OX, -.95, [0, 5.4, 11.0, D]); titulo(r, 0, 'PLANTA BAJA', 'N.P.T. +0,00')
        X = lambda v: v + OX; A = lambda a, b, c, d: r.wall(X(a), b, X(c), d); K = lambda a, b, c, d: r.cut(X(a), b, X(c), d)
        shell(r, [(0, 0), (W, 0), (W, 11.0), (5.6, 11.0), (5.6, D), (0, D)], OX)
        A(0, 5.4 - h, W, 5.4 + h); A(4.4 - h, 0, 4.4 + h, 5.4); A(8.8 - h, 0, 8.8 + h, 5.4)
        # dormitorios al frente y baño
        K(3.2, 5.3, 4.0, 5.5); r.door(X(3.2), 5.4, .8, 0, -90); r.bed(X(0), 2.4, -90, 1.4); r.night(X(0), 1.3, -90, .42); r.night(X(0), 3.5, -90, .42); r.ward(X(.05), 4.72, X(2.5), 5.4 - h, 'rRe', 'slide', 'S'); r.win((X(1.0), -.2, X(3.4), 0), 0, 0, 2)
        r.desk(X(4.4 - h - .55), 1.0, X(4.4 - h), 2.4); r.chair(X(3.45), 1.7, -90)
        K(7.7, 5.3, 8.5, 5.5); r.door(X(8.5), 5.4, .8, 180, 90); r.bed(X(8.8 - h), 2.4, 90, 1.4); r.night(X(8.8 - h), 1.3, 90, .42); r.night(X(8.8 - h), 3.5, 90, .42); r.ward(X(4.4 + h + .02), 4.72, X(7.0), 5.4 - h, 'rRe', 'slide', 'S'); r.win((X(5.4), -.2, X(7.8), 0), 0, 0, 2)
        K(9.1, 5.3, 9.85, 5.5); r.door(X(9.1), 5.4, .75, 0, -90); r.tub(X(11.1), .45, 0, 1.7, .80, 'in'); r.wc(X(W), 1.6, 90); r.bidet(X(W), 2.3, 90); r.top(X(W - .5), 3.0, X(W), 4.5); r.basin(X(W), 3.4, 90, .5, .36, .07); r.basin(X(W), 4.1, 90, .5, .36, .07); r.win((X(9.1), -.2, X(9.9), 0), 0, 0, 1)
        # escalera y estar familiar
        A(2.6 - h, 5.4, 2.6 + h, 7.3); escU(r, OX + .05, 5.475); flecha(r, X(1.9), 6.8, 8.65, 'Baja', 9.05)
        r.sofa(X(5.1), 7.9, -90, 2.1); r.table(X(6.6), 7.9, .36); r.tv(X(8.1 - h), 8.6, 90, 1.3)
        # dormitorio 4
        A(8.1 - h, 6.9 - h, 8.1 + h, 11.0); A(8.1, 6.9 - h, W, 6.9 + h); K(8.0, 9.9, 8.2, 10.7); r.door(X(8.1), 10.7, .8, -90, 90); r.bed(X(W), 9.4, 90, 1.4); r.night(X(W), 8.3, 90, .42); r.night(X(W), 10.5, 90, .42); r.ward(X(8.4), 6.9 + h, X(11.0), 7.58, 'rRe', 'slide', 'N'); r.win((X(9.2), 11.0, X(11.2), 11.2), 0, 0, 2)
        r.win((X(6.1), 11.0, X(7.7), 11.2), 0, 0, 2)
        # dormitorio principal sobre el de abajo, con los baños alineados
        A(0, 11.0 - h, 5.6, 11.0 + h); A(1.9 - h, 11.0, 1.9 + h, D); K(4.55, 10.9, 5.35, 11.1); r.door(X(5.35), 11.0, .8, 180, -90); K(1.8, 12.0, 2.0, 12.7); r.door(X(1.9), 12.0, .7, 90, 90)
        r.shower(X(0), D - 1.05, X(1.9 - h), D, 'N'); r.glass(X(0), D - 1.05, X(1.1), D - 1.05); r.wc(X(0), 13.25, -90); r.basin(X(.9), 11.0 + h, 0, .5, .36, .07)
        r.bed(X(3.75), D, 180, 1.8); r.night(X(2.55), D, 180, .45); r.night(X(4.95), D, 180, .45); r.ward(X(2.05), 11.0 + h, X(4.2), 11.68, 'rR', 'slide', 'N'); r.win((X(5.6), 12.5, X(5.8), 14.1), 0, 0, 2); r.at(0, 0)
        for t_, x, y in [('Dormitorio 2', 2.9, 4.2), ('Dormitorio 3', 6.0, 4.2), ('Baño', 10.3, 3.2), ('Escalera', 1.25, 6.0), ('Estar familiar', 6.3, 10.0), ('Dormitorio 4', 9.6, 8.1), ('Dormitorio principal', 3.9, 12.4), ('Baño', .9, 12.7)]: r.text(t_, X(x), y, .18)
        titulo(r, OX, 'PLANTA ALTA', 'N.P.T. +2,90')

    @room('amb-casa-2p-11', 'Casa en dos plantas con jardín lateral, estar en doble altura, suite en planta baja, lavadero, escritorio y cinco dormitorios',
          'Two-storey house with side garden, double-height living room, ground-floor suite, laundry, study and five bedrooms', C, 12.0, 20.0, .20)
    def f(r):
        W, D, OX, h, E0, F = 12.0, 20.0, 16.8, .075, 2.6, 5.4; r.w.clear(); G = lambda *a: r.wall(*a)
        P = [(E0, F), (W, F), (W, D), (E0, D)]; shell(r, P, 0)
        r.at(0, 0); r.rect('VEGETACION', 0, 0, 5.7, F - .25); r.rect('VEGETACION', 0, F - .2, E0 - .25, D); [r.plant(x, y, q) for x, y, q in ((1.2, 1.3, .55), (1.1, 7.4, .5), (1.1, 11.0, .6), (1.1, 15.2, .5), (1.1, 18.6, .6), (3.0, 3.6, .4))]; r.at(0, 0); [r.rect('PISO', 5.0, .5 + i * .8, 5.6, 1.0 + i * .8) for i in range(5)]
        r.cut(6.0, F - .25, 7.0, F); r.door(7.0, F, 1.0, 180, -90)
        # dormitorio de visitas y baño
        G(5.4 - h, F, 5.4 + h, 10.9 + h); G(E0, 9.0 - h, 5.4, 9.0 + h); G(E0, 10.9 - h, 5.4 + h, 10.9 + h); r.cut(5.3, 7.9, 5.5, 8.7); r.door(5.4, 7.9, .8, 90, 90)
        r.bed(E0, 6.75, -90, 1.4); r.night(E0, 5.75, -90, .36); r.night(E0, 7.75, -90, .36); r.ward(2.65, 8.3, 4.5, 9.0 - h, 'rR', 'slide', 'S'); r.win((3.0, F - .2, 4.9, F), 0, 0, 2)
        r.cut(5.3, 9.9, 5.5, 10.6); r.door(5.4, 9.9, .7, 90, 90); r.shower(E0, 9.0 + h, 3.7, 10.0, 'S'); r.glass(3.7, 9.0 + h, 3.7, 10.0); r.wc(E0, 10.43, -90); r.basin(4.5, 9.0 + h, 0, .5, .36, .07); r.win((E0 - .2, 10.1, E0, 10.7), 0, 0, 1)
        # lavadero
        G(8.6 - h, F, 8.6 + h, 9.0); G(8.6, 9.0 - h, W, 9.0 + h); r.cut(8.5, 7.8, 8.7, 8.6); r.door(8.6, 7.8, .8, 90, -90); r.top(W - .62, 5.5, W, 7.5); r.sink(W, 6.3, 90, .5, .42, 1); r.washer(11.4, 7.6); r.washer(11.4, 8.25); r.win((9.3, F - .2, 10.7, F), 0, 0, 2)
        # escalera contra la medianera
        G(9.3 - h, 9.0, 9.3 + h, 10.9); escU(r, 9.55, 9.075); flecha(r, 10.1, 12.25, 10.4, 'Sube', 12.65)
        # estar en doble altura, comedor y cocina con isla
        r.win((E0 - .2, 11.5, E0, 15.9), 0, 0, 4); r.sofa(5.2, 10.9 + h, 0, 2.3); r.table(5.2, 12.6, .4); r.armchair(3.5, 12.8, -60); r.armchair(6.9, 12.8, 60)
        r.dining(4.1, 14.4, 6.5, 15.4, 3); r.fridge(W, 14.0, 90); r.top(W - .62, 14.4, W, 16.4); r.sink(W, 15.0, 90, .6, .45, 1); r.hob(W, 15.95, 90); r.top(9.4, 13.9, 10.3, 16.0); [r.stool(9.05, y, -90) for y in (14.25, 14.95, 15.65)]
        # suite de planta baja
        def suite(A, K, X, pa):
            A(E0, 16.5 - h, W, 16.5 + h); A(7.4 - h, 16.5, 7.4 + h, D); A(9.6 - h, 16.5, 9.6 + h, D); K(7.3, 18.5, 7.5, 19.4); K(9.5, 18.5, 9.7, 19.2); r.door(X(9.6), 18.5, .7, 90, -90); K(6.35, 16.4, 7.15, 16.6); r.door(X(6.35), 16.5, .8, 0, 90)
            r.bed(X(5.0), D, 180, 1.8); r.night(X(3.8), D, 180, .45); r.night(X(6.2), D, 180, .45); r.tv(X(4.4), 16.5 + h, 0, 1.4); r.win((X(E0 - .2), 17.4, X(E0), 19.4), 0, 0, 2)
            r.ward(X(7.4 + h + .01), 16.6, X(8.08), 18.3, 'rR', 'open', 'E'); r.ward(X(8.92), 16.6, X(9.6 - h - .01), 18.3, 'rR', 'open', 'W')
            r.shower(X(10.6), 16.5 + h, X(W), 17.6, 'S'); r.glass(X(10.6), 16.5 + h, X(10.6), 17.6); r.wc(X(W), 18.2, 90); r.top(X(10.0), D - .5, X(11.8), D); r.basin(X(10.45), D, 180, .5, .36, .07); r.basin(X(11.3), D, 180, .5, .36, .07)
        suite(G, lambda *a: r.cut(*a), lambda v: v, False)
        CARS['amb-casa-2p-11'] = [(7.7, .25), (10.5, .25)]; r.at(0, 0)
        for t_, x, y in [('Jardín', 2.4, 2.4), ('Hall', 7.0, 7.2), ('Dormitorio 5', 4.1, 7.9), ('Baño', 4.5, 10.3), ('Lavadero', 10.0, 7.2), ('Escalera', 10.75, 9.6), ('Estar en doble altura', 5.2, 13.5), ('Comedor', 7.6, 14.9), ('Cocina', 10.8, 13.4), ('Dormitorio 4', 4.6, 17.5), ('Vestidor', 8.5, 19.4), ('Baño', 10.7, 18.6)]: r.text(t_, x, y, .18)
        capas(r, W, OX, -.95, [F, 9.0, 16.5, D]); titulo(r, 0, 'PLANTA BAJA', 'N.P.T. +0,00')
        X = lambda v: v + OX; A = lambda a, b, c, d: r.wall(X(a), b, X(c), d); K = lambda a, b, c, d: r.cut(X(a), b, X(c), d)
        shell(r, P, OX); A(E0, 9.0 - h, W, 9.0 + h); A(7.3 - h, F, 7.3 + h, 9.0)
        K(6.2, 8.9, 7.0, 9.1); r.door(X(7.0), 9.0, .8, 180, 90); r.bed(X(E0), 7.0, -90, 1.4); r.night(X(E0), 5.95, -90, .4); r.night(X(E0), 8.05, -90, .4); r.ward(X(3.3), 8.32, X(5.7), 9.0 - h, 'rRe', 'slide', 'S'); r.win((X(3.4), F - .2, X(6.2), F), 0, 0, 2)
        K(7.6, 8.9, 8.4, 9.1); r.door(X(7.6), 9.0, .8, 0, -90); r.bed(X(W), 7.0, 90, 1.4); r.night(X(W), 5.95, 90, .4); r.night(X(W), 8.05, 90, .4); r.ward(X(8.9), 8.32, X(11.3), 9.0 - h, 'rRe', 'slide', 'S'); r.win((X(8.3), F - .2, X(11.1), F), 0, 0, 2)
        A(5.4 - h, 9.0, 5.4 + h, 10.9 + h); A(E0, 10.9 - h, 5.4 + h, 10.9 + h); K(5.3, 9.9, 5.5, 10.6); r.door(X(5.4), 9.9, .7, 90, 90); r.shower(X(E0), 9.0 + h, X(3.7), 10.0, 'S'); r.glass(X(3.7), 9.0 + h, X(3.7), 10.0); r.wc(X(E0), 10.43, -90); r.basin(X(4.5), 9.0 + h, 0, .5, .36, .07); r.win((X(E0 - .2), 10.1, X(E0), 10.7), 0, 0, 1)
        A(9.3 - h, 9.0, 9.3 + h, 10.9); escU(r, OX + 9.55, 9.075); flecha(r, X(11.4), 10.4, 12.25, 'Baja', 12.65)
        # vacío sobre el estar, con su baranda
        r.at(0, 0); r.rect('BARANDAS', X(6.35), 10.9 + h, X(6.45), 16.5 - h); r.line('PISO', (X(E0), 10.9 + h), (X(6.35), 16.5 - h), True); r.line('PISO', (X(6.35), 10.9 + h), (X(E0), 16.5 - h), True); r.win((X(E0 - .2), 11.5, X(E0), 15.9), 0, 0, 4)
        A(9.3 - h, 13.6 - h, 9.3 + h, 16.5); A(9.3, 13.6 - h, W, 13.6 + h); K(9.2, 14.1, 9.4, 14.9); r.door(X(9.3), 14.1, .8, 90, -90); r.desk(X(W - .6), 14.3, X(W), 16.0); r.chair(X(W - .95), 15.15, 90); r.ward(X(9.5), 15.95, X(11.2), 16.5 - h, 'ee', 'open', 'S')
        suite(A, K, X, True); r.at(0, 0)
        for t_, x, y in [('Dormitorio 2', 5.6, 7.3), ('Dormitorio 3', 8.9, 7.3), ('Baño', 4.5, 10.3), ('Escalera', 10.75, 9.6), ('Vacío sobre estar', 4.5, 14.9), ('Pasillo', 7.9, 13.0), ('Escritorio', 10.4, 14.6), ('Dormitorio principal', 4.9, 17.5), ('Vestidor', 8.5, 19.4), ('Baño', 10.7, 18.6)]: r.text(t_, X(x), y, .18)
        titulo(r, OX, 'PLANTA ALTA', 'N.P.T. +2,90')

    @room('amb-casa-2p-12', 'Casa angosta en dos plantas entre medianeras, con patio de luz, cochera, lavadero al fondo y tres dormitorios',
          'Narrow two-storey townhouse with light well, carport, rear laundry and three bedrooms', C, 5.2, 24.0, .20)
    def f(r):
        W, D, OX, h, F = 5.2, 24.0, 10.0, .075, 5.6; r.w.clear(); G = lambda *a: r.wall(*a)
        shell(r, [(0, 0), (W, 0), (W, D), (0, D)], 0); r.cut(.1, -.25, 3.6, 0); r.cut(4.0, -.25, 5.0, 0)
        G(0, F - h, W, F + h); r.cut(3.9, F - .1, 4.9, F + .1); r.door(4.9, F, 1.0, 180, -90); r.win((.4, F - h, 3.3, F + h), 0, 0, 3); r.at(0, 0); r.rect('VEGETACION', 4.3, .6, 5.1, 4.2); r.plant(4.7, 1.5, .35); r.plant(4.7, 3.2, .35)
        # estar, patio de luz, comedor y cocina en un solo ambiente
        r.sofa(0, 7.6, -90, 2.2); r.table(1.75, 7.6, .38); r.armchair(1.9, 9.4, 180); r.tv(W, 7.6, 90, 1.5)
        G(0, 10.2 - h, 1.6 + h, 10.2 + h); G(1.6 - h, 10.2, 1.6 + h, 12.0); G(0, 12.0 - h, 1.6 + h, 12.0 + h); r.win((1.6 - h, 10.5, 1.6 + h, 11.7), 0, 0, 2); r.at(0, 0); r.rect('VEGETACION', 0, 10.2 + h, 1.6 - h, 12.0 - h); r.plant(.78, 11.1, .5)
        escU(r, 2.75, 10.275); flecha(r, 3.30, 13.45, 11.6, 'Sube', 13.85); G(2.6 - h, 10.2, 2.6 + h, 12.0); G(2.6, 10.2 - h, W, 10.2 + h)
        r.top(0, 12.0 + h, .62, 16.6); r.fridge(0, 12.5, -90); r.sink(0, 13.8, -90, .8, .45, 2); r.hob(0, 15.6, -90); r.dining(2.5, 14.9, 4.5, 15.8, 3)
        # dormitorio de planta baja, paso, lavadero y baño
        G(0, 16.8 - h, 3.9 + h, 16.8 + h); G(3.9 - h, 16.8, 3.9 + h, 20.2); G(0, 20.2 - h, 3.9 + h, 20.2 + h); r.cut(3.8, 19.2, 4.0, 20.0); r.door(3.9, 20.0, .8, -90, -90)
        r.bed(0, 18.4, -90, 1.4); r.night(0, 17.3, -90, .42); r.night(0, 19.5, -90, .42); r.ward(1.0, 16.8 + h, 3.3, 17.48, 'rRe', 'slide', 'N'); r.win((1.0, 20.2 - h, 2.8, 20.2 + h), 0, 0, 2)
        G(2.2 - h, 20.2, 2.2 + h, D); G(2.2, 22.0 - h, W, 22.0 + h); r.cut(2.1, 20.7, 2.3, 21.5); r.door(2.2, 21.5, .8, -90, 90); r.washer(4.5, 21.25); r.top(2.95, 21.3, 4.45, 22.0 - h); r.sink(3.7, 22.0 - h, 180, .5, .42, 1); r.cut(2.5, 21.9, 3.2, 22.1); r.at(0, 0)
        r.door(2.5, 22.0, .7, 0, 90); r.shower(4.1, 22.0 + h, W, 23.1, 'S'); r.glass(4.1, 22.0 + h, 4.1, 23.1); r.wc(W, 23.55, 90); r.basin(3.6, D, 180, .5, .36, .07)
        r.at(0, 0); r.rect('PISO', 0, 20.2 + h, 2.2 - h, D); r.rect('VEGETACION', 0, 22.6, 2.2 - h, D); r.plant(1.05, 23.3, .5)
        CARS['amb-casa-2p-12'] = [(2.0, .35)]; r.at(0, 0)
        for t_, x, y in [('Cochera', 2.0, 5.25), ('Estar', 3.4, 9.2), ('Patio de luz', .78, 11.75), ('Escalera', 3.95, 10.8), ('Cocina', 1.35, 16.3), ('Comedor', 3.5, 16.5), ('Dormitorio 3', 2.0, 18.4), ('Lavadero', 4.2, 20.7), ('Baño', 3.3, 23.3), ('Patio', 1.05, 21.5)]: r.text(t_, x, y, .18)
        capas(r, W, OX, -.95, [0, F, 10.2, 16.8, 20.2, D]); titulo(r, -2.7, 'PLANTA BAJA', 'N.P.T. +0,00')
        X = lambda v: v + OX; A = lambda a, b, c, d: r.wall(X(a), b, X(c), d); K = lambda a, b, c, d: r.cut(X(a), b, X(c), d); Y0, Y1 = 4.2, 20.2
        shell(r, [(0, Y0), (W, Y0), (W, Y1), (0, Y1)], OX)
        # dormitorio principal al frente con balcón
        r.at(0, 0); r.rect('PISO', X(0), Y0 - 1.5, X(W), Y0 - .2); r.rect('BARANDAS', X(0), Y0 - 1.5, X(W), Y0 - 1.44); r.win((X(.6), Y0 - .2, X(4.6), Y0), 0, 0, 4)
        r.bed(X(0), 6.4, -90, 1.8); r.night(X(0), 5.15, -90, .45); r.night(X(0), 7.65, -90, .45); r.tv(X(W), 6.4, 90, 1.4); r.ward(X(2.95), 9.5, X(5.15), 10.2 - h, 'rRe', 'slide', 'S')
        A(0, 10.2 - h, W, 10.2 + h); K(3.1, 10.1, 3.1, 10.1)
        # patio de luz, escalera y paso
        A(1.6 - h, 10.2, 1.6 + h, 12.0); A(0, 12.0 - h, 1.6 + h, 12.0 + h); r.win((X(1.6 - h), 10.5, X(1.6 + h), 11.7), 0, 0, 2); r.at(0, 0); r.line('PISO', (X(0), 10.2 + h), (X(1.6 - h), 12.0 - h), True); r.line('PISO', (X(1.6 - h), 10.2 + h), (X(0), 12.0 - h), True)
        escU(r, OX + 2.75, 10.275); flecha(r, X(4.6), 11.6, 13.45, 'Baja', 13.85)
        K(1.72, 10.1, 2.52, 10.3); r.door(X(2.52), 10.2, .8, 180, 90)
        # baño con doble mesada
        A(0, 15.6 - h, 2.9 + h, 15.6 + h); A(2.9 - h, 14.2, 2.9 + h, 15.6); A(1.6, 12.0 - h, 1.6 + h, 12.0 + h); A(1.9 - h, 12.0 - h, 1.9 + h, 14.2); A(1.9, 14.2 - h, 2.9 + h, 14.2 + h)
        K(2.8, 14.5, 3.0, 15.2); r.door(X(2.9), 14.5, .7, 90, 90); r.shower(X(0), 12.0 + h, X(1.9 - h), 13.0, 'S'); r.glass(X(0), 13.0, X(1.1), 13.0); r.wc(X(0), 13.5, -90); r.bidet(X(0), 14.15, -90); r.top(X(.3), 15.6 - h - .5, X(1.9), 15.6 - h); r.basin(X(.7), 15.6 - h, 180, .5, .36, .07); r.basin(X(1.5), 15.6 - h, 180, .5, .36, .07)
        # dormitorio del fondo con escritorio
        A(0, 16.8 - h, W, 16.8 + h); K(3.6, 16.7, 4.4, 16.9); r.door(X(3.6), 16.8, .8, 0, 90); r.bed(X(0), 18.7, -90, 1.4); r.night(X(0), 17.65, -90, .4); r.night(X(0), 19.75, -90, .4); r.ward(X(.6), 16.8 + h, X(3.0), 17.48, 'rRe', 'slide', 'N'); r.desk(X(W - .6), 18.2, X(W), 19.8); r.chair(X(W - .95), 19.0, 90); r.win((X(1.0), Y1, X(4.2), Y1 + .2), 0, 0, 3)
        r.ward(X(0), 15.6 + h, X(.62), 16.8 - h, 'ee', 'open', 'E'); r.at(0, 0)
        for t_, x, y in [('Balcón', 2.6, 3.4), ('Dormitorio principal', 3.3, 8.6), ('Vacío', .78, 11.1), ('Escalera', 3.95, 10.8), ('Baño', 1.5, 13.6), ('Paso', 4.0, 15.4), ('Dormitorio 2', 3.3, 18.0)]: r.text(t_, X(x), y, .18)
        titulo(r, OX - 2.7, 'PLANTA ALTA', 'N.P.T. +2,90')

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
        else: D['items'].insert(max(i for i, x in enumerate(D['items']) if x['id'] == 'amb-depto-02' or x['id'].startswith('amb-casa-')) + 1, it); have = {x['id']: i for i, x in enumerate(D['items'])}
    json.dump(D, open(I, 'w'), ensure_ascii=False, indent=0); print(len(D['items']), 'ambientes')
