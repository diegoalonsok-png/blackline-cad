"""Pendrives, discos, tarjetas, CD, DVD y disquetes: verlos, abrirlos, guardar, ver en qué se va el lugar y sacarlos sin riesgo.
Un disco interno se abre sólo para leer; escribir en él hace falta pedirlo aparte."""
import json, os, re, shutil, threading, time
from base import *
TIPOS = {'vfat', 'exfat', 'ntfs', 'ext2', 'ext3', 'ext4', 'btrfs', 'xfs', 'f2fs', 'hfsplus', 'hfs', 'iso9660', 'udf'}; ISOS = {'iso9660', 'udf'}
CAMPOS = 'NAME,PATH,TYPE,SIZE,MODEL,LABEL,FSTYPE,MOUNTPOINTS,RO,RM,HOTPLUG,TRAN,ROTA,PKNAME,PARTTYPE,FSSIZE,FSUSED,FSAVAIL'
def bloques():
    try: return json.loads(corre('lsblk', '-bJo', CAMPOS, t=15)[1])['blockdevices']
    except (ValueError, KeyError): return []
def hojas(d): return [d] + [x for h in d.get('children') or [] for x in hojas(h)]
def clase(d):
    n = d['name']; mem = d.get('rm') or d.get('hotplug')
    return 'cd' if d['type'] == 'rom' else 'disquete' if n.startswith('fd') or d.get('rm') and 0 < (d['size'] or 0) <= 2949120 else 'tarjeta' if n.startswith('mmcblk') else 'usb' if d.get('tran') == 'usb' or mem else 'ssd' if d.get('rota') in (False, '0') else 'disco'
def del_sistema(d):
    m = {os.path.realpath(x) for p in ('/run/live/medium', '/datos') for x in [corre('findmnt', '-no', 'SOURCE', p, t=5)[1].strip()] if x.startswith('/dev/')}
    return any(x['path'] in m for x in hojas(d))
def parte(p):
    m = [x for x in p.get('mountpoints') or [] if x]; mio = next((x for x in m if x.startswith(MEDIOS + '/')), None); ver = mio or next(iter(m), None); u = {}
    if ver:
        try: s = os.statvfs(ver); u = {'total': s.f_blocks * s.f_frsize, 'libre': s.f_bavail * s.f_frsize}; u['usado'] = u['total'] - s.f_bfree * s.f_frsize
        except OSError: pass
    f = p.get('fstype') or ''
    return {'id': p['path'], 'nombre': limpio(p.get('label') or '') or '', 'tipo': f, 'gb': p['size'] or 0, 'ruta': mio, 'escribe': bool(mio) and not (os.statvfs(mio).f_flag & os.ST_RDONLY), 'cifrado': f in ('BitLocker', 'crypto_LUKS'), 'sirve': f in TIPOS, **u}
def lista(_=None):
    v = []
    for d in bloques():
        if d['type'] not in ('disk', 'rom') or re.match(r'(loop|zram|ram|nbd)', d['name']) or not d['size'] and d['type'] != 'rom' and not d['name'].startswith('fd'): continue
        h = hojas(d); s = del_sistema(d); c = clase(d); ps = [p for p in h if (p.get('fstype') and p['fstype'] not in ('swap', 'LVM2_member', 'linux_raid_member')) and p['type'] in ('part', 'disk', 'rom', 'crypt', 'lvm')]
        if s: ps = [p for p in ps if (p.get('label') or '') == 'BLACKLINE']
        partes = [parte(p) for p in ps if not (p.get('parttype') or '').startswith(('c12a7328', '21686148', 'e3c9e316', 'de94bba4'))]
        v.append({'id': d['path'], 'nombre': limpio(d.get('model') or '') or d['name'], 'clase': c, 'gb': d['size'] or 0, 'sistema': s, 'vacio': c in ('cd', 'disquete') and not partes, 'partes': partes, 'graba': c == 'cd' and graba(d['name'])})
    return {'discos': v, 'descargas': espacio(DESCARGAS)}
def espacio(p):
    try: s = os.statvfs(p); return {'ruta': p, 'libre': s.f_bavail * s.f_frsize, 'total': s.f_blocks * s.f_frsize}
    except OSError: return None
