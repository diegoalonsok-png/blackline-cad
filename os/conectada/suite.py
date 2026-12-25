#!/usr/bin/env python3
"""Copia dentro del sistema los programas de la suite que andan sin conexión: Mind y los juegos, con todo lo que cargan.
Uso: suite.py DESTINO. Sigue los enlaces de cada archivo; si falta uno, no se arma la imagen."""
import os, re, shutil, sys
SITIO = os.path.realpath(os.path.join(os.path.dirname(os.path.realpath(__file__)), '..', '..')); ENTRADAS = ['mind/index.html', 'games/index.html', 'games/chess.html', 'games/solitaire.html', 'games/cube.html', 'games/towers.html', 'games/chess-worker.mjs', 'mind/local.mjs', 'mind/local-ui.mjs', 'mind/motor/LICENCIAS.txt', 'styles/symbols.json', 'mind/stock.json', 'mind/bonds.wasm', 'mind/form.wasm', 'mind/callosum.wasm', 'mind/callosum.bin']
VE = re.compile(r"""(?:from\s*|import\s*\(?\s*|src=|href=|script\(|new URL\(|fetch\(|url\()["'(]?((?:\.{0,2}/)[A-Za-z0-9_./\-]+\.(?:mjs|js|css|wasm|bin|json|svg|png|webp|woff2|webmanifest))\b""")
def lista():
    v, faltan = set(), set(); cola = list(ENTRADAS) + ['mind/covers/' + f for f in os.listdir(SITIO + '/mind/covers')]
    while cola:
        p = cola.pop()
        # El motor del navegador no hace falta: acá piensa el propio sistema.
        if p in v or p.startswith('mind/motor/') and not p.endswith('.txt'): continue
        if not os.path.isfile(f'{SITIO}/{p}'): faltan.add(p); continue
        v.add(p)
        if p.endswith(('.html', '.js', '.mjs', '.css', '.webmanifest')) and os.path.getsize(f'{SITIO}/{p}') < 3e6:
            for u in VE.findall(open(f'{SITIO}/{p}', encoding='utf8', errors='replace').read()): cola.append(os.path.normpath(u.lstrip('/') if u.startswith('/') else os.path.join(os.path.dirname(p), u)))
    return v, faltan
if __name__ == '__main__':
    v, faltan = lista(); print(len(v), 'archivos,', sum(os.path.getsize(f'{SITIO}/{p}') for p in v) // 1024, 'KB'); faltan and sys.exit('Faltan: ' + ', '.join(sorted(faltan)))
    for p in v: d = f'{sys.argv[1]}/{p}'; os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copyfile(f'{SITIO}/{p}', d)
