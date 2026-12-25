#!/usr/bin/env python3
"""Dibuja la palabra Mind de cada carátula y escribe mind/letters.mjs.

Los contornos salen de tipografías libres (OFL 1.1, y Permanent Marker Apache 2.0) bajadas de npm; la i, los puntos,
los rellenos y las letras de Bauhaus y Cápsulas son dibujo propio. Uso:
  mkdir f && cd f && npm i @fontsource/{space-grotesk,jost,unica-one,tilt-neon,playfair-display,saira-stencil-one,vt323,rubik,abril-fatface,comfortaa,monoton,righteous,permanent-marker,pacifico,lobster,big-shoulders-stencil-display}
  python3 scripts/mind-letters.py f/node_modules/@fontsource
"""
import json, re, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

SRC = Path(sys.argv[1]); OUT = Path(__file__).resolve().parent.parent / 'mind/letters.mjs'
FG, ON = 'currentColor', 'var(--on)'
n = lambda v: re.sub(r'\.?0+$', '', f'{v:.1f}') if '.' in f'{v:.1f}' else str(v)


class Face:
    """Una tipografía llevada a mayúsculas de 100 de alto, con la línea de base en y=0 y la y hacia abajo."""
    def __init__(s, name, w=400, style='normal'):
        s.t = TTFont(SRC / name / 'files' / f'{name}-latin-{w}-{style}.woff2'); s.g = s.t.getGlyphSet(); s.c = s.t.getBestCmap()
        b = BoundsPen(s.g); s.g[s.c[ord('M')]].draw(b); s.k = 100 / b.bounds[3]
        b = BoundsPen(s.g); s.g[s.c[ord('n')]].draw(b); s.x = b.bounds[3] * s.k; s.kx = 1
    def glyph(s, ch, x=0, skew=0):
        g = s.g[s.c[ord(ch)]]; p = SVGPathPen(s.g, ntos=n); g.draw(TransformPen(p, (s.k * s.kx, 0, 0, -s.k, x, 0)))
        b = BoundsPen(s.g); g.draw(b); return p.getCommands(), g.width * s.k * s.kx, [b.bounds[0] * s.k * s.kx, b.bounds[1] * s.k, b.bounds[2] * s.k * s.kx, b.bounds[3] * s.k]


WIDE = 298  # ancho de «Mind» respecto de su mayúscula en la portada central: ninguna carátula cambia esa relación
def word(face, track=0, i='i', custom=None, wide=WIDE):
    """Devuelve [(letra, trazo, x0, x1)] y el ancho. custom(x, face) dibuja la i a mano: (trazos, ancho).
    Ajusta primero el ancho de las letras (hasta un 16 %) y después el aire entre ellas para llegar a la relación pedida."""
    def lay(track):
        x, out = 0, []
        for ch in ('M', i, 'n', 'd'):
            if ch == i and custom: d, w = custom(x, face); out.append(('i', d, x, x + w))
            else: d, w, b = face.glyph(ch, x); out.append((ch if ch != i else 'i', d, x + b[0], x + b[2]))
            x += w + track
        return out, x - track
    face.kx = 1; w = lay(track)[1]; face.kx = max(.84, min(1.12, wide / w)); w = lay(track)[1]
    out, w = lay(track + max(-7, min(12, (wide - w) / 3)))
    if abs(w - wide) > 12: print('ancho', round(w), track, face.t['name'].getDebugName(1))
    return out, w


def P(d, fill=FG, **k):
    return f'<path d="{d}" fill="{fill}"' + ''.join(f' {a.replace("_", "-")}="{v}"' for a, v in k.items()) + '/>'
def rect(x, y, w, h, r=0, fill=FG, extra=''):
    return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}"' + (f' rx="{n(r)}"' if r else '') + f' fill="{fill}"{extra}/>'
def circ(x, y, r, fill=ON, extra=''):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{fill}"{extra}/>'
def rd(x, y, w, h): return f'M{n(x)} {n(y)}h{n(w)}v{n(h)}h{n(-w)}z'
def slab(w, side, top=None):
    """La i como una barra más gruesa que las demás letras."""
    return lambda x, f: (rd(x + side, -(top or f.x), w, top or f.x), w + 2 * side)
def body(L, fill=FG, only=None, **k): return ''.join(P(d, fill, **k) for c, d, *_ in L if only is None or c in only)
def mid(L): return next((a + b) / 2 for c, d, a, b in L if c == 'i')
def bands(id_, colours, top=-112, bottom=2):
    q = len(colours); return f'<linearGradient id="{id_}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="{top}" y2="{bottom}">' + ''.join(f'<stop offset="{n(100*i/q)}%" stop-color="{c}"/><stop offset="{n(100*(i+1)/q)}%" stop-color="{c}"/>' for i, c in enumerate(colours)) + '</linearGradient>'

W = {}
def put(key, svg, w, up=108, down=6, pad=4): W[key] = [round(-pad), round(-up), round(w + 2 * pad), round(up + down), svg]

