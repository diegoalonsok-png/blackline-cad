"""Impresoras y escáneres por Wi-Fi, cable, USB y Bluetooth. Las actuales funcionan sin controlador; para las viejas se busca el suyo entre los que trae el sistema."""
import os, re, threading, time, urllib.parse
from base import *
TIPOS = ('_ipps._tcp', '_ipp._tcp', '_pdl-datastream._tcp', '_printer._tcp'); dibujo = threading.Lock(); vistas = {}; escaneo = None
def suelta(s): return re.sub(r'\\(\d{3})', lambda m: chr(int(m[1])), s).encode('latin-1', 'ignore').decode('utf-8', 'replace').replace('\\.', '.').replace('\\\\', '\\')
def avisos(tipo, t=6):
    """Lo que los equipos de la red dicen de sí mismos por mDNS."""
    v = []
    for l in corre('avahi-browse', '-rpt', tipo, t=t)[1].splitlines():
        p = l.split(';', 9)
        if len(p) < 10 or p[0] != '=': continue
        txt = dict(x.split('=', 1) for x in re.findall(r'"((?:[^"\\]|\\.)*)"', p[9]) if '=' in x); v.append({'placa': p[1], 'nombre': suelta(p[3]), 'equipo': p[6], 'ip': p[7], 'puerto': int(p[8] or 0), 'txt': {k.lower(): suelta(x) for k, x in txt.items()}})
    return v
def cola(n): return re.sub(r'_+', '_', re.sub(r'[^A-Za-z0-9_\-]', '_', n)).strip('_')[:60] or 'Impresora'
def colas():
    omision = (re.search(r'destination: (\S+)', corre('lpstat', '-d', t=6)[1]) or [0, ''])[1]; v = []; dev = dict(re.findall(r'^device for (\S+?): (.+)$', corre('lpstat', '-v', t=6)[1], re.M)); pend = {}
    for l in corre('lpstat', '-o', t=6)[1].splitlines():
        m = re.match(r'(\S+)-\d+\s', l)
        if m: pend[m[1]] = pend.get(m[1], 0) + 1
    for m in re.finditer(r'^printer (\S+) (.*?)$((?:\n\t.*)*)', corre('lpstat', '-l', '-p', t=6)[1], re.M):
        d = re.search(r'Description: (.*)', m[3]); v.append({'id': m[1], 'nombre': (d[1].strip() if d else '') or m[1], 'estado': 'pausada' if 'disabled' in m[2] else 'imprimiendo' if 'now printing' in m[2] else 'lista', 'motivo': limpio(m[3].strip().split('\n')[0]) if 'disabled' in m[2] else '', 'omision': m[1] == omision, 'pendientes': pend.get(m[1], 0), 'uri': dev.get(m[1], '')})
    return v
def buscar():
    """Cada impresora una sola vez, por el mejor camino que ofrezca: sin controlador si puede."""
    v, hilos, res = {}, [], {}
    for t in TIPOS: h = threading.Thread(target=lambda t=t: res.__setitem__(t, avisos(t))); h.start(); hilos.append(h)
    local = {}
    def cables():
        for l in re.split(r'\n(?=Device: )', corre('lpinfo', '--include-schemes', 'usb,hp,bluetooth', '-l', '-v', t=25)[1]):
            d = dict(re.findall(r'^\s*(?:Device: )?(uri|info|make-and-model|device-id) = (.*)$', l, re.M))
            if d.get('uri'): local[d['uri']] = d
    h = threading.Thread(target=cables); h.start(); hilos.append(h); [h.join() for h in hilos]
    for t in TIPOS:
        for a in res.get(t, []):
            x = a['txt']; modelo = x.get('ty') or x.get('product', '').strip('()') or a['nombre']; id_ = x.get('uuid') or f"{a['nombre']}@{a['equipo']}"
            if id_ in v or a['ip'].startswith('169.254'): continue
            pdl = x.get('pdl', ''); ipp = t in TIPOS[:2]; directa = ipp and any(k in pdl for k in ('urf', 'pwg-raster', 'application/pdf')); ruta = x.get('rp', 'ipp/print' if ipp else 'auto').lstrip('/')
            uri = f"{'ipps' if t == '_ipps._tcp' else 'ipp'}://{a['equipo']}:{a['puerto']}/{ruta}" if ipp else f"socket://{a['equipo']}:{a['puerto']}" if t == '_pdl-datastream._tcp' else f"lpd://{a['equipo']}/{ruta}"
            igual = not a['puerto'] or any(o['equipo'] == a['equipo'] and a['equipo'] and (o['modelo'] == modelo or o['nombre'] == limpio(a['nombre'])) for o in v.values())
            if igual: continue
            v[id_] = {'nombre': limpio(a['nombre']), 'modelo': limpio(modelo), 'lugar': limpio(x.get('note', '')), 'como': 'usb' if a['placa'] == 'lo' and a['ip'].startswith('127.') and a['puerto'] >= 60000 else 'red', 'directa': directa, 'uri': uri, 'equipo': a['equipo'], 'id': f"MFG:{x.get('usb_mfg', '')};MDL:{x.get('usb_mdl', '')};", 'pdl': pdl}
    for u, d in local.items():
        if any(d.get('info', '').lower() == o['modelo'].lower() for o in v.values()): continue # la misma impresora ya apareció sin controlador
        v[u] = {'nombre': limpio(d.get('info') or u), 'modelo': limpio(d.get('make-and-model') or d.get('info', '')), 'lugar': '', 'como': 'bluetooth' if u.startswith('bluetooth') else 'usb', 'directa': False, 'uri': u, 'equipo': '', 'id': d.get('device-id', ''), 'pdl': ''}
    vistas.clear(); vistas.update(v); ya = {c['uri'] for c in colas()}; return {'halladas': [{k: o[k] for k in ('nombre', 'modelo', 'lugar', 'como', 'directa')} | {'id': i, 'agregada': o['uri'] in ya} for i, o in v.items()]}
