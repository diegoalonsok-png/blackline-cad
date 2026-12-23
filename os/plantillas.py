#!/usr/bin/env python3
"""Arma os/plantillas/blackline-modulo-{cpp,rust}.zip a partir de sus carpetas. Siempre da los mismos bytes."""
import os, zipfile
here = os.path.dirname(os.path.abspath(__file__)); P = f'{here}/plantillas'
for k in ('cpp', 'rust'):
    files = {'LEEME.txt': f'{P}/LEEME.txt', **{os.path.relpath(os.path.join(d, f), f'{P}/{k}'): os.path.join(d, f) for d, ds, fs in os.walk(f'{P}/{k}') if not {'target', 'mi-modulo'} & set(d.split(os.sep)) for f in fs if f != 'Cargo.lock'}}
    if k == 'cpp': files['blackline.hpp'] = f'{here}/sdk/blackline.hpp'
    with zipfile.ZipFile(f'{P}/blackline-modulo-{k}.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for n in sorted(files):
            i = zipfile.ZipInfo(f'blackline-modulo-{k}/{n}', (2026, 12, 23, 0, 0, 0)); i.external_attr = (0o755 if n.endswith('.sh') else 0o644) << 16; i.compress_type = zipfile.ZIP_DEFLATED; z.writestr(i, open(files[n], 'rb').read())
