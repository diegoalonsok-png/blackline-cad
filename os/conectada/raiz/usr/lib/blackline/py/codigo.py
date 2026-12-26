"""Terminal y código del escritorio. Lo que se cambia queda en /datos/codigo con su historia, y el original siempre se puede recuperar."""
import glob, os, re, shutil, subprocess, threading, time
from base import *
ORIGEN = os.environ.get('BLACKLINE_WEB', '/usr/share/blackline'); LUGAR = os.environ.get('BLACKLINE_CODIGO', '/datos/codigo'); PROPIO = LUGAR + '/escritorio'
def git(*a, t=30): u, g = persona(); return corre('setpriv', f'--reuid={u}', f'--regid={g}', '--clear-groups', 'git', '-C', PROPIO, '-c', 'user.name=Blackline OS', '-c', 'user.email=equipo@blackline.local', '-c', 'safe.directory=*', *a, t=t) if os.getuid() == 0 else corre('git', '-C', PROPIO, '-c', 'user.name=Blackline OS', '-c', 'user.email=equipo@blackline.local', *a, t=t)
def preparar():
    """La primera vez copia el escritorio original y lo guarda como primer momento."""
    if os.path.isdir(PROPIO + '/.git'): return 0, '', ''
    if os.path.exists(PROPIO): return 1, '', 'carpeta'
    os.makedirs(LUGAR, exist_ok=True); shutil.copytree(ORIGEN, PROPIO, ignore=shutil.ignore_patterns('*.cfg')); u, g = persona()
    if os.getuid() == 0: corre('chown', '-R', f'{u}:{g}', LUGAR, t=60)
    r = [git('init', '-q', '-b', 'main'), git('add', '-A'), git('commit', '-qm', 'Original')]; return next((x for x in r if x[0]), r[-1])
def guardar(nota=''): git('add', '-A'); return git('commit', '-qm', limpio(nota, 120) or time.strftime('%Y-%m-%d %H:%M')) if git('status', '--porcelain')[1].strip() else (0, '', '')
def historia():
    if not os.path.isdir(PROPIO + '/.git'): return []
    return [{'id': a, 'fecha': int(b), 'nota': c} for a, b, c in (l.split('\t', 2) for l in git('log', '-60', '--format=%h%x09%ct%x09%s')[1].splitlines())]
def volver(x):
    if not re.fullmatch(r'[0-9a-f]{4,40}', x) or x not in {h['id'] for h in historia()}: return MAL
    guardar('Antes de volver'); r = git('read-tree', '-u', '--reset', x); return git('commit', '-qm', f'Vuelta a {x}') if not r[0] else r
def original():
    """Deja de usar el código propio sin borrarlo: queda al lado, con su fecha."""
    if not os.path.exists(PROPIO): return 0, '', ''
    guardar(); os.rename(PROPIO, libre(f"{LUGAR}/escritorio {time.strftime('%Y-%m-%d %H.%M')}")); return 0, '', ''
# --- red de seguridad: si el escritorio cambiado no llega a dibujarse, vuelve solo el original ---
espera = None; avisado = ''
def servido():
    global espera
    if espera: espera.cancel()
    espera = None
    if os.path.isfile(PROPIO + '/index.html'): espera = threading.Timer(60, caido); espera.daemon = True; espera.start()
def latido():
    global espera
    if espera: espera.cancel(); espera = None
    return 0, '', ''
def caido():
    global avisado
    original(); avisado = 'codigo'; corre('systemctl', 'restart', 'blackline-sesion')
def carpeta(base):
    """De dónde sale cada archivo del escritorio: primero lo cambiado, después el original."""
    p = os.path.realpath(PROPIO); return p if os.path.isfile(p + '/index.html') else os.path.realpath(base)
def entorno(admin=False):
    u, g = persona(); R = f'/run/user/{u}'; s = sorted(glob.glob(R + '/wayland-*[0-9]'))
    return (u, g, {'PATH': '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', 'XDG_RUNTIME_DIR': R, 'WAYLAND_DISPLAY': os.path.basename(s[-1]), 'LANG': 'C.UTF-8', 'TERM': 'foot', 'EDITOR': 'nano', 'HOME': '/root' if admin else '/home/blackline', 'USER': 'root' if admin else 'blackline', 'XCURSOR_SIZE': '24'}) if s else None
