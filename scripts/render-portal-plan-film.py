#!/usr/bin/env python3
"""Video de la planta del portal, dibujado con la geometria del DXF publicado.

Uso: python3 scripts/render-portal-plan-film.py   (requiere ezdxf, cairocffi, numpy, Pillow y ffmpeg)
Escribe portal/media/plan.mp4, plan.webp y casa-papel.webp. Los capitulos del portal empiezan en 0, 8,4 y 15,4 s.
"""
import pathlib, subprocess
import cairocffi as cairo, ezdxf, numpy as np
from PIL import Image
from ezdxf.addons.drawing import Frontend, RenderContext, config
from ezdxf.addons.drawing.backend import Backend

ROOT = pathlib.Path(__file__).resolve().parents[1]
DXF = ROOT / 'examples/plantas/casa-dos-plantas.dxf'
OUT = ROOT / 'portal/media'
W, H, FPS, END = 1008, 672, 24, 21.5
DARK, PAPER = (.034, .040, .050), (.975, .97, .955)

class Recorder(Backend):
    """Guarda lineas y rellenos ya resueltos por capa, incluidas las piezas de los bloques."""
    def __init__(self): super().__init__(); self.items = []
    def add(self, kind, polys, p): self.items.append((kind, p.layer, p.color, polys))
    def set_background(self, color): pass
    def draw_point(self, pos, p): pass
    def draw_line(self, a, b, p): self.add('L', [[(a.x, a.y), (b.x, b.y)]], p)
    def draw_solid_lines(self, lines, p): self.add('L', [[(a.x, a.y), (b.x, b.y)] for a, b in lines], p)
    def draw_path(self, path, p): self.add('L', [[(v.x, v.y) for v in path.flattening(.003)]], p)
    def draw_filled_paths(self, paths, p): self.add('F', [[(v.x, v.y) for v in q.flattening(.002)] for q in paths], p)
    def draw_filled_polygon(self, pts, p): self.add('F', [[(v.x, v.y) for v in pts.vertices()]], p)
    def draw_image(self, *a): pass
    def clear(self): pass

LEGEND = [('MUROS', 'WALLS', (1, 1, 1), {'MUROS', 'HATCH_MUROS', 'ESCALERA', 'CUBIERTAS', 'PROYECCIONES', 'LINEA_MUNICIPAL', 'PILETA'}),
          ('PUERTAS · VENTANAS', '', (.95, .74, .47), {'PUERTAS', 'PUERTAS_HOJA', 'VENTANAS', 'VENTANAS_VIDRIO'}),
          ('MOBILIARIO', '', (.88, .71, 1), {'MOBILIARIO', 'PLACARES', 'VEHICULOS', 'VEGETACION'}),
          ('SANITARIOS · COCINA', '', (.54, .89, .87), {'SANITARIOS', 'ARTEFACTOS', 'COCINA'}),
          ('HATCH PISOS', '', (.5, .53, .56), {'HATCH_PISOS', 'HATCH_TERRAZAS'}),
          ('COTAS', '', (1, 1, 1), {'COTAS'}), ('TEXTOS', '', (1, 1, 1), {'TEXTOS'})]
GROUP = {layer: i for i, row in enumerate(LEGEND) for layer in row[3]}
def load():
    doc = ezdxf.readfile(DXF); r = Recorder()
    Frontend(RenderContext(doc), r, config=config.Configuration(hatch_policy=config.HatchPolicy.NORMAL)).draw_layout(doc.modelspace())
    floors = ([], [])
    for kind, layer, color, polys in r.items:
        polys = [p for p in polys if len(p) > 1]
        if not polys: continue
        c = tuple(int(color[i:i + 2], 16) / 255 for i in (1, 3, 5))
        xs = [p[0] for q in polys for p in q]; ys = [p[1] for q in polys for p in q]
        floors[1 if min(xs) > 26.9 else 0].append((kind, layer, c, polys, (min(xs), min(ys), max(xs), max(ys))))
    order = lambda e: 0 if e[1].startswith('HATCH_P') or e[1].startswith('HATCH_T') else 1 if e[1] == 'HATCH_MUROS' else 2 if e[1] == 'MUROS' else 3
    return [sorted(f, key=order) for f in floors]

smooth = lambda t: 0 if t <= 0 else 1 if t >= 1 else t * t * t * (t * (6 * t - 15) + 10)
def keyed(keys, t):
    if t <= keys[0][0]: return keys[0][1]
    for (a, va), (b, vb) in zip(keys, keys[1:]):
        if t <= b:
            s = smooth((t - a) / (b - a)); return tuple(p + (q - p) * s for p, q in zip(va, vb))
    return keys[-1][1]
def ramp(keys, t): return keyed([(a, (b,)) for a, b in keys], t)[0]

