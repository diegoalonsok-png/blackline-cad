"""El equipo se mira a sí mismo: qué tiene, cómo está, qué falla, cómo arreglarlo y qué se puede limpiar.
No es un antivirus. Comprueba que el sistema sea el original, que nada escuche hacia la red y que los discos, la memoria y los servicios estén sanos."""
import glob, hashlib, json, os, re, shutil, time
from base import *
import discos
ESTADO = '/datos/auditorias'; ANTES = {}; SISTEMA = '/run/live/medium/live/filesystem.squashfs'; VERSION = lee('/usr/share/blackline/VERSION')
def num(p):
    try: return int(lee(p))
    except ValueError: return None
def temperatura():
    v = [n for z in glob.glob('/sys/class/thermal/thermal_zone*') if re.search(r'x86_pkg|cpu|acpitz|soc|k10', lee(z + '/type'), re.I) for n in [num(z + '/temp')] if n] + [n for h in glob.glob('/sys/class/hwmon/hwmon*') if lee(h + '/name') in ('coretemp', 'k10temp', 'zenpower') for n in [num(h + '/temp1_input')] if n]
    v = [n / 1000 for n in v if 5000 < n < 125000]; return round(max(v)) if v else None
def memoria():
    m = dict(re.findall(r'^(\w+):\s+(\d+)', lee('/proc/meminfo'), re.M)); return {'total': int(m.get('MemTotal', 0)) * 1024, 'libre': int(m.get('MemAvailable', 0)) * 1024}
def procesador():
    a = [int(x) for x in lee('/proc/stat').split('\n')[0].split()[1:9]]; b = ANTES.get('cpu'); ANTES['cpu'] = a
    if not b or sum(a) == sum(b): time.sleep(.25); b = a; a = [int(x) for x in lee('/proc/stat').split('\n')[0].split()[1:9]]; ANTES['cpu'] = a
    t = sum(a) - sum(b); return round(100 * (1 - (a[3] + a[4] - b[3] - b[4]) / t)) if t > 0 else 0
def bateria():
    for b in glob.glob('/sys/class/power_supply/*'):
        if lee(b + '/type') == 'Battery' and lee(b + '/scope') != 'Device':
            lleno, nueva = num(b + '/energy_full') or num(b + '/charge_full'), num(b + '/energy_full_design') or num(b + '/charge_full_design')
            return {'carga': num(b + '/capacity'), 'cargando': lee(b + '/status') in ('Charging', 'Full'), 'salud': min(100, round(100 * lleno / nueva)) if lleno and nueva else None, 'ciclos': num(b + '/cycle_count') or None}
def trafico():
    r = t = 0
    for l in lee('/proc/net/dev').split('\n')[2:]:
        n, _, x = l.partition(':'); x = x.split()
        if n.strip() != 'lo' and len(x) > 8 and os.path.exists(f'/sys/class/net/{n.strip()}/device'): r += int(x[0]); t += int(x[8])
    a, b = (time.monotonic(), r, t), ANTES.get('red'); ANTES['red'] = a
    return {'baja': round((r - b[1]) / (a[0] - b[0])), 'sube': round((t - b[2]) / (a[0] - b[0]))} if b and a[0] - b[0] > .2 and r >= b[1] else {'baja': 0, 'sube': 0}
def conectados():
    v = []
    for d in glob.glob('/sys/bus/usb/devices/*'):
        if re.fullmatch(r'[\d\-.]+', os.path.basename(d)) and lee(d + '/bDeviceClass') != '09' and lee(d + '/removable') != 'fixed':
            n = limpio(lee(d + '/product') or lee(d + '/manufacturer'))
            if n: v.append({'nombre': n, 'como': 'USB'})
    for l in corre('bluetoothctl', 'devices', 'Connected', t=4)[1].splitlines():
        p = l.split(' ', 2)
        if len(p) == 3 and p[0] == 'Device': v.append({'nombre': limpio(p[2]), 'como': 'Bluetooth'})
    return v[:20]
