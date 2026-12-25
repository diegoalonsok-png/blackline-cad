#!/usr/bin/env python3
"""Genera datos.h: letra de 8x8 (Unscii 8, dominio público, viznut.fi/unscii) y los dibujos propios de Blackline 8."""
import sys
from PIL import Image, ImageDraw
EXTRA = 'áéíóúñÑ¿¡²·×÷←→↑↓°Á'
def font(path):
    h = {int(a, 16): bytes.fromhex(b) for a, b in (l.strip().split(':') for l in open(path)) if len(b) == 16}
    return b''.join(h.get(c, bytes(8)) for c in [*range(32, 127), *map(ord, EXTRA)])
def icon(f):
    im = Image.new('1', (32, 24)); f(ImageDraw.Draw(im)); p = im.load()
    return b''.join(bytes(sum((1 << 7 - b) for b in range(8) if p[cx * 8 + b, cy * 8 + r]) for r in range(8)) for cy in range(3) for cx in range(4))
L = dict(fill=1, width=2)
def reloj(d): d.ellipse((6, 2, 25, 21), outline=1, width=2); d.line((16, 6, 16, 12), **L); d.line((16, 12, 20, 15), **L)
def cuentas(d):
    d.rectangle((8, 2, 23, 21), outline=1, width=2); d.rectangle((12, 5, 19, 8), fill=1)
    for y in (11, 15):
        for x in (12, 15, 18): d.rectangle((x, y, x + 1, y + 1), fill=1)
def notas(d):
    d.line([(7, 2), (19, 2), (24, 7), (24, 21), (7, 21), (7, 2)], **L); d.line([(18, 3), (18, 8), (23, 8)], fill=1)
    for y in (11, 14, 17): d.line((11, y, 20, y), fill=1)
def mes(d):
    d.rectangle((6, 4, 25, 21), outline=1, width=2); d.rectangle((6, 4, 25, 8), fill=1); d.line((11, 1, 11, 5), **L); d.line((21, 1, 21, 5), **L)
    for y in (11, 15):
        for x in (10, 15, 20): d.rectangle((x, y, x + 1, y + 1), fill=1)
def plano(d): d.line([(6, 21), (6, 3), (25, 3), (25, 21), (17, 21)], **L); d.line((6, 21, 11, 21), **L); d.line((15, 3, 15, 11), **L); d.arc((5, 15, 17, 27), 270, 360, fill=1); d.line((11, 15, 11, 21), fill=1)
def medidas(d):
    d.rectangle((3, 8, 28, 16), outline=1, width=2)
    for i, x in enumerate(range(7, 27, 3)): d.line((x, 9, x, 13 if i % 2 else 11), fill=1)
def estilo(d): d.ellipse((6, 2, 25, 21), outline=1, width=2); d.pieslice((6, 2, 25, 21), 270, 90, fill=1)
def acerca(d): d.rectangle((4, 3, 27, 16), outline=1, width=2); d.line((16, 16, 16, 20), **L); d.line((10, 21, 21, 21), **L); d.line((9, 7, 13, 7), fill=1); d.line((9, 10, 18, 10), fill=1)
WALLS = [[0xff, 0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x80], [0x80, 0, 0, 0, 0, 0, 0, 0], [0x11, 0x22, 0x44, 0x88, 0x11, 0x22, 0x44, 0x88], [0] * 8]
def arr(n, b): return f'const unsigned char {n}[{len(b)}] = {{\n' + '\n'.join(','.join(map(str, b[i:i + 32])) + ',' for i in range(0, len(b), 32)) + '\n};\n'
if __name__ == '__main__':
    with open('datos.h', 'w') as o:
        o.write('/* Generado por datos.py. Letra: Unscii 8 (dominio público). Dibujos: propios. */\n')
        o.write(arr('FONT', font(sys.argv[1]))); o.write(arr('ICONS', b''.join(map(icon, (reloj, cuentas, notas, mes, plano, medidas, estilo, acerca))))); o.write(arr('WALLS', bytes(sum(WALLS, []))))
