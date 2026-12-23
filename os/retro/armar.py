#!/usr/bin/env python3
"""Arma Blackline 8. Uso: armar.py <unscii-8.hex>. Necesita cc65, sdcc y c1541 (vice). Deja los archivos en bin/."""
import os, re, subprocess, sys
from PIL import Image, ImageDraw
import datos
H = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(H, '..', 'out', 'retro'); T = os.path.join(O, 'tmp'); os.makedirs(T, exist_ok=True)
font = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else None
def run(*a): print('$', ' '.join(a)[:150]); subprocess.run(a, check=True, cwd=T)
if font: subprocess.run([sys.executable, 'datos.py', font], check=True, cwd=H)
for f in os.listdir(H):
    if f.endswith(('.c', '.h', '.s')) and f != 'prueba-num.c':
        s = open(os.path.join(H, f), encoding='utf-8').read()
        if f == 'b8.c':
            for i, c in enumerate(datos.EXTRA): s = s.replace(c, '\\%03o' % (128 + i))
            s = s.replace('CH_X', str(128 + datos.EXTRA.index('×'))).replace('CH_DIV', str(128 + datos.EXTRA.index('÷')))
        if f == 'hal.h': s += '#ifdef __CC65__\n' + ''.join(f'#pragma charmap({i},{i})\n' for i in range(1, 256)) + '#endif\n'
        if not f.endswith('.s'): assert re.sub(r'/\*.*?\*/', '', s, flags=re.S).isascii(), f
        open(os.path.join(T, f), 'w', encoding='utf-8').write(s)
# Commodore 64
run('cl65', '-t', 'c64', '-Oirs', '-Cl', '-Wl', '-D,__HIMEM__=$8C00', '-m', 'c64.map', '-o', 'blackline8.prg', 'b8.c', 'num.c', 'hal_c64.c', 'copia_c64.s')
if os.path.exists(f'{T}/b.d64'): os.remove(f'{T}/b.d64')
run('c1541', '-format', 'blackline 8,b8', 'd64', 'b.d64', '-write', 'blackline8.prg', 'blackline8')
def z80(m, code, data, top, ram):
    run('sdasz80', '-o', 'crt.rel', f'crt_{m}.s'); rel = []
    for c in ('b8', 'num', f'hal_{m}'): run('sdcc', '-mz80', '--opt-code-size', '--max-allocs-per-node', '4000', '-c', c + '.c', '-o', c + '.rel'); rel.append(c + '.rel')
    run('sdcc', '-mz80', '--no-std-crt0', '--code-loc', hex(code), '--data-loc', hex(data), 'crt.rel', *rel, '-o', m + '.ihx')
    b = bytearray(b'\xff' * 65536); hi = lo = None
    for l in open(f'{T}/{m}.ihx'):
        n, a, t = int(l[1:3], 16), int(l[3:7], 16), int(l[7:9], 16)
        if not t: b[a:a + n] = bytes.fromhex(l[9:9 + n * 2]); hi = max(hi or 0, a + n); lo = min(lo or 65535, a)
    print(m, hex(lo), hex(hi), hi - lo, 'bytes'); assert hi <= top
    sym = [int(l.split()[0], 16) for l in open(f'{T}/{m}.map') if len(l.split()) > 1 and l.split()[0].startswith('0000') and data <= int(l.split()[0], 16) < 0xffff]
    print(' datos hasta', hex(max(sym))); assert max(sym) < ram; return b, lo, hi
# ZX Spectrum
def screen():
    im = Image.new('1', (256, 192)); d = ImageDraw.Draw(im); F = datos.font(font) if font else FONT
    def t(x, y, s, z):
        for c in s:
            g = F[(ord(c) - 32) * 8:][:8]
            for r in range(8):
                for b in range(8):
                    if g[r] >> 7 - b & 1: d.rectangle((x + b * z, y + r * z, x + b * z + z - 1, y + r * z + z - 1), fill=1)
            x += 8 * z
    for x in range(0, 256, 8): d.line((x, 0, x, 191), fill=1)
    for y in range(0, 192, 8): d.line((0, y, 255, y), fill=1)
    d.rectangle((16, 56, 239, 135), fill=0); t(40, 72, 'Blackline', 2); t(192, 72, '8', 2); t(48, 108, 'blackline-cad.org/os', 1); p = im.load(); o = bytearray(6144)
    for y in range(192):
        for x in range(32): o[(y & 192) << 5 | (y & 7) << 8 | (y & 56) << 2 | x] = sum((1 << 7 - b) for b in range(8) if p[x * 8 + b, y])
    return bytes(o) + bytes((64 | 7 | 8) if 2 <= x < 30 and 7 <= y < 17 else 1 for y in range(24) for x in range(32))
def blk(f, d): b = bytes([f]) + d; x = 0; [x := x ^ c for c in b]; b += bytes([x]); return len(b).to_bytes(2, 'little') + b
def head(t, n, l, a, b): return blk(0, bytes([t]) + n.ljust(10).encode() + b''.join(v.to_bytes(2, 'little') for v in (l, a, b)))
b, lo, hi = z80('zx', 0x6080, 0xc800, 0xc800, 0xfc00); num = lambda n: str(n).encode() + b'\x0e\0\0' + n.to_bytes(2, 'little') + b'\0'
l = b'\xfd' + num(0x5fff) + b':\xe7' + num(0) + b':\xda' + num(0) + b':\xd9' + num(0) + b':\xfb:\xef""\xaa:\xef""\xaf:\xf9\xc0' + num(lo) + b'\r'; l = b'\0\x0a' + len(l).to_bytes(2, 'little') + l
code = bytes(b[lo:hi]); scr = screen()
open(f'{T}/zx.tap', 'wb').write(head(0, 'Blackline8', len(l), 10, len(l)) + blk(255, l) + head(3, 'portada', 6912, 16384, 32768) + blk(255, scr) + head(3, 'blackline8', len(code), lo, 32768) + blk(255, code))
# MSX
b, lo, hi = z80('msx', 0x4080, 0xc000, 0xc000, 0xef00); open(f'{T}/msx.rom', 'wb').write(b[0x4000:0xc000])
for a, z in (('blackline8.prg', 'blackline-8-c64.prg'), ('b.d64', 'blackline-8-c64.d64'), ('zx.tap', 'blackline-8-spectrum.tap'), ('msx.rom', 'blackline-8-msx.rom')):
    d = open(f'{T}/{a}', 'rb').read(); open(f'{H}/bin/{z}', 'wb').write(d); print(z, len(d))
