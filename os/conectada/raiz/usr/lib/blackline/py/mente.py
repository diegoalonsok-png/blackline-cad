"""La IA del sistema: un modelo de lenguaje que piensa en este equipo, sin conexión y sin costo.
Se enciende cuando alguien le habla y se apaga a los diez minutos de silencio, para devolver la memoria. Sólo la atiende el escritorio."""
import http.client, json, os, re, threading, time, urllib.error, urllib.request
from base import corre, lee, MAL
MODELOS = os.environ.get('BLACKLINE_MENTE', '/run/live/medium/live/mente.gguf:/usr/lib/blackline-mente/mente.gguf').split(':'); PUERTO = 8182; LLAVE = '/run/blackline-mente/llave'; REPOSO = 600; MINIMA = 3 << 30
usada = [0.0]; en_curso = [0]; cerrojo = threading.Lock()
def modelo(): return next((p for p in MODELOS if os.path.isfile(p)), '')
def memoria():
    m = re.search(r'MemTotal:\s+(\d+)', lee('/proc/meminfo')); return int(m[1]) << 10 if m else 0
def viva():
    try:
        c = http.client.HTTPConnection('127.0.0.1', PUERTO, timeout=2); c.request('GET', '/health'); return c.getresponse().status == 200
    except OSError: return False
def estado(_=None):
    """ok: puede pensar acá. Con poca memoria se dice, en lugar de dejar el equipo sin aire."""
    m, r = modelo(), memoria(); return {'ok': bool(m) and r >= MINIMA, 'motivo': '' if m and r >= MINIMA else 'memoria' if m else 'modelo', 'viva': viva(), 'memoria': round(r / (1 << 30), 1)}
def enciende(t=180):
    with cerrojo:
        if viva(): return True
        if not estado()['ok']: return False
        corre('systemctl', 'reset-failed', 'blackline-mente'); corre('systemctl', 'start', 'blackline-mente', t=30); fin = time.time() + t
        while time.time() < fin:
            if viva(): return True
            if corre('systemctl', 'is-active', 'blackline-mente')[1].strip() in ('failed', 'inactive'): return False
            time.sleep(.4)
        return False
def pide(q):
    """Lo que se acepta del escritorio: mensajes de texto, con tope de largo. Nada más llega al modelo."""
    M = [{'role': m['role'], 'content': str(m['content'])[:24000]} for m in q.get('messages', [])[:24] if isinstance(m, dict) and m.get('role') in ('system', 'user', 'assistant')]
    if not M: return None
    n = lambda k, d, a, b: max(a, min(b, float(q[k]))) if isinstance(q.get(k), (int, float)) else d
    return {'messages': M, 'max_tokens': int(n('max_tokens', 700, 1, 2048)), 'temperature': n('temperature', .3, 0, 1.5), 'top_p': .9, 'repeat_penalty': 1.05, 'stream': True, 'chat_template_kwargs': {'enable_thinking': False}, 'cache_prompt': True}
def charla(h, q):
    """Pasa la respuesta a medida que se escribe. h es el pedido del escritorio."""
    d = pide(q)
    if not d: return h.manda(400)
    if not enciende(): return h.manda(503, json.dumps({'error': estado()['motivo'] or 'mente'}).encode())
    en_curso[0] += 1; usada[0] = time.time(); c = http.client.HTTPConnection('127.0.0.1', PUERTO, timeout=600)
    try:
        c.request('POST', '/v1/chat/completions', json.dumps(d), {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + lee(LLAVE)}); r = c.getresponse()
        if r.status != 200: return h.manda(502, json.dumps({'error': 'mente', 'detalle': r.read(300).decode(errors='replace')}).encode())
        h.close_connection = True; h.send_response(200); h.send_header('Content-Type', 'text/event-stream; charset=utf-8'); h.send_header('Cache-Control', 'no-store'); h.send_header('Connection', 'close'); h.end_headers()
        # Si la persona detiene la respuesta, la escritura falla, se cierra la conexión y el modelo deja de trabajar.
        while b := r.readline(): h.wfile.write(b); h.wfile.flush(); usada[0] = time.time()
    except OSError: h.close_connection = True
    finally: c.close(); en_curso[0] -= 1; usada[0] = time.time()
def reposo():
    while True:
        time.sleep(30)
        if usada[0] and not en_curso[0] and time.time() - usada[0] > REPOSO: usada[0] = 0; corre('systemctl', 'stop', 'blackline-mente')
def orden(h, x, q): corre('systemctl', 'stop', 'blackline-mente') if h == 'mente-apagar' else None; return 0, '', ''
VER = {'mente': estado}; ORDENES = ('mente-apagar',)
# --- La suite dentro del sistema ---------------------------------------------
# Lo que no viene en la imagen (plantas, bloques, conversores, la búsqueda) se pide al sitio, desde el propio equipo.
WEB = 'https://blackline-cad.org'; LEE = re.compile(r'/(?:mind|games|search|plans|blocks|axo|styles|hatches|textures|convert|dwg-wasm|assets|lib|architecture|examples)/[\w\-./%]*|/[\w\-]+\.(?:js|mjs|css|json|wasm)'); ESCRIBE = ('/search/api', '/search/make', '/mind/think', '/games/room')
def trae(h, ruta, cuerpo=None):
    c = ruta.split('?')[0]
    if '..' in c or not (c in ESCRIBE if cuerpo is not None else LEE.fullmatch(c)): return h.manda(404, b'404', 'text/plain')
    k = {'User-Agent': 'BlacklineOS'}; h.headers.get('X-Key') and k.update({'X-Key': h.headers['X-Key'][:40]}); cuerpo is not None and k.update({'Content-Type': 'application/json'})
    try: r = urllib.request.urlopen(urllib.request.Request(WEB + ruta, data=cuerpo, headers=k), timeout=60)
    except urllib.error.HTTPError as e: return h.manda(e.code, e.read(1 << 16), e.headers.get('Content-Type') or 'text/plain')
    except (OSError, ValueError): return h.manda(503, b'{"error":"unavailable"}')
    with r:
        n = r.headers.get('Content-Length'); h.send_response(200); h.send_header('Content-Type', r.headers.get('Content-Type') or 'application/octet-stream'); h.send_header('X-Content-Type-Options', 'nosniff'); h.send_header('Cache-Control', 'no-cache')
        if n: h.send_header('Content-Length', n)
        else: h.close_connection = True; h.send_header('Connection', 'close')
        h.end_headers()
        try:
            while b := r.read1(1 << 16): h.wfile.write(b); h.wfile.flush()
        except OSError: h.close_connection = True