f = Face('space-grotesk', 400); L, w = word(f, 1, 'i', slab(20, 8)); put('blackline', body(L) + rect(mid(L) - 10, -100, 20, 18, 0, ON), w)
f = Face('unica-one'); L, w = word(f, 6, '\u0131'); put('pro', body(L) + rect(mid(L) - 15, -100, 30, 9, 0, ON), w)
f = Face('jost', 300); L, w = word(f, 5, '\u0131'); put('minimal', body(L) + circ(mid(L), -92, 12), w)
f = Face('tilt-neon'); L, w = word(f, 3)
put('neon', body(L, ON, 'Mnd', stroke=ON, stroke_width=1) + body(L, FG, 'i', stroke=FG, stroke_width=1), w, 112, 8, 10)
f = Face('rubik', 700); L, w = word(f, 3, wide=290)
put('pop', f'<g transform="translate(6 6)">{body(L, ON, stroke=ON, stroke_width=5)}</g>' + body(L, 'var(--card)', stroke=FG, stroke_width=5, stroke_linejoin='round') + body(L, FG, 'i'), w, 118, 14, 8)
f = Face('space-grotesk', 700); L, w = word(f, 5, '\u0131'); m = mid(L); g = ''.join(f'<path d="M-14 {n(y)}H{n(w+14)}" stroke="{FG}" stroke-width=".8" stroke-dasharray="7 3 1.5 3" opacity=".6"/>' for y in (0, -f.x, -100))
xs = [0] + [(L[i][3] + L[i + 1][2]) / 2 for i in range(3)] + [w]; g += f'<path d="M0 17H{n(w)}' + ''.join(f'M{n(x)} 11v12M{n(x-4)} 21l8-8' for x in xs) + f'" fill="none" stroke="{FG}" stroke-width="1.1"/>'
put('blueprint', g + body(L, 'none', stroke=FG, stroke_width=3.4) + f'<circle cx="{n(m)}" cy="-96" r="9" fill="none" stroke="{ON}" stroke-width="2.4"/><path d="M{n(m-15)} -96h30M{n(m)} -111v30" stroke="{ON}" stroke-width="1.4"/>', w, 116, 25, 16)
f = Face('playfair-display', 500, 'italic'); L, w = word(f, 0, '\u0131'); put('board', body(L) + P(f'M{n(mid(L)+9)} -107l10 11-10 11-10-11z', ON), w, 112)
f = Face('saira-stencil-one'); L, w = word(f, 1, 'i', slab(34, 7, 100)); put('concrete', body(L, only='Mnd') + body(L, ON, 'i'), w)
# Bauhaus: triángulos, un rectángulo, un arco y un círculo.
put('bauhaus', P('M0 0V-100L50 -36 100 -100V0H74V-46L50 -14 26 -46V0z') + rect(112, -66, 30, 66, 0, '#1f4e9c') + circ(127, -89, 16) + P('M154 0v-33a33 33 0 0 1 66 0V0h-24v-31a9 9 0 0 0-18 0V0z') + f'<circle cx="263" cy="-33" r="33" fill="{FG}"/><circle cx="263" cy="-33" r="11" fill="var(--bg)"/>' + P('M300 -108V0h-22V-108z', '#e6a817'), 300, 110)
f = Face('vt323'); L, w = word(f, 2, wide=250); put('terminal', body(L) + rect(w + 5, -100, 44, 104, 0, ON), w + 49, 112, 8)
f = Face('rubik', 500); L, w = word(f, 3, wide=284); d = ''.join(x[1] for x in L)
put('axonometric', f'<defs><path id="mxo" d="{d}"/></defs>' + ''.join(f'<use href="#mxo" x="{n(k)}" y="{n(k*.62)}" fill="{ON}"/>' for k in range(18, 0, -1)) + '<use href="#mxo" fill="var(--card)"/>' + P(d, 'none', stroke=FG, stroke_width=2, stroke_linejoin='round'), w + 18, 112, 16)
# Cápsulas: todo con el mismo caño de puntas redondas.
q = f'fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="25"'
put('capsules', f'<g transform="scale(.955 1)"><path d="M13 -13V-87L55 -44 97 -87V-13" {q} stroke="{FG}"/><path d="M136 -13V-54" {q} stroke="{ON}"/>' + circ(136, -92, 14, FG) + f'<path d="M175 -13V-37a22 22 0 0 1 44 0V-13M302 -95V-13M302 -36a23 23 0 1 0-46 0 23 23 0 0 0 46 0" {q} stroke="{FG}"/></g>', 301, 110)
f = Face('big-shoulders-stencil-display', 700); L, w = word(f, 5, '\u0131'); m = mid(L)
put('section', f'<defs><pattern id="msc" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="{ON}" stroke-width="3.4"/></pattern></defs>' + body(L, 'url(#msc)', stroke=FG, stroke_width=3) + rect(m - 9, -104, 18, 16) + f'<path d="M-14 2H{n(w+14)}" stroke="{FG}" stroke-width="4"/>', w, 110, 6, 14)
f = Face('abril-fatface'); L, w = word(f, 0, '\u0131'); m = mid(L); put('city', body(L) + ''.join(rect(m - 14 + 15 * a, -108 + 15 * b, 13, 13, 0, ON if a == b else FG) for a in (0, 1) for b in (0, 1)), w, 112)
f = Face('comfortaa', 600); L, w = word(f, 2, '\u0131'); put('aurora', f'<linearGradient id="mau" gradientUnits="userSpaceOnUse" x1="0" x2="{n(w)}" y1="0" y2="-60"><stop stop-color="{ON}"/><stop offset=".55" stop-color="{FG}"/><stop offset="1" stop-color="#b79bff"/></linearGradient>' + body(L, 'url(#mau)') + P(f'M{n(mid(L))} -112q2.5 13.500 15 16-12.500 2.500-15 16-2.500-13.500-15-16 12.500-2.500 15-16z', ON), w, 114)
f = Face('jost', 500); L, w = word(f, 4, '\u0131'); m = mid(L); put('planes', body(L) + P(f'M{n(m-16)} -80L{n(m)} -104L{n(m+16)} -80z', ON), w)
f = Face('monoton'); L, w = word(f, 0); put('arches', body(L, only='Mnd') + body(L, ON, 'i'), w, 114, 8)
RB = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004cff', '#750787']
def flag(key, face, colours, i='i', track=1, up=112, down=8, lw=3, **k):
    L, w = word(face, track, i); put(key, bands('m' + key.replace('pride', 'p').replace('-', ''), colours, -104, 2) + body(L, f'url(#m{key.replace("pride", "p").replace("-", "")})', stroke=FG, stroke_width=lw, stroke_linejoin='round', paint_order='stroke'), w, up, down, 6)