def controlador(o):
    """El controlador propio del modelo; si no hay, uno genérico según el lenguaje que la impresora dice entender."""
    if len(o['id']) > 14:
        r = corre('lpinfo', '--device-id', o['id'], '-m', t=40)[1].strip()
        if r: return r.split('\n')[0].split(' ')[0]
    quiere = set(re.findall(r'[a-z0-9]+', o['modelo'].lower())) - {'series', 'printer'}; num = {w for w in quiere if re.search(r'\d', w)}
    for l in corre('lpinfo', '--make-and-model', o['modelo'], '-m', t=40)[1].splitlines():
        m, _, n = l.partition(' ')
        if num and num <= set(re.findall(r'[a-z0-9]+', n.lower())): return m
    p = o['pdl'].lower(); return 'drv:///sample.drv/generic.ppd' if 'postscript' in p else 'drv:///sample.drv/generpcl.ppd' if 'pcl' in p else None
def agrega(o):
    n = cola(o['nombre']); hay = {c['id'] for c in colas()}; base = n; i = 2
    while n in hay: n = f'{base}_{i}'; i += 1
    modos = (['everywhere'] if o['directa'] or o['uri'].startswith('ipp') else []) + ['']
    for m in modos:
        m = m or controlador(o)
        if not m: return 1, '', 'controlador'
        r = corre('lpadmin', '-p', n, '-E', '-v', o['uri'], '-m', m, '-D', o['nombre'], '-L', o['lugar'], '-o', 'printer-error-policy=retry-job', t=60)
        if r[0] == 0:
            if not hay: corre('lpadmin', '-d', n)
            return r
        corre('lpadmin', '-x', n)
    return r
def por_direccion(ip):
    """Una impresora que no se anuncia: se prueba primero sin controlador y después se le pregunta el modelo por SNMP."""
    if not re.fullmatch(r'[A-Za-z0-9](?:[A-Za-z0-9.\-]{0,62})', ip): return MAL
    for ruta in ('ipp/print', 'ipp/printer', 'ipp'):
        if corre('ipptool', '-T', '5', '-q', f'ipp://{ip}/{ruta}', 'get-printer-attributes.test', t=9)[0] == 0: return agrega({'nombre': f'Impresora {ip}', 'modelo': '', 'lugar': '', 'directa': True, 'uri': f'ipp://{ip}/{ruta}', 'id': '', 'pdl': ''})
    m = re.search(r'network (\S+) "([^"]*)" "([^"]*)" "([^"]*)"', corre('/usr/lib/cups/backend/snmp', ip, t=15)[1])
    return agrega({'nombre': m[3] or ip, 'modelo': m[2], 'lugar': '', 'directa': False, 'uri': m[1], 'id': m[4], 'pdl': ''}) if m else (1, '', 'sin respuesta')