def pesados():
    """Los programas que más memoria usan, sumando sus procesos."""
    v = {}
    for l in corre('ps', '-eo', 'rss=,comm=', t=5)[1].splitlines():
        p = l.split(None, 1)
        if len(p) == 2: v[p[1]] = v.get(p[1], 0) + int(p[0]) * 1024
    return [{'nombre': k, 'peso': x} for k, x in sorted(v.items(), key=lambda x: -x[1])[:5]]
SISTEMA_PROC = {'systemd', 'systemd-journald', 'systemd-udevd', 'systemd-logind', 'systemd-timesyncd', 'dbus-daemon', 'NetworkManager', 'wpa_supplicant', 'polkitd', 'labwc', 'pipewire', 'pipewire-pulse', 'wireplumber', 'bluetoothd', 'ModemManager', 'cupsd', 'avahi-daemon', 'upowerd', 'thermald', 'Xwayland'}
def procesos():
    v = {}; hz = os.sysconf('SC_CLK_TCK'); pag = os.sysconf('SC_PAGE_SIZE')
    for d in glob.glob('/proc/[0-9]*'):
        s = lee(d + '/stat'); c = lee(d + '/cmdline').replace('\0', ' ').strip()
        if not s or not c: continue
        n, r_ = s[s.index('(') + 1:s.rindex(')')], s[s.rindex(')') + 2:].split(); v[int(d[6:])] = {'nombre': n, 'cpu': (int(r_[11]) + int(r_[12])) / hz, 'mem': int(r_[21]) * pag, 'quieto': r_[0] == 'T', 'propio': 'blackline/equipo' in c or '8181' in c and '--type' not in c, 'ini': r_[19]}
    return v
def programas(_=None):
    """Lo que está en marcha, agrupado por programa, con lo que usa de procesador en este momento."""
    a = procesos(); time.sleep(.6); b = procesos(); g = {}
    for p, x in b.items():
        o = g.setdefault(x['nombre'], {'nombre': x['nombre'], 'cpu': 0, 'mem': 0, 'n': 0, 'quieto': True, 'sistema': x['nombre'] in SISTEMA_PROC}); o['mem'] += x['mem']; o['n'] += 1; o['quieto'] &= x['quieto']; o['sistema'] |= x['propio']
        if p in a: o['cpu'] += max(0, x['cpu'] - a[p]['cpu']) / .6 * 100
    sw = dict(re.findall(r'^(Swap\w+):\s+(\d+)', lee('/proc/meminfo'), re.M)); return {'programas': sorted(({**o, 'cpu': round(o['cpu'], 1)} for o in g.values()), key=lambda o: (-o['cpu'], -o['mem']))[:60], 'virtual': {'total': int(sw.get('SwapTotal', 0)) * 1024, 'usada': (int(sw.get('SwapTotal', 0)) - int(sw.get('SwapFree', 0))) * 1024}, 'memoria': memoria()}
def proceso(que, nombre):
    """Pausa, sigue o cierra un programa. Las partes del sistema no se tocan. Al cerrar se le da tiempo para guardar."""
    import signal
    v = [p for p, x in procesos().items() if x['nombre'] == nombre]; todos = procesos()
    if not v or nombre in SISTEMA_PROC or any(todos.get(p, {}).get('propio') for p in v): return MAL
    def manda(s):
        for p in v:
            try: os.kill(p, s)
            except OSError: pass
    if que == 'pausar': manda(signal.SIGSTOP)
    elif que == 'seguir': manda(signal.SIGCONT)
    else:
        manda(signal.SIGCONT); manda(signal.SIGTERM); fin = time.time() + 5
        while time.time() < fin and any(os.path.exists(f'/proc/{p}') and lee(f'/proc/{p}/stat').split(') ')[-1][:1] != 'Z' for p in v): time.sleep(.2)
        manda(signal.SIGKILL)
    return 0, '', ''
def vistazo(_=None):
    d = discos.lista(); return {'cpu': procesador(), 'temperatura': temperatura(), 'memoria': memoria(), 'bateria': bateria(), 'red': trafico(), 'conectados': conectados(), 'discos': [{'id': x['id'], 'nombre': p['nombre'] or x['nombre'], 'clase': x['clase'], 'sistema': x['sistema'], 'total': p.get('total') or p['gb'], 'libre': p.get('libre'), 'ruta': p['ruta']} for x in d['discos'] for p in x['partes']], 'encendido': int(float((lee('/proc/uptime') or '0').split()[0])), 'pesados': pesados(), 'ultima': ultima()}