# Camara: centro x, centro y, ancho visible (m)
ALL0, ALL1 = (8.0, 5.1, 36), (41.2, 5.0, 30)
CAM0 = [(0, ALL0), (.8, ALL0), (2.3, (5.35, 2.15, 6.6)), (3.9, (5.35, 2.25, 6.3)), (4.9, (6.0, 7.2, 12)), (5.6, (6.4, 7.2, 12)), (6.6, (16.6, 6.6, 15)), (7.1, (16.8, 6.6, 15)), (8.0, ALL0)]
CAM1 = [(8.4, ALL1), (9.2, ALL1), (10.3, (45.9, 2.6, 9.4)), (11.7, (45.9, 2.6, 9.1)), (12.9, (38.2, 6.6, 10.5)), (13.9, (38.2, 6.4, 10.5)), (14.9, ALL1), (15.6, ALL1)]
FLOOR = [(8.0, 0), (8.38, 1), (15.0, 1), (15.38, 0)]
OFF = {2: [(16.3, 1), (16.7, 0), (18.3, 1)], 3: [(16.7, 1), (17.1, 0), (18.3, 1)], 4: [(17.1, 1), (17.5, 0), (18.3, 1)]}
OFF = {k: [v[0], v[1], (18.0, 0), (18.4, 1)] for k, v in OFF.items()}
PAPERKEY = [(18.9, 0), (19.5, 1), (21.0, 1), (21.45, 0)]

def ink(c, paper):
    if min(c) > .8: dark = (.07, .07, .08)
    else:
        k = .52; dark = tuple(v * k for v in c)
    return tuple(a + (b - a) * paper for a, b in zip(c, dark))
def text(ctx, x, y, s, size, color, bold=False, alpha=1):
    ctx.select_font_face('Roboto', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size); ctx.set_source_rgba(*color, alpha); ctx.move_to(x, y); ctx.show_text(s); ctx.new_path()
def rounded(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    for cx, cy, a in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        ctx.arc(cx, cy, r, np.radians(a), np.radians(a + 90))
    ctx.close_path()

def plan(ctx, items, cam, on, paper, alpha):
    cx, cy, span = cam; k = W / span; hw, hh = span / 2, span / 2 * H / W
    for kind, layer, color, polys, b in items:
        if b[2] < cx - hw or b[0] > cx + hw or b[3] < cy - hh or b[1] > cy + hh: continue
        a = on.get(GROUP.get(layer, 0), 1) * alpha
        if a < .004: continue
        for q in polys:
            ctx.move_to((q[0][0] - cx) * k + W / 2, (cy - q[0][1]) * k + H / 2)
            for p in q[1:]: ctx.line_to((p[0] - cx) * k + W / 2, (cy - p[1]) * k + H / 2)
        if layer == 'HATCH_MUROS': c = tuple(v + (0 - v) * paper for v in (.115, .13, .155))
        else: c = ink(color, paper)
        if kind == 'F':
            ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); ctx.set_source_rgba(*c, a); ctx.fill()
        else:
            w = 1.55 if layer == 'MUROS' else .8 if layer.startswith(('HATCH', 'COTAS')) else 1.0
            if layer.startswith('HATCH'): a *= .42
            ctx.set_source_rgba(*c, a); ctx.set_line_width(w * (k / 40) ** .3); ctx.stroke()

def frame(floors, t):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); ctx = cairo.Context(s); ctx.set_line_join(cairo.LINE_JOIN_MITER)
    paper, up = ramp(PAPERKEY, t), ramp(FLOOR, t); on = {k: ramp(v, t) for k, v in OFF.items()}
    ctx.set_source_rgb(*(a + (b - a) * paper for a, b in zip(DARK, PAPER))); ctx.paint()
    if up < 1: plan(ctx, floors[0], keyed(CAM0, t) if t < 12 else ALL0, on, paper, 1 - up)
    if up > 0: plan(ctx, floors[1], keyed(CAM1, t), {}, paper, up)
    fg = tuple(1 + (.08 - 1) * paper for _ in range(3)); panel = tuple(a + (b - a) * paper for a, b in zip((.062, .078, .10), (.945, .94, .925)))
    title = 'PLANTA ALTA · NPT +3,00' if up > .5 else 'PLANTA BAJA · NPT ±0,00'
    rounded(ctx, 18, 16, 268, 52, 9); ctx.set_source_rgba(*panel, .93); ctx.fill()
    text(ctx, 32, 39, title, 16.5, fg, True); text(ctx, 32, 57, 'Casa de 323 m² · DXF 1:1 · bloques editables', 11.2, fg, alpha=.66)
    x, y = W - 196, H - 190; rounded(ctx, x, y, 178, 172, 9); ctx.set_source_rgba(*panel, .93); ctx.fill()
    text(ctx, x + 14, y + 21, 'CAPAS', 10, fg, True, .62)
    for i, (name, _, c, _) in enumerate(LEGEND):
        a = on.get(i, 1); yy = y + 42 + i * 19.6; f = .32 + .68 * a
        ctx.arc(x + 18, yy - 3.6, 4, 0, 7); ctx.set_source_rgba(*ink(c, paper), f); ctx.fill()
        text(ctx, x + 31, yy, name, 10.6, fg, alpha=f); text(ctx, x + 149, yy, 'ON' if a > .5 else 'OFF', 9.4, fg, alpha=.6 * f)
    return np.ndarray((H, s.get_stride() // 4, 4), np.uint8, bytes(s.get_data()))[:, :W, :3]

def main():
    floors = load()
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an',
                           '-c:v', 'libx264', '-preset', 'slow', '-crf', '31', '-tune', 'animation', '-g', '96', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT / 'plan.mp4')], stdin=subprocess.PIPE)
    for i in range(round(END * FPS)): ff.stdin.write(frame(floors, i / FPS).tobytes())
    ff.stdin.close(); assert ff.wait() == 0
    for name, t in (('plan', .2), ('casa-papel', 20.2)):
        Image.fromarray(frame(floors, t)[:, :, ::-1]).save(OUT / f'{name}.webp', quality=88, method=6)

if __name__ == '__main__': main()