def hoja():
    """Hoja de prueba con una línea de 100 mm, para comprobar que la impresora respeta la escala."""
    mm = 72 / 25.4; x, y = 25 * mm, 200 * mm; c = [f'0.6 w {x:.2f} {y:.2f} m {x + 100 * mm:.2f} {y:.2f} l S'] + [f'{x + i * mm:.2f} {y:.2f} m {x + i * mm:.2f} {y + (6 if i % 10 == 0 else 3.5 if i % 5 == 0 else 2) * mm / 1.5:.2f} l S' for i in range(101)]
    t = lambda px, py, z, s: f'BT /F1 {z} Tf {px:.2f} {py:.2f} Td ({s}) Tj ET'; c += [t(x, 250 * mm, 26, 'Blackline OS'), t(x, 240 * mm, 12, 'Printer test / Prueba de impresora'), t(x, y - 6 * mm, 10, '100 mm')] + [f'{g / 10} g {x + g * 10 * mm:.2f} {165 * mm:.2f} {9 * mm:.2f} {18 * mm:.2f} re f 0 g' for g in range(10)]
    s = '\n'.join(c).encode(); obj = [b'<</Type/Catalog/Pages 2 0 R>>', b'<</Type/Pages/Kids[3 0 R]/Count 1>>', b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', b'<</Length %d>>stream\n' % len(s) + s + b'\nendstream', b'<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
    o = b'%PDF-1.4\n'; pos = []
    for i, b in enumerate(obj): pos.append(len(o)); o += b'%d 0 obj' % (i + 1) + b + b'endobj\n'
    n = len(o); return o + b'xref\n0 6\n0000000000 65535 f \n' + b''.join(b'%010d 00000 n \n' % p for p in pos) + b'trailer<</Size 6/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF' % n
def escaneres():
    v = []
    for l in corre('scanimage', '-f', '%d\t%v\t%m\t%t%n', t=45)[1].splitlines():
        p = l.split('\t')
        if len(p) == 4 and not p[0].startswith('v4l'): v.append({'id': p[0], 'nombre': limpio(f'{p[1]} {p[2]}' if p[1] not in ('Noname', '', 'eSCL', 'WSD') and not p[2].startswith(p[1]) else p[2]), 'como': 'red' if re.match(r'(airscan|escl)', p[0]) and '127.0.0.1' not in p[0] else 'usb'})
    global vistos; vistos = {x['id'] for x in v}; return {'escaneres': v}
vistos = set()
def escanear(q):
    d = str(q.get('escaner', '')); f = q.get('formato'); r = q.get('puntos'); gris = q.get('gris') is True
    if d not in vistos or f not in ('pdf', 'jpeg', 'png') or r not in (75, 150, 300, 600): return MAL
    if not dibujo.acquire(blocking=False): return 1, '', 'ocupado'
    try:
        os.makedirs(DESCARGAS, exist_ok=True); s = libre(f"{DESCARGAS}/{'Scan' if q.get('en') else 'Escaneo'} {time.strftime('%Y-%m-%d %H.%M')}.{'jpg' if f == 'jpeg' else f}"); ok = (1, '', '')
        for modo in (['--mode', 'Gray' if gris else 'Color'], []): # algunos escáneres nombran sus modos de otra manera
            ok = corre('scanimage', '-d', d, f'--format={f}', '--resolution', str(r), *modo, '-o', s, t=240)
            if ok[0] == 0 and os.path.getsize(s) > 0: os.chown(s, *persona()); return 0, s, ''
            if os.path.exists(s): os.remove(s)
        return ok
    finally: dibujo.release()
def orden(h, x, q):
    txt = x if isinstance(x, str) else ''; mia = lambda: txt in {c['id'] for c in colas()}
    if h == 'imp-agregar': return agrega(vistas[txt]) if txt in vistas else MAL
    if h == 'imp-direccion': return por_direccion(txt)
    if h == 'escanear': return escanear(q)
    if h.startswith('imp-') and not mia(): return MAL
    if h == 'imp-quitar': return corre('lpadmin', '-x', txt)
    if h == 'imp-omision': return corre('lpadmin', '-d', txt)
    if h == 'imp-seguir': corre('cupsaccept', txt); return corre('cupsenable', txt)
    if h == 'imp-cancelar': return corre('cancel', '-a', txt)
    if h == 'imp-prueba':
        p = '/run/blackline-prueba.pdf'; open(p, 'wb').write(hoja()); return corre('lp', '-d', txt, '-o', 'print-scaling=none', p)
VER = {'impresoras': lambda _: {'colas': colas()}, 'buscar-impresoras': lambda _: buscar(), 'escaneres': lambda _: escaneres()}
ORDENES = ('imp-agregar', 'imp-direccion', 'imp-quitar', 'imp-omision', 'imp-seguir', 'imp-cancelar', 'imp-prueba', 'escanear')
