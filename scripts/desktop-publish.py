#!/usr/bin/env python3
"""Pone en el sitio una versión de escritorio ya compilada y probada.
Uso: python3 scripts/desktop-publish.py 1.2.0 carpeta_con_los_paquetes
Escribe suite.json (lo que leen las copias de macOS y .deb), app-updates/ (lo que renueva Windows y AppImage)
y los enlaces, tamaños y versión de las páginas de descarga. Los paquetes tienen que estar en la versión de GitHub."""
import base64, hashlib, json, os, re, sys
V, D = sys.argv[1], sys.argv[2]; assert re.fullmatch(r'\d+\.\d+\.\d+', V)
R = f'https://github.com/diegoalonsok-png/blackline-cad/releases/download/desktop-v{V}/'
NEED = ['CAD2D3D-windows-x64.exe', 'CAD2D3D-windows-arm64.exe', 'CAD2D3D-mac-arm64.dmg', 'CAD2D3D-mac-intel.dmg', 'CAD2D3D-mac-legacy.dmg', 'CAD2D3D-linux-x64.AppImage', 'CAD2D3D-linux-x64.deb']
size = {f: os.path.getsize(os.path.join(D, f)) for f in NEED}
for l in open(os.path.join(D, 'SHA256SUMS.txt')):
    h, f = l.split(); f = f.lstrip('*'); assert hashlib.sha256(open(os.path.join(D, f), 'rb').read()).hexdigest() == h, f
j = json.load(open('suite.json', encoding='utf8'))
j['desktop'] = {'version': V, 'files': {'mac-arm64': R + 'CAD2D3D-mac-arm64.dmg', 'mac-intel': R + 'CAD2D3D-mac-intel.dmg', 'mac-legacy': R + 'CAD2D3D-mac-legacy.dmg', 'linux-deb': R + 'CAD2D3D-linux-x64.deb'}}
with open('suite.json', 'w', encoding='utf8') as o: json.dump(j, o, ensure_ascii=False, indent=1); o.write('\n')
for d, y, f in [('windows-x64', 'latest', 'CAD2D3D-windows-x64.exe'), ('windows-arm64', 'latest', 'CAD2D3D-windows-arm64.exe'), ('linux-x64', 'latest-linux', 'CAD2D3D-linux-x64.AppImage')]:
    s = base64.b64encode(hashlib.sha512(open(os.path.join(D, f), 'rb').read()).digest()).decode(); os.makedirs('app-updates/' + d, exist_ok=True)
    open(f'app-updates/{d}/{y}.yml', 'w').write(f'version: {V}\nfiles:\n  - url: {R}{f}\n    sha512: {s}\n    size: {size[f]}\npath: {R}{f}\nsha512: {s}\n')
MORE = {'windows': ('CAD2D3D-windows-arm64.exe', {'es': 'Windows en ARM', 'en': 'Windows on ARM', 'pt': 'Windows em ARM'}, 'EXE'), 'linux': ('CAD2D3D-linux-x64.deb', {'es': 'Ubuntu, Debian y Mint', 'en': 'Ubuntu, Debian and Mint', 'pt': 'Ubuntu, Debian e Mint'}, 'DEB')}
def mb(f): return size[f] / 1e6
def pages(s, portal):
    s = re.sub(r'releases/download/desktop-v\d+\.\d+\.\d+/', f'releases/download/desktop-v{V}/', s)
    s = re.sub(r'(Versión de escritorio|Desktop version|Versão desktop|Version|Versión) \d+\.\d+\.\d+(?= ·|</p>)', rf'\1 {V}', s)
    s = re.sub(r'(CAD2D3D-[\w-]+\.\w+) · [\d.]+ MB', lambda m: f'{m[1]} · {mb(m[1]):.1f} MB', s)
    s = re.sub(r'<p class="more"[^>]*>.*?</p>', '', s)
    out, lang = [], 'en'
    for part in re.split(r'(<article.*?</article>|<section[^>]*data-lang="\w+"[^>]*>|<html lang="\w+")', s, flags=re.S):
        m = re.search(r'(?:data-lang|<html lang)="(\w+)"', part); lang = m[1] if m and not part.startswith('<article') else lang
        if part.startswith('<article') and 'download/desktop-v' in part:
            f = re.search(r'download/desktop-v[\d.]+/([\w.-]+)', part)[1]; os_ = re.search(r'data-os="([\w-]+)"', part)[1]
            if portal: part = re.sub(r'<small>\d+ MB</small>', f'<small>{mb(f):.0f} MB</small>', part)
            if os_ in MORE:
                g, n, e = MORE[os_]; t = f'<span data-module-en="{n["en"]}" data-module-es="{n["es"]}">{n["en"]}</span>' if portal else n[lang]
                part = part[:-10] + f'<p class="more"><a href="{R}{g}" referrerpolicy="no-referrer">{t} · {e}</a> · {mb(g):.0f} MB</p></article>'
        out.append(part)
    return ''.join(out)
for p in ['portal/index.html', 'descargas.html', 'downloads.html', 'baixar-cad2d3d.html']:
    s = pages(open(p, encoding='utf8').read(), p.startswith('portal')); open(p, 'w', encoding='utf8').write(s)
print('listo', V, {k: round(v / 1e6, 1) for k, v in size.items()})
