#!/usr/bin/env python3
"""Lámina y miniatura de una planta dibujadas desde su DXF (lo mismo que se descarga e inserta).
Uso: python3 scripts/plan-preview.py prims.json salida.jpg salida.webp
Las primitivas salen de scripts/dxf-prims.mjs. Papel blanco, muros macizos, cada capa con el color de su familia."""
import json, math, sys
from PIL import Image, ImageDraw, ImageFont
P = json.load(open(sys.argv[1]))
INK = {'MUROS': (31, 31, 29), 'VENTANAS': (47, 120, 170), 'VIDRIO': (47, 120, 170), 'PUERTAS': (160, 105, 40), 'SANITARIOS': (30, 128, 124),
       'GRIFERIA': (30, 128, 124), 'ARTEFACTOS': (30, 128, 124), 'COCINA': (170, 128, 30), 'MESADAS': (170, 128, 30), 'EQUIPAMIENTO': (112, 72, 150),
       'MOBILIARIO': (112, 72, 150), 'MUEBLES': (112, 72, 150), 'PLACARES': (98, 130, 40), 'VEHICULOS': (90, 110, 140), 'VEGETACION': (70, 130, 70),
       'COTAS': (90, 90, 90), 'TEXTOS': (40, 40, 40), 'ROTULO': (40, 40, 40), 'LOCALES': (210, 200, 180)}
def ink(l):
    for k, v in INK.items():
        if k in (l or '').upper(): return v
    return (70, 70, 70)
xs = [q[0] for e in P for q in (e.get('p') if e['t'] in 'lph' else [e['c']] if e['t'] in 'ac' else [e['p']])]
ys = [q[1] for e in P for q in (e.get('p') if e['t'] in 'lph' else [e['c']] if e['t'] in 'ac' else [e['p']])]
x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
W = 1200; K = 3; pad = 0.6
S = (W - 2 * 40) / (x1 - x0 + 2 * pad)
H = int((y1 - y0 + 2 * pad) * S + 80)
im = Image.new('RGB', (W * K, H * K), (250, 249, 246)); d = ImageDraw.Draw(im)
T = lambda q: ((40 + (q[0] - x0 + pad) * S) * K, (40 + (y1 + pad - q[1]) * S) * K)
lw = lambda mm: max(1, int(round(mm * K)))
font = lambda h: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', max(8, int(h * S * K)))
order = lambda e: (0 if e['l'].upper() == 'LOCALES' else 1 if e['t'] == 'h' else 2 if 'MURO' not in e['l'].upper() else 3)
for e in sorted(P, key=order):
    c = ink(e['l']); L = e['l'].upper()
    if e['t'] == 'p' and L == 'LOCALES' and e['c']:
        d.polygon([T(q) for q in e['p']], fill=(243, 238, 228)); continue
    if e['t'] == 'h':
        d.polygon([T(q) for q in e['p']], fill=(31, 31, 29) if 'MURO' in L else c); continue
    if e['t'] == 'l': d.line([T(q) for q in e['p']], fill=c, width=lw(1.4 if 'MURO' in L else 1.1))
    elif e['t'] == 'p':
        pts = [T(q) for q in e['p']] + ([T(e['p'][0])] if e['c'] else [])
        d.line(pts, fill=c, width=lw(1.6 if 'MURO' in L else 1.0), joint='curve')
    elif e['t'] == 'c':
        (cx, cy), r = T(e['c']), e['r'] * S * K; d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=c, width=lw(1.0))
    elif e['t'] == 'a':
        (cx, cy), r = T(e['c']), e['r'] * S * K
        A0, A1 = e['a0'], e['a1']
        while A1 <= A0: A1 += 2 * math.pi
        a0, a1 = -math.degrees(A1), -math.degrees(A0)
        dash = 'PUERTA' in L
        if dash:
            n = max(6, int(abs(a1 - a0) / 6))
            for i in range(0, n, 2):
                d.arc([cx - r, cy - r, cx + r, cy + r], a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n, fill=(120, 116, 108), width=lw(.9))
        else: d.arc([cx - r, cy - r, cx + r, cy + r], a0, a1, fill=c, width=lw(1.0))
    elif e['t'] == 't' and e['s'].strip():
        f = font(e['h'] * 1.0); x, y = T(e['p']); bw = d.textlength(e['s'], font=f)
        if abs(e.get('r') or 0) > .01 and abs(abs(e['r']) - 90) < 1:
            tw = Image.new('RGBA', (int(bw) + 4, int(e['h'] * S * K * 1.6) + 4), (0, 0, 0, 0)); ImageDraw.Draw(tw).text((2, 2), e['s'], font=f, fill=c)
            tw = tw.rotate(90, expand=True); im.paste(tw, (int(x - tw.width), int(y - tw.height)), tw)
        else: d.text((x - bw / 2 if L in ('TEXTOS', 'COTAS') else x, y - e['h'] * S * K * (.62 if L in ('TEXTOS', 'COTAS') else 1)), e['s'], font=f, fill=c)
im = im.resize((W, H), Image.LANCZOS)
im.save(sys.argv[2], 'JPEG', quality=80, optimize=True, progressive=True)
t = im.copy(); t.thumbnail((520, 520 * H // W + 1), Image.LANCZOS); t.save(sys.argv[3], 'WEBP', quality=72, method=4)
