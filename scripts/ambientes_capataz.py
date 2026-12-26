"""Blackline · capataz de baños (26 dic 2026). Revisa cada baño completo de un ambiente antes de dibujarlo:
- lleva inodoro, bidé, lavatorio (doble si la mesada da 1,25 m o más, como el vanitory doble de Axo) y ducha o bañera;
- el bidé va al lado del inodoro, contra el mismo muro, con 0,55 m libres al frente y sin tocar la puerta;
- la bañera va contra el muro; si entre su punta y el otro muro queda un hueco, se completa con una banquina
  a la altura de la bañera, y si el hueco pasa de 1,20 m, con una ducha.
Corrige lo que entra y anota lo que no, en Room.notes. Uso: lo llama Room antes de sacar el DXF y el SVG."""
import math
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union
from shapely import affinity

FIX = {'wc', 'bidet', 'basin', 'top', 'tub', 'shower', 'sink', 'hob', 'fridge', 'tall', 'flue', 'stool', 'dining', 'sofa', 'lsofa',
       'cushion', 'box', 'fire', 'lounger', 'stairs', 'bed', 'night', 'bench', 'armchair', 'chair', 'table', 'desk', 'tv', 'plant',
       'closet', 'towel', 'glass', 'slide'}


def shape(q):
    """Un trazo como figura: polígono cerrado, línea con un poco de cuerpo o círculo."""
    if q[0] == 'poly':
        P = q[2]
        if q[3] and len(P) >= 3:
            g = Polygon(P)
            return g if g.is_valid else g.buffer(0)
        return LineString(P).buffer(.01) if len(P) >= 2 else None
    if q[0] == 'circ':
        return Point(q[2]).buffer(q[3], 12)
    return None


def foot(r, c):
    G = [shape(q) for q in r.p[c['i']:c['j']]]
    G = [g for g in G if g is not None and not g.is_empty]
    return unary_union(G).convex_hull if G else None


def local(x, y, rot, x0, y0, x1, y1):
    """Rectángulo en las coordenadas de un artefacto: origen en el medio del respaldo, mirando a +y."""
    return affinity.translate(affinity.rotate(box(x0, y0, x1, y1), rot, origin=(0, 0)), x, y)


def swing(r, c):
    """La puerta abierta: el sector que barre la hoja."""
    hx, hy, w, close = c['a'][:4]
    sweep = c['a'][4] if len(c['a']) > 4 else c['k'].get('sweep', 90)
    n = 24
    P = [(hx, hy)] + [(hx + w * math.cos(math.radians(close + sweep * i / n)), hy + w * math.sin(math.radians(close + sweep * i / n))) for i in range(n + 1)]
    return Polygon(P).buffer(.02)


def args(c, names, defaults):
    v = dict(zip(names, defaults))
    v.update(dict(zip(names, c['a'])))
    v.update(c['k'])
    return v