def equipo(_=None):
    """Ficha del equipo. Sin número de serie, sin nombres de redes y sin direcciones."""
    D = '/sys/class/dmi/id/'; vacio = re.compile(r'^(to be filled|default string|system (product|manufacturer)|none|unknown|o\.e\.m\.|not applicable)', re.I); dmi = lambda f: '' if vacio.match(lee(D + f)) else limpio(lee(D + f))
    cpu = lee('/proc/cpuinfo', 1 << 20); nom = re.search(r'model name\s*:\s*(.*)', cpu) or re.search(r'Model\s*:\s*(.*)', cpu)
    pci = [(l.split('"')[1], limpio(re.sub(r'\s*\[[0-9a-f]{4}\]', '', l.split('"')[3] + ' ' + l.split('"')[5]))) for l in corre('lspci', '-mmnn', t=8)[1].splitlines() if l.count('"') > 5]
    pant = []
    for c in glob.glob('/sys/class/drm/card*-*'):
        if lee(c + '/status') == 'connected': m = lee(c + '/modes').split('\n')[0]; pant.append({'nombre': re.sub(r'^card\d+-', '', os.path.basename(c)), 'modo': m.replace('x', ' × ')})
    return {'version': VERSION, 'marca': dmi('sys_vendor'), 'modelo': dmi('product_version') if 'lenovo' in dmi('sys_vendor').lower() and dmi('product_version') else dmi('product_name'), 'firmware': limpio(f"{dmi('bios_vendor')} {dmi('bios_version')} {dmi('bios_date')}"), 'procesador': limpio(nom[1]) if nom else os.uname().machine, 'nucleos': os.cpu_count(), 'memoria': memoria()['total'],
            'graficos': [n for c, n in pci if re.match(r'(VGA|3D|Display)', c)], 'red': [n for c, n in pci if re.match(r'(Network|Ethernet)', c)], 'sonido': [n for c, n in pci if 'Audio' in c or 'Multimedia' in c], 'pantallas': pant, 'arranque': 'UEFI' if os.path.isdir('/sys/firmware/efi') else 'BIOS', 'nucleo': os.uname().release, 'discos': [{k: d[k] for k in ('nombre', 'clase', 'gb', 'sistema')} for d in discos.lista()['discos']]}
# --- auditoría ---------------------------------------------------------------
paso = {}
def r(id, estado, es, en, des='', den='', arreglo=None): return {'id': id, 'estado': estado, 'es': es, 'en': en, 'des': des, 'den': den, 'arreglo': arreglo}
def a_original():
    s = lee('/run/live/medium/live/SUMA').split(); p = SISTEMA
    if not s or not os.path.exists(p): return r('original', 'nada', 'Sistema original', 'Original system', 'Esta copia no trae su suma de control.', 'This copy does not include its checksum.')
    h = hashlib.sha256(); t = os.path.getsize(p); n = 0
    with open(p, 'rb', buffering=0) as f:
        while b := f.read(4 << 20): h.update(b); n += len(b); paso['parte'] = n / t
    return r('original', 'bien', 'El sistema es el original', 'The system is the original', 'Cada parte coincide con la que se publicó.', 'Every part matches the published one.') if h.hexdigest() == s[0] else r('original', 'falla', 'El sistema no coincide con el original', 'The system does not match the original', 'El medio está dañado o fue cambiado. Volvé a grabarlo con la descarga oficial.', 'The medium is damaged or was changed. Write it again from the official download.')
def a_cambios():
    c = sorted(os.path.relpath(p, '/datos/codigo') for p in glob.glob('/datos/codigo/escritorio/**', recursive=True) if os.path.isfile(p)) if os.path.isdir('/datos/codigo/escritorio') else []
    return r('codigo', 'aviso', 'El escritorio usa tu código', 'The desktop runs your code', 'Desde Volver atrás podés recuperar el original.', 'You can get the original back from Go back in time.', 'codigo-original') if c else None