def captura(toda, en):
    """Foto de la pantalla, con cualquier programa a la vista. Sin «toda», se arrastra sobre lo que se quiere guardar."""
    e = entorno()
    if not e: return 1, '', 'pantalla'
    u, g, amb = e; yo = ['setpriv', f'--reuid={u}', f'--regid={g}', '--init-groups', '--']; zona = []
    if not toda:
        r = subprocess.run([*yo, 'slurp', '-b', '05080c80', '-c', '8dcce0ff'], env=amb, capture_output=True, text=True, timeout=90)
        if r.returncode: return 0, '', ''
        zona = ['-g', r.stdout.strip()]
    s = libre(f"{DESCARGAS}/{'Screenshot' if en else 'Captura'} {time.strftime('%Y-%m-%d %H.%M.%S')}.png"); r = subprocess.run([*yo, 'grim', *zona, s], env=amb, capture_output=True, text=True, timeout=20); return r.returncode, s, r.stderr
def programa(u):
    """Un programa web en su propia ventana, con la misma sesión del navegador."""
    if not re.fullmatch(r'(https://[A-Za-z0-9.\-]+(:\d+)?|http://127\.0\.0\.1:8181/(?:mind|games)(?=/))(/[^\s\x00-\x1f"\'\\<>]*)?', u) or len(u) > 600: return MAL
    x = entorno()
    if not x: return 1, '', 'pantalla'
    a, b, e = x; subprocess.Popen(['setpriv', f'--reuid={a}', f'--regid={b}', '--init-groups', '--', 'chromium', '--user-data-dir=/datos/navegador', f'--app={u}', '--ozone-platform=wayland'], env=e, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True); return 0, '', ''
def terminal(admin):
    """Abre una terminal en una ventana. La de administrador puede cambiar cualquier cosa hasta que se apague el equipo."""
    x = entorno(admin); casa = PROPIO if os.path.isdir(PROPIO) else '/home/blackline'
    if not x: return 1, '', 'pantalla'
    u, g, e = x
    quien = [] if admin else ['setpriv', f'--reuid={u}', f'--regid={g}', '--init-groups', '--']
    try: subprocess.Popen([*quien, 'foot', '--config=/usr/share/blackline-terminal/foot.ini', f"--title=Terminal{' · admin' if admin else ''}", '/usr/lib/blackline/consola'], env=e, cwd=casa, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    except OSError as x: return 1, '', str(x)
    return 0, '', ''
def orden(h, x, q):
    if h == 'terminal': return terminal(x is True)
    if h == 'programa': return programa(str(x))
    if h == 'captura': return captura(x is True, q.get('en') is True)
    if h == 'latido': return latido()
    if h == 'codigo-editar': r = preparar(); return r if r[0] else terminal(False)
    if h == 'codigo-guardar': return guardar(x if isinstance(x, str) else '')
    if h == 'codigo-volver': return volver(str(x))
    if h == 'codigo-original': return original()
VER = {'codigo': lambda _: {'propio': os.path.isfile(PROPIO + '/index.html'), 'historia': historia(), 'aviso': avisado, 'sueltos': len(git('status', '--porcelain')[1].splitlines()) if os.path.isdir(PROPIO + '/.git') else 0}}
ORDENES = ('terminal', 'programa', 'captura', 'latido', 'codigo-editar', 'codigo-guardar', 'codigo-volver', 'codigo-original')
if __name__ == '__main__': # la orden «codigo» de la terminal
    import sys; a = sys.argv[1:] or ['ayuda']; r = (0, '', '')
    if a[0] == 'editar': r = preparar(); print(PROPIO)
    elif a[0] == 'guardar': r = guardar(' '.join(a[1:]))
    elif a[0] == 'historia': print('\n'.join(f"{h['id']}  {time.strftime('%Y-%m-%d %H:%M', time.localtime(h['fecha']))}  {h['nota']}" for h in historia()) or '—')
    elif a[0] == 'volver' and len(a) == 2: r = volver(a[1])
    elif a[0] == 'original': r = original()
    else: print('codigo editar      copia el escritorio en /datos/codigo/escritorio para cambiarlo / copy the desktop so you can change it\ncodigo guardar     guarda los cambios como un momento / keep the changes as a moment\ncodigo historia    momentos guardados / kept moments\ncodigo volver ID   vuelve a ese momento / go back to that moment\ncodigo original    vuelve al escritorio original / back to the original desktop')
    if r[0]: print(r[2] or r[1]); sys.exit(1)