class Bath:
    def __init__(s, r):
        s.r = r
        s.W = unary_union(r.walls())
        s.calls = list(getattr(r, 'calls', []))
        s.notes = []

    def solid(s, skip=()):
        """Lo que ocupa lugar: muebles y artefactos (no alfombras ni textos) y las puertas abiertas."""
        G = []
        for c in s.calls:
            if c in skip or c.get('gone'):
                continue
            if c['n'] == 'door':
                G.append(swing(s.r, c))
            elif c['n'] in FIX:
                g = foot(s.r, c)
                if g is not None:
                    G.append(g)
        return unary_union(G) if G else Polygon()

    def same(s, a, b):
        """Dos puntos en el mismo local: la recta entre ellos no cruza un muro."""
        return not LineString([a, b]).buffer(.005).intersects(s.W.buffer(-.01))

    def of(s, n):
        return [c for c in s.calls if c['n'] == n and not c.get('gone')]

    def at(s, c):
        x, y = c['a'][0], c['a'][1]
        return (x, y)

    def centre(s, c):
        g = foot(s.r, c)
        return (g.centroid.x, g.centroid.y) if g is not None else None

    def redo(s, c, n, *a, **k):
        """Borra los trazos de una pieza y la dibuja de nuevo con otros datos."""
        c['gone'] = True
        for i in range(c['i'], c['j']):
            s.r.p[i] = ('gone',)
        return s.add(n, *a, **k)

    def add(s, n, *a, **k):
        before = len(s.r.calls)
        getattr(s.r, n)(*a, **k)
        c = s.r.calls[before]
        s.calls.append(c)
        return c

    # ---------------------------------------------------------------- reglas
    def full(s, wc):
        p = s.at(wc)
        for c in s.of('shower') + s.of('tub'):
            q = s.centre(c)
            if q and math.dist(p, q) < 4.2 and s.same(p, q):
                return True
        return False

    def bidet(s, wc):
        p = s.at(wc)
        for c in s.of('bidet'):
            if math.dist(p, s.at(c)) < 1.6 and s.same(p, s.at(c)):
                return 'ok'
        x, y = p
        rot = wc['a'][2] if len(wc['a']) > 2 else wc['k'].get('r', 0)
        ux, uy = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        busy = s.solid(skip=(wc,))
        room = s.W.buffer(-.01)
        for d in (.62, .66, .70, .75, .80, .85, .90):
            for k in (1, -1):
                bx, by = x + ux * d * k, y + uy * d * k
                body = local(bx, by, rot, -.30, .005, .30, .53)
                front = local(bx, by, rot, -.20, .53, .20, 1.08)
                back = local(bx, by, rot, -.18, -.06, .18, -.005)
                if body.intersects(room) or front.intersects(room):
                    continue
                if body.intersects(busy) or front.intersects(busy):
                    continue
                if back.intersection(s.W).area < back.area * .7:
                    continue
                if not s.same(p, (bx, by)):
                    continue
                if not box(-.02, -.02, s.r.W + .02, s.r.D + .02).contains(body):
                    continue
                s.add('bidet', bx, by, rot)
                return 'added'
        # Si al lado no entra, contra otro muro del mismo baño, lo más cerca del inodoro que se pueda.
        best = None
        for r2 in (0, 90, 180, 270):
            vx, vy = -math.sin(math.radians(r2)), math.cos(math.radians(r2))
            for i in range(-44, 45):
                for j in range(-44, 45):
                    bx, by = round(x + i * .05, 3), round(y + j * .05, 3)
                    dd = math.dist((x, y), (bx, by))
                    if dd < .55 or dd > 2.2 or (best and dd >= best[0]):
                        continue
                    back = local(bx, by, r2, -.18, -.06, .18, -.005)
                    if back.intersection(s.W).area < back.area * .7:
                        continue
                    body = local(bx, by, r2, -.30, .005, .30, .53)
                    front = local(bx, by, r2, -.20, .53, .20, 1.08)
                    if body.intersects(room) or front.intersects(room) or body.intersects(busy) or front.intersects(busy):
                        continue
                    if local(x, y, rot, -.19, 0, .19, .70).intersects(body) or not s.same((x, y), (bx, by)):
                        continue
                    if not box(-.02, -.02, s.r.W + .02, s.r.D + .02).contains(body):
                        continue
                    best = (dd, bx, by, r2)
        if best:
            s.add('bidet', best[1], best[2], best[3])
            return 'added'
        return 'no room'

    def shrink(s, wc):
        """La mesada de dos lavatorios pegada al inodoro se acorta 0,72 m del lado del inodoro y queda con uno."""
        p = s.at(wc)
        for t in s.of('top'):
            x0, y0, x1, y1 = t['a'][:4]
            x0, x1, y0, y1 = min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1)
            T = box(x0, y0, x1, y1)
            if T.distance(Point(p)) > .9 or not s.same(p, (T.centroid.x, T.centroid.y)):
                continue
            on = [b for b in s.of('basin') if T.buffer(.06).contains(Point(s.at(b)))]
            along_x = x1 - x0 >= y1 - y0
            L = (x1 - x0) if along_x else (y1 - y0)
            if len(on) < 2 or L - .72 < .70:
                continue
            near_lo = (abs(p[0] - x0) < abs(p[0] - x1)) if along_x else (abs(p[1] - y0) < abs(p[1] - y1))
            if along_x:
                x0, x1 = (x0 + .72, x1) if near_lo else (x0, x1 - .72)
            else:
                y0, y1 = (y0 + .72, y1) if near_lo else (y0, y1 - .72)
            v = args(on[0], ('x', 'y', 'r', 'w', 'd', 'off', 'kind'), (0, 0, 0, .5, .36, .07, 'rect'))
            s.redo(t, 'top', x0, y0, x1, y1, *t['a'][4:5])
            for b in on[1:]:
                b['gone'] = True
                for i in range(b['i'], b['j']):
                    s.r.p[i] = ('gone',)
            nx, ny = ((x0 + x1) / 2, v['y']) if along_x else (v['x'], (y0 + y1) / 2)
            s.redo(on[0], 'basin', nx, ny, r=v['r'], w=min(v['w'], (x1 - x0 if along_x else y1 - y0) - .2), d=v['d'], off=v['off'], kind=v['kind'])
            return True
        return False

    def basins(s, wc):
        """Mesada de 1,40 m o más con un solo lavatorio: van dos."""
        p = s.at(wc)
        out = []
        for t in s.of('top'):
            x0, y0, x1, y1 = t['a'][:4]
            T = box(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))
            c = (T.centroid.x, T.centroid.y)
            if math.dist(p, c) > 4.2 or not s.same(p, c):
                continue
            on = [b for b in s.of('basin') if T.buffer(.06).contains(Point(s.at(b)))]
            L = max(abs(x1 - x0), abs(y1 - y0))
            if len(on) != 1 or L < 1.25:
                continue
            b = on[0]
            v = args(b, ('x', 'y', 'r', 'w', 'd', 'off', 'kind'), (0, 0, 0, .5, .36, .07, 'rect'))
            along_x = abs(x1 - x0) >= abs(y1 - y0)
            w = min(v['w'], L / 2 - .22)
            if w < .40:
                continue
            pos = [c[0] - L / 4, c[0] + L / 4] if along_x else [c[1] - L / 4, c[1] + L / 4]
            first = True
            for q in pos:
                nx, ny = (q, v['y']) if along_x else (v['x'], q)
                k = dict(r=v['r'], w=w, d=v['d'], off=v['off'], kind=v['kind'])
                if first:
                    s.redo(b, 'basin', nx, ny, **k)
                    first = False
                else:
                    s.add('basin', nx, ny, **k)
            out.append('double')
        return out

    def ray(s, start, ux, uy, half, ox, oy, busy, limit=3.0):
        """Cuánto hay libre desde la punta de la bañera hacia (ux,uy), en el ancho de la bañera; y contra qué choca."""
        step, g = .01, 0.0
        while g < limit:
            g2 = g + step
            band = Polygon([(start[0] + ox * half + ux * g, start[1] + oy * half + uy * g), (start[0] - ox * half + ux * g, start[1] - oy * half + uy * g),
                            (start[0] - ox * half + ux * g2, start[1] - oy * half + uy * g2), (start[0] + ox * half + ux * g2, start[1] + oy * half + uy * g2)])
            if band.intersects(s.W.buffer(-.005)):
                return g, 'wall'
            if band.intersects(busy):
                return g, 'thing'
            g = g2
        return g, 'open'

    def tub(s, t):
        v = args(t, ('x', 'y', 'r', 'l', 'w', 'kind'), (0, 0, 0, 1.7, .75, 'free'))
        rot = v['r']
        if rot % 90:
            return 'angled'
        ux, uy = round(math.cos(math.radians(rot))), round(math.sin(math.radians(rot)))
        ox, oy = -uy, ux
        x, y, l, w = v['x'], v['y'], v['l'], v['w']
        body = local(x, y, rot, -l / 2, -w / 2, l / 2, w / 2)
        busy = s.solid(skip=(t,))
        moved = False
        if not body.buffer(.04).intersects(s.W):
            # Exenta: se apoya de costado contra el muro más cercano, si hasta él no hay nada en el camino.
            p, kp = s.ray((x + ox * w / 2, y + oy * w / 2), ox, oy, l / 2 - .01, ux, uy, busy, 1.6)
            m, km = s.ray((x - ox * w / 2, y - oy * w / 2), -ox, -oy, l / 2 - .01, ux, uy, busy, 1.6)
            opts = [(g, k) for g, k in ((p, 1), (m, -1)) if (kp if k == 1 else km) == 'wall']
            if not opts:
                return 'free-standing'
            g, k = min(opts)
            x, y = x + ox * g * k, y + oy * g * k
            t = s.redo(t, 'tub', x, y, rot, l, w, v['kind'])
            moved = True
        half = w / 2 - .01
        a, ka = s.ray((x + ux * l / 2, y + uy * l / 2), ux, uy, half, ox, oy, busy)
        b, kb = s.ray((x - ux * l / 2, y - uy * l / 2), -ux, -uy, half, ox, oy, busy)
        if a < .03 or b < .03:
            gap, kind, sign = (b, kb, -1) if a < .03 else (a, ka, 1)
        else:
            # Contra el muro más cercano, si es muro; el hueco queda del otro lado.
            if ka == 'wall' and (a <= b or kb != 'wall'):
                d, gap, kind, sign = a, b + a, kb, -1
                x, y = x + ux * a, y + uy * a
            elif kb == 'wall':
                d, gap, kind, sign = b, a + b, ka, 1
                x, y = x - ux * b, y - uy * b
            else:
                return 'loose'
            t = s.redo(t, 'tub', x, y, rot, l, w, v['kind'])
            moved = True
        if gap < .03 or kind != 'wall':
            return 'moved' if moved else 'ok'
        e0 = (x + ux * sign * l / 2, y + uy * sign * l / 2)
        e1 = (e0[0] + ux * sign * gap, e0[1] + uy * sign * gap)
        P = [(e0[0] + ox * w / 2, e0[1] + oy * w / 2), (e0[0] - ox * w / 2, e0[1] - oy * w / 2), (e1[0] - ox * w / 2, e1[1] - oy * w / 2), (e1[0] + ox * w / 2, e1[1] + oy * w / 2)]
        X, Y = [q[0] for q in P], [q[1] for q in P]
        x0, y0, x1, y1 = min(X), min(Y), max(X), max(Y)
        if gap > 1.20:
            side = ('E' if sign * ux > 0 else 'W') if abs(ux) > .5 else ('N' if sign * uy > 0 else 'S')
            s.add('shower', x0, y0, x1, y1, side)
            if abs(ux) > .5:
                gx = e0[0]
                s.add('glass', gx, y0, gx, y1)
            else:
                gy = e0[1]
                s.add('glass', x0, gy, x1, gy)
            return 'shower'
        # La banquina va al DXF como bloque BANQUINA en la capa de mesadas, así Axo la levanta a la altura de la bañera.
        c = s.add('box', 'BANQUINA', x0, y0, x1, y1)
        s.r.ledges = getattr(s.r, 'ledges', []) + [(x0, y0, x1, y1)]
        return 'ledge'


def banos(r):
    """Revisa todos los baños completos del ambiente. Devuelve lo hecho y deja las notas en r.notes."""
    B = Bath(r)
    done = {'bidet': 0, 'double': 0, 'ledge': 0, 'shower': 0, 'moved': 0, 'no room': 0, 'baths': 0}
    for t in list(B.of('tub')):
        k = B.tub(t)
        if k in done:
            done[k] += 1
    for wc in list(B.of('wc')):
        if not B.full(wc):
            continue
        done['baths'] += 1
        k = B.bidet(wc)
        if k == 'no room' and B.shrink(wc):
            # Primero el bidé: la mesada de dos lavatorios junto al inodoro pasa a uno y deja lugar.
            k = B.bidet(wc)
            done['single'] = done.get('single', 0) + 1
        if k == 'added':
            done['bidet'] += 1
        elif k == 'no room':
            done['no room'] += 1
            B.notes.append('sin lugar para el bidé junto al inodoro en %.2f, %.2f' % B.at(wc))
        done['double'] += len(B.basins(wc))
    r.p = [q for q in r.p if q[0] != 'gone']
    r.notes = B.notes
    return done