def a_servicios():
    c = corre('systemctl', 'list-units', '--failed', '--plain', '--no-legend'); v = [l.split()[0].removesuffix('.service') for l in c[1].splitlines() if l.split()]
    if c[0]: raise OSError('systemctl')
    return r('servicios', 'falla', 'Hay partes del sistema detenidas', 'Parts of the system are stopped', ', '.join(v), ', '.join(v), 'servicios') if v else r('servicios', 'bien', 'Todas las partes del sistema funcionan', 'Every part of the system is running')
def a_placas():
    try: v = [d.get('nombre') or d['id'] for d in json.load(open('/run/blackline-cuidado')).get('sin', [])]
    except (OSError, ValueError, KeyError): return r('placas', 'nada', 'Las placas todavía se están revisando', 'The cards are still being checked', 'Volvé a auditar en un minuto, con internet.', 'Audit again in a minute, while online.')
    return r('placas', 'falla', 'Hay placas sin controlador', 'Some cards have no driver', ' · '.join(v), ' · '.join(v), 'controladores') if v else r('placas', 'bien', 'Todas las placas tienen controlador', 'Every card has a driver')
def a_discos():
    v = []
    for d in discos.bloques():
        if d['type'] != 'disk' or re.match(r'(loop|zram|ram|fd|nbd)', d['name']): continue
        n = limpio(d.get('model') or d['name'])
        try: j = json.loads(corre('smartctl', '-jHA', d['path'], t=25)[1])
        except ValueError: j = {}
        ok = (j.get('smart_status') or {}).get('passed'); gasto = (j.get('nvme_smart_health_information_log') or {}).get('percentage_used'); mal = {a['id']: a['raw']['value'] for a in (j.get('ata_smart_attributes') or {}).get('table', []) if a['id'] in (5, 197, 198)}; malos = sum(mal.values())
        if ok is False: v.append(r('disco:' + d['name'], 'falla', f'{n}: el disco avisa que va a fallar', f'{n}: the disk reports it is failing', 'Copiá tus archivos a otro disco hoy.', 'Copy your files to another disk today.', 'discos'))
        elif malos or (gasto or 0) >= 90: v.append(r('disco:' + d['name'], 'aviso', f'{n}: disco gastado', f'{n}: worn disk', f'{malos} sectores dañados.' if malos else f'{gasto} % de su vida usada.', f'{malos} bad sectors.' if malos else f'{gasto}% of its life used.', 'discos'))
        elif ok: v.append(r('disco:' + d['name'], 'bien', f'{n}: en buen estado', f'{n}: in good health'))
    e = corre('dumpe2fs', '-h', corre('findmnt', '-no', 'SOURCE', '/datos', t=5)[1].strip() or '-', t=15)[1]
    if 'with errors' in e or re.search(r'FS Error count:\s+[1-9]', e): v.append(r('datos', 'falla', 'La partición de tus archivos tiene errores', 'The partition with your files has errors', 'Hacé una copia y reiniciá: se repara al encender.', 'Back up and restart: it is repaired at start-up.', 'reiniciar'))
    return v or [r('discos', 'nada', 'Los discos no informan su estado', 'The disks do not report their health')]
def a_lugar():
    s = discos.espacio('/datos') or discos.espacio('/')
    if not s: return None
    p = s['libre'] / max(1, s['total']); g = s['libre'] / 1e9; return r('lugar', 'falla' if p < .03 else 'aviso' if p < .1 else 'bien', f'Quedan {g:.1f} GB libres', f'{g:.1f} GB free', '' if p >= .1 else 'Limpiá o pasá archivos a otro disco.', '' if p >= .1 else 'Clean up or move files to another disk.', None if p >= .1 else 'limpiar')
def a_guarda():
    return r('guarda', 'aviso', 'Los archivos se pierden al apagar', 'Files are lost at shutdown', 'Arrancaste desde un medio sin lugar para guardar. Usá un pendrive más grande o instalá el sistema.', 'You started from a medium with no room to save. Use a larger USB stick or install the system.') if lee('/run/blackline-datos') == 'memoria' else r('guarda', 'bien', 'Tus archivos quedan guardados', 'Your files are kept')