flag('pride', Face('righteous'), RB)
f = Face('rubik', 600); L, w = word(f, 1, '\u0131'); put('pride-city', ''.join(body([x], c, stroke=FG, stroke_width=3, paint_order='stroke') for x, c in zip(L, ('#e40303', '#ff8c00', '#008026', '#004cff'))) + circ(mid(L), -92, 13, '#ffed00', f' stroke="{FG}" stroke-width="1.5"'), w, 120, 8, 6)
f = Face('permanent-marker'); L, w = word(f, 2); put('pride-brush', ''.join(body([x], c) for x, c in zip(L, ('#d1006b', '#e05a00', '#00753a', '#3b3fd1'))) + P(f'M4 20C{n(w*.3)} 10 {n(w*.6)} 26 {n(w-4)} 14C{n(w*.6)} 34 {n(w*.3)} 20 4 28z', '#ffc400'), w, 118, 34, 6)
flag('pride-trans', Face('pacifico'), ['#5bcefa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcefa'], up=128, down=10)
flag('pride-bi', Face('lobster'), ['#e0218a', '#e0218a', '#a86ad0', '#3d6bff', '#3d6bff'], up=114)
flag('pride-lesbian', Face('playfair-display', 700, 'italic'), ['#d62900', '#ff9b55', '#ffffff', '#d461a6', '#a50062'], up=118)
flag('pride-nonbinary', Face('jost', 700), ['#fcf434', '#ffffff', '#9c59d1', '#2c2c2c'], up=116)
flag('pride-pan', Face('comfortaa', 700), ['#ff218c', '#ffd800', '#21b1ff'], up=118)
f = Face('rubik', 500); L, w = word(f, 3, 'i', slab(24, 8)); put('contrast', body(L) + circ(mid(L), -90, 13), w, 112)

OUT.write_text('/* La palabra Mind de cada carátula. Generado por scripts/mind-letters.py: no editar a mano. */\n/** clave: [x, y, ancho, alto, dibujo]; la línea de base es y=0 y la mayúscula mide 100. */\nexport const LETTERS={\n' + ',\n'.join(f"{json.dumps(k)}:{json.dumps(v[:4])[:-1].replace(' ', '')},{json.dumps(v[4])}]" for k, v in W.items()) + '};\n/** Dibujo de la palabra, a la altura de la letra que la rodea. */\nlet n=0;export const draw=(k,em=.72)=>{const l=LETTERS[k];if(!l)return\'\';n++;/* Un nombre propio por copia: un degradado dentro de un panel cerrado no pinta. */const [x,y,w,h]=l,u=em/100,d=l[4].replace(/( id="|url\\(#|href="#)(\\w+)/g,(m,a,b)=>a+b+n);return `<svg viewBox="${x} ${y} ${w} ${h}" style="height:${+(h*u).toFixed(3)}em;width:${+(w*u).toFixed(3)}em;vertical-align:${+(-(h+y)*u).toFixed(3)}em" aria-hidden="true">${d}</svg>`};\n', encoding='utf8')
print(len(W), OUT.stat().st_size)