def graba(n): m = re.search(r'Can write (?:CD-R|DVD-R):.*', lee('/proc/sys/dev/cdrom/info')); return bool(m and '1' in m[0])
llave = threading.Lock()
def montar(dev, escribir=None):
    """Devuelve la carpeta. Sin permisos especiales ni programas ejecutables desde el medio."""
    todos = [(d, p) for d in bloques() for p in hojas(d) if p['path'] == dev and p.get('fstype') in TIPOS]
    if not todos: return 1, '', 'tipo'
    d, p = todos[0]
    if del_sistema(d): return MAL
    quita = clase(d) not in ('ssd', 'disco'); escribe = quita if escribir is None else bool(escribir); f = p['fstype']
    with llave:
        ya = next((x for x in p.get('mountpoints') or [] if x and x.startswith(MEDIOS + '/')), None)
        if ya:
            if escribir is None: return 0, ya, ''
            if corre('umount', ya, t=60)[0]: return 1, '', 'uso'
        u, g = persona(); base = re.sub(r'[/\x00-\x1f]', ' ', p.get('label') or f"{'CD' if d['type'] == 'rom' else 'Disco'} {round((p['size'] or 0) / 1e9)} GB").strip('. ')[:60] or 'Disco'; os.makedirs(MEDIOS, exist_ok=True); m = f'{MEDIOS}/{base}'; i = 2
        while os.path.ismount(m): m = f'{MEDIOS}/{base} {i}'; i += 1
        os.makedirs(m, exist_ok=True); op = ['nosuid', 'nodev', 'noexec', 'rw' if escribe and f not in ISOS else 'ro']
        if f in ('vfat', 'exfat', 'ntfs', 'iso9660', 'udf', 'hfsplus', 'hfs'): op += [f'uid={u}', f'gid={g}']
        if f == 'vfat': op += ['utf8', 'umask=022', 'flush']
        if f in ('ext4', 'ext3', 'xfs') and 'ro' in op: op += ['norecovery' if f == 'xfs' else 'noload']
        r = corre('mount', '-t', 'ntfs3' if f == 'ntfs' else f, '-o', ','.join(op), dev, m, t=60)
        if r[0] and escribe: # un disco de Windows que quedó suspendido, por ejemplo: se abre sólo para leer
            op[3] = 'ro'; r = corre('mount', '-t', 'ntfs3' if f == 'ntfs' else f, '-o', ','.join(op), dev, m, t=60)
        if r[0]:
            try: os.rmdir(m)
            except OSError: pass
            return 1, '', 'falla'
        if f in ('ext2', 'ext3', 'ext4', 'btrfs', 'xfs', 'f2fs') and 'rw' in op and quita:
            try: # en un pendrive de Linux recién hecho, la carpeta principal es del administrador
                if os.stat(m).st_uid == 0 and set(os.listdir(m)) <= {'lost+found'}: os.chown(m, u, g)
            except OSError: pass
        return 0, m, ''
def expulsar(disco):
    d = next((d for d in bloques() if d['path'] == disco), None)
    if not d or del_sistema(d): return MAL
    os.sync()
    for x in hojas(d):
        for m in x.get('mountpoints') or []:
            if m and m.startswith(MEDIOS + '/'):
                if corre('umount', m, t=120)[0]: return 1, '', 'uso'
                try: os.rmdir(m)
                except OSError: pass
    if d['type'] == 'rom': return corre('eject', disco, t=30)
    if clase(d) in ('usb', 'tarjeta'): corre('blockdev', '--flushbufs', disco)
    return 0, '', ''
def nuevos():
    """Lo que se enchufa se abre solo."""
    vistos = set()
    while True:
        try:
            ahora = {p['path']: d for d in bloques() for p in hojas(d) if p.get('fstype') in TIPOS}
            for p, d in ahora.items():
                if p not in vistos and clase(d) in ('usb', 'tarjeta', 'cd') and not del_sistema(d) and not any(x and x.startswith(MEDIOS) for h in hojas(d) if h['path'] == p for x in h.get('mountpoints') or []): montar(p)
            vistos = set(ahora)
            for n in os.listdir(MEDIOS) if os.path.isdir(MEDIOS) else []: # lo arrancado sin avisar
                m = f'{MEDIOS}/{n}'; s = corre('findmnt', '-no', 'SOURCE', m, t=5)[1].strip()
                if s.startswith('/dev/') and not os.path.exists(s): corre('umount', '-l', m); os.path.isdir(m) and not os.listdir(m) and os.rmdir(m)
        except Exception: pass
        time.sleep(4)