def a_memoria():
    m = memoria(); k = corre('journalctl', '-k', '-b', '-o', 'cat', '--no-pager', t=20)[1]; n = len(re.findall(r'Out of memory: Killed process', k)); e = len(re.findall(r'(Hardware Error|EDAC .* CE )', k))
    if e: return r('memoria', 'falla', 'La memoria tuvo errores físicos', 'The memory had hardware errors', 'Conviene revisar o cambiar los módulos.', 'The modules should be checked or replaced.')
    if n or m['libre'] < m['total'] * .08: return r('memoria', 'aviso', 'Falta memoria', 'Memory is short', f"El sistema cerró {n} programas por falta de memoria." if n else 'Cerrá pestañas o programas.', f'The system closed {n} programs for lack of memory.' if n else 'Close tabs or programs.', 'pesados')
    return r('memoria', 'bien', f"Memoria disponible: {m['libre'] / 1e9:.1f} GB", f"Memory available: {m['libre'] / 1e9:.1f} GB")
def a_lectura():
    n = len(re.findall(r'I/O error|critical medium error|EXT4-fs error', corre('journalctl', '-k', '-b', '-o', 'cat', '--no-pager', t=20)[1])); return r('lectura', 'falla', 'Hubo errores al leer un disco', 'There were errors reading a disk', f'{n} desde que encendiste. Copiá tus archivos y revisá el cable o el pendrive.', f'{n} since you started. Copy your files and check the cable or the stick.', 'discos') if n else None
def a_calor():
    t = temperatura(); return None if t is None else r('calor', 'falla' if t >= 95 else 'aviso' if t >= 85 else 'bien', f'Temperatura: {t} °C', f'Temperature: {t} °C', '' if t < 85 else 'Limpiá la ventilación y dejá aire alrededor.', '' if t < 85 else 'Clean the vents and leave air around it.')
def a_bateria():
    b = bateria()
    if not b or b['salud'] is None: return None
    s = b['salud']; return r('bateria', 'aviso' if s < 60 else 'bien', f'La batería conserva {s} % de su capacidad', f'The battery keeps {s}% of its capacity', 'Dura menos que cuando era nueva. Conviene cambiarla.' if s < 60 else '', 'It lasts less than when new. Replacing it is advisable.' if s < 60 else '')
def a_red():
    c = corre('nmcli', '-t', 'networking', 'connectivity', 'check', t=15)[1].strip(); return r('red', 'bien', 'Hay internet', 'Internet works') if c == 'full' else r('red', 'aviso', 'No hay internet', 'No internet', 'La red pide iniciar sesión.' if c == 'portal' else 'Revisá el Wi-Fi o el cable.', 'The network asks you to sign in.' if c == 'portal' else 'Check the Wi-Fi or the cable.', 'red')
def a_hora():
    ok = 'yes' in corre('timedatectl', 'show', '-p', 'NTPSynchronized', t=6)[1]; return r('hora', 'bien', 'La hora es correcta', 'The time is right') if ok else r('hora', 'aviso', 'La hora no está confirmada', 'The time is not confirmed', 'Se ajusta sola al conectarse a internet.', 'It sets itself once online.')
def a_puertas():
    """Programas que aceptan conexiones desde otros equipos."""
    v = set(); c = corre('ss', '-H', '-lntp', t=8)
    if c[0]: raise OSError('ss')
    for l in c[1].splitlines():
        p = l.split(); a = p[3].rsplit(':', 1)[0].strip('[]').split('%')[0] if len(p) > 3 else '127.0.0.1'; q = re.search(r'\(\("([^"]+)"', l)
        if not a.startswith('127.') and a != '::1': v.add(f"{q[1] if q else '?'} ({p[3].rsplit(':', 1)[1]})")
    v = sorted(v); return r('puertas', 'aviso', 'Hay programas que aceptan conexiones de la red', 'Some programs accept connections from the network', ', '.join(v), ', '.join(v)) if v else r('puertas', 'bien', 'Nada acepta conexiones desde la red', 'Nothing accepts connections from the network')
