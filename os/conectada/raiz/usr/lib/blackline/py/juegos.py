"""Juegos que instala la persona, con su cuenta. Vienen de Flathub, corren aislados y quedan en /datos/juegos: apagar el equipo no los borra."""
import glob, os, shutil, subprocess, threading
from base import *
import codigo
LUGAR = os.environ.get('BLACKLINE_JUEGOS', '/datos/juegos'); REPO = 'https://dl.flathub.org/repo/flathub.flatpakrepo'
# programa: (identificador, gigas libres que pide). Los demás juegos se bajan desde Steam, por su número.
PROGRAMAS = {'steam': ('com.valvesoftware.Steam', 6), 'minecraft': ('com.mojang.Minecraft', 4)}; EN_STEAM = {'counter-strike-2': 730, 'portal-2': 620, 'half-life-2': 220}
trabajo = {'que': '', 'motivo': ''}
def como(x=None):
    """Quién lo corre y con qué entorno. Todo pasa como la persona, nunca como administrador."""
    u, g = persona(); e = {**(x[2] if x else {'PATH': '/usr/bin:/bin', 'LANG': 'C.UTF-8', 'HOME': '/home/blackline', 'XDG_RUNTIME_DIR': f'/run/user/{u}'}), 'FLATPAK_USER_DIR': LUGAR, 'DBUS_SESSION_BUS_ADDRESS': f'unix:path=/run/user/{u}/bus'}
    s = sorted(glob.glob('/tmp/.X11-unix/X*')); e['DISPLAY'] = ':' + (s[0].rsplit('X', 1)[1] if s else '0')
    return (['setpriv', f'--reuid={u}', f'--regid={g}', '--init-groups', '--'] if os.getuid() == 0 else []), e
def flatpak(*a, t=60):
    q, e = como()
    try: r = subprocess.run([*q, 'flatpak', *a], env=e, capture_output=True, text=True, errors='replace', timeout=t); return r.returncode, r.stdout, r.stderr
    except (OSError, subprocess.TimeoutExpired) as x: return 1, '', str(x)
def puestos(): return {k for k, (i, _) in PROGRAMAS.items() if os.path.isdir(f'{LUGAR}/app/{i}/current')}
def queda():
    try: return shutil.disk_usage(os.path.dirname(LUGAR)).free
    except OSError: return 0
def guarda():
    """Sin un disco propio, /datos vive en la memoria y no hay dónde poner un juego."""
    d = os.path.dirname(LUGAR); return os.path.ismount(d) and next((l.split()[2] for l in lee('/proc/mounts', 1 << 18).splitlines() if len(l.split()) > 2 and l.split()[1] == d), '') not in ('', 'tmpfs', 'overlay')
def pone(k):
    i, _ = PROGRAMAS[k]; os.makedirs(LUGAR, exist_ok=True); u, g = persona()
    if os.getuid() == 0: os.chown(LUGAR, u, g)
    r = flatpak('remote-add', '--user', '--if-not-exists', 'flathub', REPO)
    if not r[0]: r = flatpak('install', '--user', '--noninteractive', '-y', 'flathub', i, t=5400)
    trabajo.update(que='', motivo='' if not r[0] else limpio((r[2] or r[1]).strip().splitlines()[-1] if (r[2] or r[1]).strip() else 'red', 200))
def instalar(k):
    if k not in PROGRAMAS: return MAL
    if trabajo['que']: return 1, '', 'ocupado'
    if not guarda(): return 1, '', 'solo'
    if queda() < PROGRAMAS[k][1] * 1 << 30: return 1, '', 'lugar'
    trabajo.update(que=k, motivo=''); threading.Thread(target=pone, args=(k,), daemon=True).start(); return 0, '', ''
def abrir(k):
    n = EN_STEAM.get(k); p = 'steam' if n else k
    if p not in puestos(): return MAL
    x = codigo.entorno()
    if not x: return 1, '', 'pantalla'
    q, e = como(x); subprocess.Popen([*q, 'flatpak', 'run', PROGRAMAS[p][0], *([f'steam://run/{n}'] if n else [])], env=e, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True); return 0, '', ''
def quitar(k): return flatpak('uninstall', '--user', '--noninteractive', '-y', PROGRAMAS[k][0], t=600) if k in puestos() and not trabajo['que'] else MAL
def orden(h, x, q): return {'juego-instalar': instalar, 'juego-abrir': abrir, 'juego-quitar': quitar}[h](str(x))
VER = {'juegos': lambda _: {'puestos': sorted(puestos()), 'trabajo': trabajo['que'], 'motivo': trabajo['motivo'], 'libre': queda(), 'disco': guarda()}}
ORDENES = ('juego-instalar', 'juego-abrir', 'juego-quitar')
