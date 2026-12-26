"""Arma un video del portal a partir de capturas reales del navegador (mismo estilo que scripts/portal-films/film.py:
cámara que se acerca, cursor, círculo del clic, fundidos y rótulo abajo a la izquierda).
Uso: python3 compose.py receta.json salida.mp4 [--muestra]
receta: {"dir":..., "size":[1344,896], "shots":[{"img":clave,"at":[x,y]|null,"hold":s,"cap":[a,b],"cam":[cx,cy,w]|null,"mark":nombre}]}
"""
import sys, json, glob, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont
R = json.load(open(sys.argv[1])); OUT = sys.argv[2]; TEST = '--muestra' in sys.argv
FPS = 24; OW, OH = 1008, 672
SW, SH = R.get('size', [1344, 896])
F1 = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 23)
F2 = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Regular.otf', 14)
def load(k):
    p = [f for f in glob.glob(R['dir'] + '/*' + k + '*')]
    assert len(p) == 1, (k, p)
    im = Image.open(p[0]).convert('RGB')
    if im.size != (SW, SH): im = im.resize((SW, SH), Image.LANCZOS)
    return np.asarray(im).astype(np.float32)
E = lambda t: t * t * (3 - 2 * t)
# cursor
cur = Image.new('RGBA', (120, 160), (0, 0, 0, 0)); d = ImageDraw.Draw(cur)
P = [(8, 6), (8, 112), (33, 88), (50, 128), (68, 120), (51, 81), (86, 81)]
d.polygon(P, fill=(255, 255, 255, 255)); d.line(P + [P[0]], fill=(15, 18, 22, 255), width=7, joint='curve')
CUR = np.asarray(cur.resize((30, 40), Image.LANCZOS)).astype(np.float32)
chips = {}
def chip(c):
    if c in chips: return chips[c]
    w = int(max(F1.getlength(c[0]), F2.getlength(c[1]) if c[1] else 0)) + 36; h = 66 if c[1] else 46
    m = Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0))
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), 22, fill=(13, 17, 23, 236), outline=(70, 80, 92, 255), width=2)
    m = m.resize((w, h), Image.LANCZOS); dd = ImageDraw.Draw(m)
    dd.text((18, 9), c[0], font=F1, fill=(245, 247, 250, 255))
    if c[1]: dd.text((18, 40), c[1], font=F2, fill=(172, 184, 196, 255))
    chips[c] = np.asarray(m).astype(np.float32); return chips[c]
def over(o, A, x, y, a=1.):
    h, w = A.shape[:2]; x, y = int(round(x)), int(round(y))
    x0, y0 = max(0, x), max(0, y); x1, y1 = min(OW, x + w), min(OH, y + h)
    if x1 <= x0 or y1 <= y0: return
    S = A[y0 - y:y1 - y, x0 - x:x1 - x]; al = S[..., 3:4] / 255 * a
    o[y0:y1, x0:x1] = o[y0:y1, x0:x1] * (1 - al) + S[..., :3] * al
FULL = (SW / 2, SH / 2, SW)
frames = []  # (img, cam, cur, show, cap, click)
st = {'img': None, 'cam': FULL, 'cur': (SW * .6, SH * .55), 'cap': ('', ''), 'click': 0, 'show': True}
def put():
    frames.append((st['img'], st['cam'], st['cur'], st['show'], st['cap'], st['click'])); st['click'] = max(0, st['click'] - 1)
def hold(s):
    for _ in range(round(s * FPS)): put()
def move(to, s=.7, cam=None):
    n = max(2, round(s * FPS)); x0, y0 = st['cur']; c0 = st['cam']
    for i in range(1, n + 1):
        t = E(i / n); st['cur'] = (x0 + (to[0] - x0) * t, y0 + (to[1] - y0) * t)
        if cam: st['cam'] = tuple(a + (b - a) * t for a, b in zip(c0, cam))
        put()
def camto(cam, s=.6):
    n = max(2, round(s * FPS)); c0 = st['cam']
    for i in range(1, n + 1):
        t = E(i / n); st['cam'] = tuple(a + (b - a) * t for a, b in zip(c0, cam)); put()
def fade(new, s=.35):
    old = st['img']; n = max(1, round(s * FPS))
    for i in range(1, n + 1):
        st['img'] = old * (1 - i / n) + new * (i / n); put()
    st['img'] = new
marks = []
for k, sh in enumerate(R['shots']):
    img = load(sh['img'])
    if sh.get('mark'): marks.append((sh['mark'], round(len(frames) / FPS, 2)))
    cam = tuple(sh['cam']) if sh.get('cam') else None
    if st['img'] is None:
        st['img'] = img; st['cap'] = tuple(sh.get('cap', ('', '')))
        if cam: st['cam'] = cam
        hold(sh.get('hold', 2)); continue
    if sh.get('cap') and not sh.get('capafter'): st['cap'] = tuple(sh['cap'])
    if sh.get('at'):
        move(sh['at'], sh.get('move', .7), cam if sh.get('camfirst', True) else None); hold(.12)
        st['click'] = 9; hold(.12)
    elif cam: camto(cam)
    fade(img, sh.get('fade', .35))
    if sh.get('cap') and sh.get('capafter'): st['cap'] = tuple(sh['cap'])
    if sh.get('cam2'): camto(tuple(sh['cam2']), sh.get('cam2s', .8))
    if sh.get('then'):
        move(sh['then'], .7)
    if sh.get('cap2'): hold(sh.get('hold', 1.6) / 2); st['cap'] = tuple(sh['cap2']); hold(sh.get('hold', 1.6) / 2)
    else: hold(sh.get('hold', 1.6))
if R.get('end'):
    e = R['end']
    if e.get('cap'): st['cap'] = tuple(e['cap'])
    if e.get('at'): move(e['at'], .8, tuple(e['cam']) if e.get('cam') else None)
    hold(e.get('hold', 2.2))
# compose
fr = frames[::FPS] if TEST else frames
ff = None if TEST else subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(R.get('crf', 24)), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
last = None; age = 99
for i, (im, (cx, cy, w), (mx, my), show, cp, ck) in enumerate(fr):
    h = w * OH / OW; cx = min(max(cx, w / 2), SW - w / 2); cy = min(max(cy, h / 2), SH - h / 2)
    x0, y0 = cx - w / 2, cy - h / 2
    crop = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).crop((int(x0), int(y0), int(x0 + w), int(y0 + h)))
    o = np.asarray(crop.resize((OW, OH), Image.LANCZOS)).astype(np.float32).copy()
    s = OW / w; X, Y = (mx - x0) * s, (my - y0) * s
    if ck:
        t = 1 - ck / 9; ov = Image.fromarray(o.astype(np.uint8)); dr = ImageDraw.Draw(ov); r = 8 + 26 * t
        dr.ellipse((X - r, Y - r, X + r, Y + r), outline=(90, 190, 255), width=3)
        o = o * t + np.asarray(ov).astype(np.float32) * (1 - t)
    if show: over(o, CUR, X - 2, Y - 2)
    if cp != last: last = cp; age = 0
    age += 1
    if cp[0]: c = chip(cp); over(o, c, 18, OH - 18 - c.shape[0], min(1, age / 7))
    out = np.clip(o, 0, 255).astype(np.uint8)
    if TEST: Image.fromarray(out).save(f'/tmp/muestra-{i:02d}.jpg', quality=85)
    else: ff.stdin.write(out.tobytes())
if ff: ff.stdin.close(); ff.wait()
print(OUT, round(len(frames) / FPS, 2), 's', 'marcas', marks)
