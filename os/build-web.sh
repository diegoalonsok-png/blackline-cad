#!/usr/bin/env bash
# Versión en línea (os/app/) y portátil (un solo archivo HTML). Necesita el destino wasm32-unknown-unknown de Rust.
set -euo pipefail
cd "$(dirname "$0")"
"${CARGO:-cargo}" build --release --locked -p blos-web --target wasm32-unknown-unknown --target-dir target/web
mkdir -p app out; cp web/index.html web/app.js web/manifest.webmanifest app/; rm -rf app/video; cp -r web/video app/video; cp target/web/wasm32-unknown-unknown/release/blos_web.wasm app/blos.wasm
python3 - <<'P'
import base64, hashlib, re
w = open('app/blos.wasm', 'rb').read(); j = open('web/app.js').read(); h = open('web/index.html').read()
# Cada archivo lleva su versión en la dirección: así nunca se mezclan una página nueva y un programa viejo guardado por el navegador.
v = hashlib.sha256(w + j.encode() + h.encode() + open('web/sw.js').read().encode()).hexdigest()[:12]
def swap(t, a, b): assert a in t, a; return t.replace(a, b)
open('app/app.js', 'w').write(swap(j, "fetch('blos.wasm')", f"fetch('blos.wasm?v={v}')"))
open('app/index.html', 'w').write(swap(h, 'src="app.js"', f'src="app.js?v={v}"'))
open('app/sw.js', 'w').write(open('web/sw.js').read().replace('__VERSION__', v))
# El editor de video: la versión va en la dirección de cada programa.
i = open('web/video/index.html').read(); u = hashlib.sha256(b''.join(open(f'web/video/{n}', 'rb').read() for n in ['index.html', 'video.js', 'video.css', 'convertir.js', 'ver.js', 'sincronizar.js', 'mediabunny.min.mjs', 'aac.min.mjs'])).hexdigest()[:12]
for n in ['video.css', 'video.js', 'mediabunny.min.mjs']: i = swap(i, n + '"', f'{n}?v={u}"')
open('app/video/index.html', 'w').write(i)
k = open('web/video/video.js').read()
for n in ['convertir.js', 'aac.min.mjs', 'ver.js']: k = swap(k, n + "'", f"{n}?v={u}'")
open('app/video/video.js', 'w').write(k)
open('app/video/ver.js', 'w').write(swap(open('web/video/ver.js').read(), "sincronizar.js'", f"sincronizar.js?v={u}'"))
h = re.sub(r'<link rel="(canonical|manifest|icon|apple-touch-icon)"[^>]*>', '', h)
h = h.replace('<script src="app.js"></script>', '<script type="application/octet-stream" id="wasm">' + base64.b64encode(w).decode() + '</script>\n<script>' + j + '</script>')
open('out/blackline-os-portatil.html', 'w').write(h)
P
ls -l app out/blackline-os-portatil.html