def a_agregados():
    v = []
    for m in glob.glob('/datos/navegador/*/Extensions/*/*/manifest.json'):
        try: n = json.load(open(m)).get('name', '?')
        except (OSError, ValueError): continue
        v.append(limpio(n if not n.startswith('__MSG') else m.split('/')[-3]))
    v = sorted(set(v)); return r('extensiones', 'aviso', 'El navegador tiene extensiones', 'The browser has extensions', ', '.join(v) + '. Quitá las que no reconozcas.', ', '.join(v) + '. Remove the ones you do not recognise.') if v else r('extensiones', 'bien', 'El navegador no tiene extensiones', 'The browser has no extensions')
def a_edad():
    try: d = int((time.time() - os.path.getmtime('/usr/share/blackline/VERSION')) / 86400)
    except OSError: return None
    return r('edad', 'aviso', f'Esta versión tiene {d} días', f'This version is {d} days old', 'Fijate si hay una más nueva en blackline-cad.org/os.', 'See if there is a newer one at blackline-cad.org/os.', 'version') if d > 60 else r('edad', 'bien', 'La versión es reciente', 'The version is recent', f'Blackline OS {VERSION}', f'Blackline OS {VERSION}')
def a_escritorio():
    v = [x for x in fallas[-3:]]; return r('escritorio', 'aviso', 'El escritorio tuvo errores', 'The desktop had errors', ' · '.join(v), ' · '.join(v), 'recargar') if v else r('escritorio', 'bien', 'El escritorio no tuvo errores', 'The desktop had no errors')
fallas = []
PRUEBAS = (a_servicios, a_placas, a_red, a_hora, a_guarda, a_lugar, a_memoria, a_calor, a_bateria, a_lectura, a_escritorio, a_puertas, a_agregados, a_edad, a_cambios, a_discos, a_original)
def auditar(q=None):
    if paso: return 1, '', 'ocupado'
    v = []
    try:
        for i, f in enumerate(PRUEBAS):
            paso.update(n=i, de=len(PRUEBAS), parte=0)
            try: x = f()
            except Exception as e: x = r(f.__name__[2:], 'nada', f'No se pudo comprobar: {f.__name__[2:]}', f'Could not check: {f.__name__[2:]}', limpio(e, 120), limpio(e, 120))
            v += x if isinstance(x, list) else [x] if x else []
        ant = ultima(); o = {'fecha': int(time.time()), 'version': VERSION, 'equipo': equipo(), 'pruebas': v}
        antes = {p['id']: p['estado'] for p in (ant or {}).get('pruebas', [])}; o['nuevas'] = [p['id'] for p in v if ant and p['estado'] in ('falla', 'aviso') and antes.get(p['id']) not in ('falla', 'aviso')]; o['resueltas'] = [p for p, e in antes.items() if e in ('falla', 'aviso') and next((x['estado'] for x in v if x['id'] == p), 'bien') == 'bien']
        os.makedirs(ESTADO, exist_ok=True); open(f"{ESTADO}/{o['fecha']}.json", 'w').write(json.dumps(o, ensure_ascii=False)); [os.remove(p) for p in sorted(glob.glob(ESTADO + '/*.json'))[:-30]]
        return 0, '', ''
    finally: paso.clear()
def ultima():
    try: return json.load(open(sorted(glob.glob(ESTADO + '/*.json'))[-1]))
    except (OSError, ValueError, IndexError): return None