def carpeta(q):
    p = permitida(q.get('ruta') or DESCARGAS)
    if not p or not os.path.isdir(p): return {'error': 'ruta'}
    v = []
    try:
        with os.scandir(p) as s:
            for e in s:
                if e.name.startswith('.') or e.name in ('System Volume Information', '$RECYCLE.BIN', 'lost+found') or e.is_symlink() and not permitida(e.path): continue
                try: i = e.stat(follow_symlinks=False); v.append({'nombre': e.name, 'carpeta': e.is_dir(), 'peso': i.st_size, 'fecha': int(i.st_mtime)})
                except OSError: continue
                if len(v) >= 3000: break
    except OSError: return {'error': 'lectura'}
    v.sort(key=lambda x: (not x['carpeta'], x['nombre'].lower())); m = os.path.realpath(MEDIOS); arriba = os.path.dirname(p)
    return {'ruta': p, 'arriba': arriba if permitida(arriba) and arriba != m else None, 'cosas': v, **(espacio(p) or {}), 'ruta_': None, 'escribe': os.access(p, os.W_OK) and not os.statvfs(p).f_flag & os.ST_RDONLY}
CLASE = {'fotos': 'jpg jpeg png gif webp heic heif tif tiff bmp raw cr2 cr3 nef arw dng svg psd', 'videos': 'mp4 mov mkv avi webm wmv m4v mpg mpeg ts 3gp flv', 'musica': 'mp3 m4a flac wav ogg opus aac wma aiff', 'documentos': 'pdf doc docx odt txt rtf xls xlsx ods csv ppt pptx odp md epub pages numbers key', 'planos': 'dwg dxf dwt dws bak ifc skp rvt rfa 3dm stl obj glb gltf step stp fbx blend 3djson cadjson', 'comprimidos': 'zip rar 7z tar gz xz bz2 zst iso img dmg', 'programas': 'exe msi app deb rpm dll so apk pkg sys'}
DE = {e: k for k, v in CLASE.items() for e in v.split()}
def uso(q):
    """En qué se va el lugar: por clase de archivo, las carpetas de primer nivel y los archivos más pesados. No sale de ese disco."""
    raiz = permitida(q.get('ruta') or DESCARGAS)
    if not raiz: return {'error': 'ruta'}
    fin = time.time() + 40; clases, carpetas, grandes, n, entero = {}, {}, [], 0, True; dev = os.stat(raiz).st_dev; pila = [(raiz, None)]; vistos = set()
    while pila:
        d, primero = pila.pop()
        if time.time() > fin: entero = False; break
        try:
            with os.scandir(d) as s:
                for e in s:
                    try: i = e.stat(follow_symlinks=False)
                    except OSError: continue
                    if i.st_dev != dev: continue
                    if e.is_dir(follow_symlinks=False): pila.append((e.path, primero or e.name)); continue
                    if i.st_nlink > 1:
                        if i.st_ino in vistos: continue
                        vistos.add(i.st_ino)
                    b = i.st_blocks * 512 or i.st_size; n += 1; k = DE.get(e.name.rsplit('.', 1)[-1].lower() if '.' in e.name else '', 'otros'); clases[k] = clases.get(k, 0) + b; c = primero or ''; carpetas[c] = carpetas.get(c, 0) + b
                    if b > 5 << 20: grandes.append((b, e.path)); len(grandes) > 400 and grandes.sort(reverse=True); del grandes[200:]
        except OSError: continue
    grandes.sort(reverse=True); t = espacio(raiz) or {}
    return {'ruta': raiz, 'archivos': n, 'entero': entero, 'clases': clases, 'carpetas': [{'nombre': k, 'peso': v} for k, v in sorted(carpetas.items(), key=lambda x: -x[1])[:12] if k], 'grandes': [{'ruta': p, 'nombre': os.path.basename(p), 'peso': b} for b, p in grandes[:12]], 'total': t.get('total'), 'libre': t.get('libre')}
