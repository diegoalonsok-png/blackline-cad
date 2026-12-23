#!/usr/bin/env bash
# Versión en línea (os/app/) y portátil (un solo archivo HTML). Necesita el destino wasm32-unknown-unknown de Rust.
set -euo pipefail
cd "$(dirname "$0")"
"${CARGO:-cargo}" build --release --locked -p blos-web --target wasm32-unknown-unknown --target-dir target/web
mkdir -p app out; cp web/index.html web/app.js web/manifest.webmanifest app/; cp target/web/wasm32-unknown-unknown/release/blos_web.wasm app/blos.wasm
python3 - <<'P'
import base64, hashlib, re
w = open('app/blos.wasm', 'rb').read(); j = open('web/app.js').read(); h = open('web/index.html').read()
open('app/sw.js', 'w').write(open('web/sw.js').read().replace('__VERSION__', hashlib.sha256(w + j.encode() + h.encode()).hexdigest()[:12]))
h = re.sub(r'<link rel="(canonical|manifest|icon|apple-touch-icon)"[^>]*>', '', h)
h = h.replace('<script src="app.js"></script>', '<script type="application/octet-stream" id="wasm">' + base64.b64encode(w).decode() + '</script>\n<script>' + j + '</script>')
open('out/blackline-os-portatil.html', 'w').write(h)
P
ls -l app out/blackline-os-portatil.html