def auditoria(_=None): return {'marcha': dict(paso) or None, 'ultima': ultima(), 'anteriores': [int(os.path.basename(p)[:-5]) for p in sorted(glob.glob(ESTADO + '/*.json'))[:-1]]}
def informe(q):
    """Un archivo con la ficha y la auditoría, para guardarlo o mandarlo a quien ayude. Se puede volver a abrir desde acá en otro equipo."""
    o = ultima()
    if not o: return 1, '', 'sin auditoría'
    k = 'en' if q.get('en') else 'es'; d = 'den' if q.get('en') else 'des'; e = o['equipo']; M = {'bien': 'OK', 'aviso': '! ', 'falla': 'XX', 'nada': '--'}
    t = [f"Blackline OS {o['version']} · {time.strftime('%Y-%m-%d %H:%M', time.localtime(o['fecha']))}", f"{e['marca']} {e['modelo']}".strip(), f"{e['procesador']} · {e['memoria'] / 1e9:.1f} GB · {', '.join(e['graficos'])}", ''] + [f"[{M[p['estado']]}] {p[k]}" + (f"\n     {p[d]}" if p[d] else '') for p in o['pruebas']]
    os.makedirs(DESCARGAS, exist_ok=True); s = libre(f"{DESCARGAS}/{'Audit' if q.get('en') else 'Auditoria'} {time.strftime('%Y-%m-%d', time.localtime(o['fecha']))}.json"); open(s, 'w').write(json.dumps({'formato': 'BLACKLINE-AUDITORIA-1', 'texto': '\n'.join(t), **o}, ensure_ascii=False, indent=1)); os.chown(s, *persona()); return 0, s, ''
# --- limpieza ----------------------------------------------------------------
def peso(p):
    t = 0
    for d, _, fs in os.walk(p):
        for f in fs:
            try: t += os.lstat(os.path.join(d, f)).st_blocks * 512
            except OSError: pass
    return t
def cosas():
    n = '/datos/navegador'; g = lambda *p: [x for q in p for x in glob.glob(q)]
    return {'navegador': g(f'{n}/*/Cache', f'{n}/*/Code Cache', f'{n}/*/GPUCache', f'{n}/GrShaderCache', f'{n}/ShaderCache', f'{n}/GraphiteDawnCache', f'{n}/component_crx_cache', f'{n}/*/Service Worker/CacheStorage'), 'papelera': g(f'{DESCARGAS}/.papelera-blackline', f'{MEDIOS}/*/.papelera-blackline'), 'temporales': g(f'{DESCARGAS}/*.crdownload', '/var/tmp/*', f'{n}/Crash Reports'), 'paquetes': g('/var/cache/apt/archives', '/var/lib/apt/lists', '/run/blackline-fw')}
def basura(_=None): return {'cosas': [{'id': k, 'peso': sum(peso(p) if os.path.isdir(p) else os.lstat(p).st_blocks * 512 for p in v)} for k, v in cosas().items()]}
def limpiar(q):
    c = cosas(); q = q.get('que') or []; antes = basura()['cosas']
    if not q or any(x not in c for x in q): return MAL
    for x in q:
        for p in c[x]: shutil.rmtree(p, ignore_errors=True) if os.path.isdir(p) and not os.path.islink(p) else os.path.lexists(p) and os.remove(p)
    if 'paquetes' in q: os.makedirs('/var/cache/apt/archives/partial', exist_ok=True); os.makedirs('/var/lib/apt/lists/partial', exist_ok=True)
    return 0, str(sum(x['peso'] for x in antes if x['id'] in q)), ''
def arreglar(x, q):
    if x == 'servicios':
        v = [l.split()[0] for l in corre('systemctl', 'list-units', '--failed', '--plain', '--no-legend')[1].splitlines() if l.split()]; corre('systemctl', 'reset-failed'); r_ = [corre('systemctl', 'restart', u, t=60)[0] for u in v]; return int(any(r_)), '', 'falla' if any(r_) else ''
    if x == 'controladores': return corre('systemctl', 'restart', 'blackline-cuidado')
    return MAL
def orden(h, x, q):
    if h.startswith('prog-'): return proceso(h[5:], str(x))
    if h == 'auditar': return auditar(q)
    if h == 'informe': return informe(q)
    if h == 'limpiar': return limpiar(q)
    if h == 'arreglar': return arreglar(x, q)
    if h == 'falla': fallas.append(limpio(x, 160)); del fallas[:-20]; return 0, '', ''
VER = {'programas': programas, 'vistazo': vistazo, 'equipo': equipo, 'auditoria': auditoria, 'basura': basura}
ORDENES = ('prog-pausar', 'prog-seguir', 'prog-cerrar', 'auditar', 'informe', 'limpiar', 'arreglar', 'falla')