marcha = {}
def avance(_=None): return {'avance': marcha or None}
def copiar(q):
    """Copia sin pisar nada y comprueba el tamaño. Con cortar, borra el original recién cuando la copia está completa."""
    de = [permitida(x) for x in q.get('de') or []]; a = permitida(q.get('a') or DESCARGAS)
    if not de or None in de or not a or not os.path.isdir(a) or any(a == x or a.startswith(x + os.sep) for x in de): return MAL
    if marcha: return 1, '', 'ocupado'
    try:
        lista_ = []
        for o in de:
            d = libre(f'{a}/{os.path.basename(o)}')
            if os.path.isdir(o):
                for r, _, fs in os.walk(o): lista_.append((None, os.path.join(d, os.path.relpath(r, o)), 0)); lista_ += [(os.path.join(r, f), os.path.join(d, os.path.relpath(r, o), f), os.path.getsize(os.path.join(r, f))) for f in fs if os.path.isfile(os.path.join(r, f)) and not os.path.islink(os.path.join(r, f))]
            else: lista_.append((o, d, os.path.getsize(o)))
        total = sum(x[2] for x in lista_); hecho = 0; s = os.statvfs(a)
        if total > s.f_bavail * s.f_frsize: return 1, '', 'lugar'
        u, g = persona(); marcha.update(hecho=0, total=total or 1, que='copiar')
        def duena(p):
            try: os.chown(p, u, g)
            except OSError: pass
        for o, d, n in lista_:
            d = os.path.normpath(d)
            if o is None: os.makedirs(d, exist_ok=True); duena(d); continue
            with open(o, 'rb') as x, open(d, 'wb') as y:
                while b := x.read(4 << 20): y.write(b); hecho += len(b); marcha['hecho'] = hecho
                y.flush(); os.fsync(y.fileno())
            if os.path.getsize(d) != n: os.remove(d); return 1, '', 'copia'
            shutil.copystat(o, d, follow_symlinks=False) if os.stat(d).st_dev else None; duena(d)
        if q.get('cortar') is True: [shutil.rmtree(o) if os.path.isdir(o) else os.remove(o) for o in de]
        return 0, a, ''
    except OSError as e: return 1, '', 'lugar' if e.errno in (28, 122) else 'solo' if e.errno in (30, 13) else 'falla'
    finally: marcha.clear()
def borrar(q):
    """A la papelera del mismo disco; desde ahí se puede recuperar."""
    for x in q.get('de') or []:
        p = permitida(x)
        if not p or os.path.ismount(p) or p == os.path.realpath(DESCARGAS): return MAL
        r = os.path.realpath(MEDIOS) + os.sep; base = r + p[len(r):].split(os.sep)[0] if p.startswith(r) else os.path.realpath(DESCARGAS); t = f'{base}/.papelera-blackline'
        try: os.makedirs(t, exist_ok=True); os.chown(t, *persona()) if os.stat(t).st_uid != persona()[0] else None
        except PermissionError: pass
        except OSError: return 1, '', 'solo'
        try: os.rename(p, libre(f'{t}/{os.path.basename(p)}'))
        except OSError: return 1, '', 'solo'
    return 0, '', ''
def crear(q):
    a, n = permitida(q.get('a') or ''), limpio(q.get('nombre') or '', 100).replace('/', ' ').strip('. ')
    if not a or not n: return MAL
    try: d = libre(f'{a}/{n}'); os.mkdir(d); 
    except OSError: return 1, '', 'solo'
    try: os.chown(d, *persona())
    except OSError: pass
    return 0, d, ''
def grabar(q, salida=None):
    """Graba archivos en un CD o DVD. Un disco regrabable se borra antes; uno ya cerrado no se toca."""
    de = [permitida(x) for x in q.get('de') or []]; dev = salida or q.get('valor')
    if not de or None in de or not salida and not any(d['path'] == dev and d['type'] == 'rom' for d in bloques()): return MAL
    if marcha: return 1, '', 'ocupado'
    if not salida: [corre('umount', m) for d in bloques() if d['path'] == dev for m in d.get('mountpoints') or [] if m]
    marcha.update(hecho=0, total=100, que='grabar')
    try:
        a = ['xorriso', '-abort_on', 'FATAL', '-return_with', 'SORRY', '32', '-joliet', 'on', '-outdev', dev, *([] if salida else ['-blank', 'as_needed', '-close', 'on']), '-volid', re.sub(r'[^A-Z0-9_]', '_', (limpio(q.get('nombre') or '') or 'BLACKLINE').upper())[:32]]
        for o in de: a += ['-map', o, '/' + os.path.basename(o)]
        r = corre(*a, '-commit', t=5400); return (0, '', '') if r[0] == 0 else (1, '', 'lugar' if 'exceeds free space' in r[2] else 'cerrado' if 'not writable' in r[2].lower() or 'closed' in r[2].lower() else 'falla')
    finally: marcha.clear()
def orden(h, x, q):
    if h == 'disco-abrir': return montar(str(x), q.get('escribir'))
    if h == 'disco-sacar': return expulsar(str(x))
    return {'copiar': copiar, 'borrar': borrar, 'carpeta-nueva': crear, 'grabar': grabar}[h](q)
VER = {'medios': lista, 'carpeta': carpeta, 'uso': uso, 'avance': avance}
ORDENES = ('disco-abrir', 'disco-sacar', 'copiar', 'borrar', 'carpeta-nueva', 'grabar')
