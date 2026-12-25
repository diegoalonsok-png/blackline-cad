"""Lo que comparten los programas del equipo: correr órdenes sin intérprete, leer archivos y saber en qué carpetas se puede trabajar."""
import os, re, subprocess
DESCARGAS = os.environ.get('BLACKLINE_DESCARGAS', '/home/blackline/Downloads'); MEDIOS = os.environ.get('BLACKLINE_MEDIOS', '/media/blackline'); MAL = (1, '', 'datos')
def corre(*a, t=20, entra=None):
    try: r = subprocess.run(a, capture_output=True, text=True, errors='replace', timeout=t, input=entra, env={**os.environ, 'LC_ALL': 'C.UTF-8'}); return r.returncode, r.stdout, r.stderr
    except (OSError, subprocess.TimeoutExpired) as e: return 1, '', str(e)
def lee(p, n=1 << 16):
    try:
        with open(p, errors='replace') as f: return f.read(n).strip()
    except OSError: return ''
def persona():
    import pwd
    try: u = pwd.getpwnam('blackline'); return u.pw_uid, u.pw_gid
    except KeyError: return os.getuid(), os.getgid()
def limpio(s, n=60): return re.sub(r'[\x00-\x1f\x7f]', '', str(s)).strip()[:n]
def permitida(ruta):
    """La ruta verdadera, si cae en Descargas o en un disco conectado. Los enlaces que salen de ahí no pasan."""
    p = os.path.realpath(str(ruta))
    return p if any(p == r or p.startswith(r + os.sep) for r in (os.path.realpath(DESCARGAS), os.path.realpath(MEDIOS))) and p != os.path.realpath(MEDIOS) else None
def libre(p):
    """Un nombre que no pise nada: «plano.pdf», «plano 2.pdf»…"""
    if not os.path.lexists(p): return p
    a, b = os.path.splitext(p); i = 2
    while os.path.lexists(f'{a} {i}{b}'): i += 1
    return f'{a} {i}{b}'
