"""Video de los juegos para la portada del portal: pantallas reales de /games/, cuadro por cuadro con el reloj de la página detenido.
Uso: con el sitio en http://localhost:8124 (direcciones sin .html), python3 scripts/portal-films/juegos.py es|en [--muestra]"""
import sys, subprocess, os, time, pathlib, io, re
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; L = sys.argv[1]; ES = L == 'es'; MUESTRA = '--muestra' in sys.argv; B = 'http://localhost:8124'; W, H, FPS = 1260, 840, 24; OW, OH = 1008, 672; T = lambda es, en: es if ES else en
RF = '/usr/share/fonts/truetype/google-fonts/ofl/roboto/Roboto[wdth,wght].ttf'
def font(s, w): f = ImageFont.truetype(RF, s); f.set_variation_by_axes([w, 100] if f.get_variation_axes()[0]['name'] in (b'Weight', 'Weight') else [100, w]); return f
F1, F2 = font(24, 600), font(15, 400); chips = {}
def chip(a, b):
    if (a, b) not in chips:
        w = int(max(F1.getlength(a), F2.getlength(b))) + 36; h = 68 if b else 48; m = Image.new('RGBA', (w * 2, h * 2)); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), 22, fill=(20, 22, 25, 238)); m = m.resize((w, h), Image.LANCZOS); d = ImageDraw.Draw(m); d.text((18, 9), a, font=F1, fill=(245, 243, 238, 255)); b and d.text((18, 41), b, font=F2, fill=(184, 186, 188, 255)); chips[a, b] = np.array(m)
    return chips[a, b]
cur = Image.new('RGBA', (120, 160)); d = ImageDraw.Draw(cur); P = [(8, 6), (8, 112), (33, 88), (50, 128), (68, 120), (51, 81), (86, 81)]; d.polygon(P, fill=(255, 255, 255, 255)); d.line(P + [P[0]], fill=(15, 18, 22, 255), width=7, joint='curve'); C = np.array(cur.resize((30, 40), Image.LANCZOS))
def over(im, A, x, y, a=1.):
    h, w = A.shape[:2]; x, y = int(round(x)), int(round(y)); x0, y0, x1, y1 = max(0, x), max(0, y), min(OW, x + w), min(OH, y + h)
    if x1 <= x0 or y1 <= y0: return
    S = A[y0 - y:y1 - y, x0 - x:x1 - x]; al = S[..., 3:4].astype(np.float32) / 255 * a; im[y0:y1, x0:x1] = (im[y0:y1, x0:x1] * (1 - al) + S[..., 2::-1] * al).astype(np.uint8)
class Film:
    n = 0; age = 0; cap = ('', ''); m = (W * .5, H * .6); show = False; press = 0; old = None; mix = 0; last = None
    def __init__(s, out): s.out = out; s.ff = None if MUESTRA else subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    def say(s, a, b=''): s.cap = (a, b); s.age = 0
    def cut(s): s.old = s.last; s.mix = 9
    def frame(s, g):
        g.clock.run_for(42 if s.n % 3 else 41)
        if MUESTRA and s.n % 30: s.n += 1; s.age += 1; s.mix = max(0, s.mix - 1); return
        o = cv2.resize(cv2.imdecode(np.frombuffer(g.screenshot(type='jpeg', quality=92), np.uint8), 1), (OW, OH), interpolation=cv2.INTER_AREA); s.last = o.copy()
        if s.mix and s.old is not None: o = cv2.addWeighted(s.old, s.mix / 10, o, 1 - s.mix / 10, 0)
        s.mix = max(0, s.mix - 1); k = OW / W; x, y = s.m[0] * k, s.m[1] * k
        if s.press: t = 1 - s.press / 9; v = o.copy(); cv2.circle(v, (int(x), int(y)), int(8 + 26 * t), (75, 140, 230), 3, cv2.LINE_AA); o = cv2.addWeighted(v, 1 - t, o, t, 0); s.press -= 1
        o = cv2.cvtColor(o, cv2.COLOR_BGR2RGB); Q = np.ascontiguousarray(o)
        if s.show: over(Q, C[..., [2, 1, 0, 3]], x - 2, y - 2)
        s.age += 1; s.cap[0] and over(Q, chip(*s.cap)[..., [2, 1, 0, 3]], 18, OH - 18 - chip(*s.cap).shape[0], min(1, s.age / 7)); s.n += 1
        if MUESTRA: Image.fromarray(Q).save(f'/tmp/juegos-{L}-{s.n:04d}.jpg', quality=88)
        else: s.ff.stdin.write(Q.tobytes())
    def hold(s, g, sec, f=None):
        n = round(sec * FPS)
        for i in range(n): f and f((i + 1) / n); s.frame(g)
    def to(s, g, x, y, sec=.6):
        a = s.m; n = max(1, round(sec * FPS))
        for i in range(1, n + 1): t = i / n; t = t * t * (3 - 2 * t); s.m = (a[0] + (x - a[0]) * t, a[1] + (y - a[1]) * t); s.frame(g)
    def click(s, g): s.press = 9; g.mouse.click(*s.m)
    def end(s): s.ff and (s.ff.stdin.close(), s.ff.wait())
E = lambda t: t * t * (3 - 2 * t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--force-color-profile=srgb', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); c = b.new_context(viewport={'width': W, 'height': H}, locale='es-AR' if ES else 'en-GB'); c.add_init_script("localStorage.setItem('blackline-games-mute','true');Math.random=(s=>()=>(s=s*16807%2147483647)/2147483647)(20261225)")
    out = str(ROOT / f'portal/media/juegos-{L}.mp4'); f = Film(out); g = c.new_page(); g.on('pageerror', lambda e: print('ERR', str(e)[:200])); g.set_default_timeout(120000); g.clock.install(time=1798200000000); g.clock.pause_at(1798200001000)
    def abre(u, w): g.goto(f'{B}/games/{u}?lang={L}'); g.wait_for_function('window.' + w); g.clock.run_for(1500); time.sleep(1.2); g.clock.run_for(300)
    def casilla(s): return g.evaluate("s=>{const st=CHESS.stage,T=st.T,v=new T.Vector3((s.charCodeAt(0)-97)-3.5,.12,3.5-(+s[1]-1)).project(st.C),b=document.getElementById('c').getBoundingClientRect();return [b.left+(v.x+1)/2*b.width,b.top+(1-v.y)/2*b.height]}", s)
    # 1. Ajedrez
    abre('chess', 'CHESS'); g.evaluate("CHESS.start({mode:'two',quick:1});document.getElementById('spin').checked=false"); g.clock.run_for(400)
    f.say(T('Juegos de Blackline', 'Blackline Games'), T('Cuatro juegos hechos por arquitectos, gratis', 'Four games made by architects, free')); f.hold(g, 3, lambda t: g.evaluate("t=>{const s=CHESS.stage;s.orb.set(9+6.2*t,1.18-.42*t,.95-.95*t);s.dirty()}", E(t)))
    f.say(T('Ajedrez: de la columna al rascacielos', 'Chess: from column to skyscraper'), T('Contra la computadora, de a dos o en línea', 'Against the computer, in pairs or online')); f.show = True
    for a, z in (('e2', 'e4'), ('e7', 'e5'), ('g1', 'f3'), ('b8', 'c6')): f.to(g, *casilla(a), .42); f.click(g); f.hold(g, .12); f.to(g, *casilla(z), .36); f.click(g); f.hold(g, .5)
    f.show = False; f.cut(); g.select_option('#board', 'night'); g.select_option('#set', 'birds'); f.say(T('O con aves', 'Or with birds'), T('Garzas, lechuzas, pavos reales y un cóndor', 'Herons, owls, peacocks and a condor')); f.hold(g, 4, lambda t: g.evaluate("t=>{const s=CHESS.stage;s.orb.set(8.2+1.6*t,1.16-.1*t,2.75+.95*t);s.look.set(0,.25,-1.6+.8*t);s.dirty()}", t))
    # 2. Solitario
    f.cut(); abre('solitaire', 'SOL'); time.sleep(2.5); f.say(T('Solitario de los arquitectos', 'Architects solitaire'), T('Cincuenta y dos retratos a lápiz, de Imhotep a Zaha Hadid', 'Fifty-two pencil portraits, from Imhotep to Zaha Hadid')); f.m = (W * .4, H * .8); f.show = True; f.hold(g, 1.1); hechas = 0
    for _ in range(40):
        k = g.evaluate("()=>{const h=SOL.game.hint();return h&&{deal:!!h.deal,card:h.deal?SOL.game.stock.at(-1):h.card,to:h.to}}")
        if not k or k['card'] is None or hechas > 6: break
        q = g.locator(f".k[data-c='{k['card']}']").bounding_box(); f.to(g, q['x'] + q['width'] * .5, q['y'] + 16, .34); f.press = 9; g.evaluate("k=>k.deal?SOL.tap(k.card):SOL.tap(k.card)", k); f.hold(g, .42); hechas += 1
    f.hold(g, .5)
    # 3. Cubo
    f.show = False; f.cut(); abre('cube', 'CUBE'); f.say(T('Cubo de los elementos', 'Elements cube'), T('Una familia de la tabla periódica en cada cara', 'One family of the periodic table on each face')); gira = lambda a, z, r: (lambda t: g.evaluate("([a,z,t,r])=>{const s=CUBE.stage;s.orb.set(r,.98,a+(z-a)*t);s.dirty()}", [a, z, t, r]))
    f.hold(g, 1.3, gira(.65, .8, 9.2)); a = .8
    for i, m in enumerate(("KeyR", "KeyU", "KeyF", "KeyL")): g.keyboard.press(m); f.hold(g, .5, gira(a, a + .1, 9.2)); a += .1
    for i, s in enumerate(('blueprint', 'sketch', 'neon')):
        f.cut(); g.select_option('#style', s); f.say(T('Cinco estilos', 'Five styles'), T(['Plano azul', 'Croquis a lápiz', 'Neón de noche'][i], ['Blueprint', 'Pencil sketch', 'Neon at night'][i])); f.hold(g, 1.35, gira(a, a + .28, 9.2)); a += .28
    # 4. Torres
    f.cut(); abre('towers', 'TOWERS'); f.say(T('Torres', 'Towers'), T('Columnas, arcos, escaleras y casas que caen', 'Falling columns, arches, stairs and houses'))
    MEJOR = """()=>{const g=TOWERS.game;let b=null;const k=g.g.flat().filter(v=>v!==null).length;for(const r of ['','y','x','z','yx','yz','xx'])for(let x=0;x<g.w;x++)for(let z=0;z<g.d;z++){const c=g.c,at=g.at;let ok=true;for(const a of r)ok=ok&&g.rotate(a);const p=[x,g.at[1],z];if(ok&&g.free(g.c,p)){g.at=p;const L=g.land(),cs=g.cells(L);let v=0;for(const [X,Y,Z] of cs){v+=Y*3;for(let y=Y-1;y>=0;y--)if(g.g[y][Z*g.w+X]===null&&!cs.some(q=>q[0]===X&&q[1]===y&&q[2]===Z))v+=9}if(!b||v<b.v)b={v,c:g.c,at:L}}g.c=c;g.at=at}return b}"""
    g.evaluate("()=>{const M=" + MEJOR + ";for(let i=0;i<9;i++){const b=M();TOWERS.game.c=b.c;TOWERS.game.at=b.at;TOWERS.game.fix()}TOWERS.refresh();TOWERS.stage.orb.set(21,.98,.4);TOWERS.stage.look.y=4.4;TOWERS.run(true)}"); g.clock.run_for(300); pisos = 0
    for i in range(9):
        f.hold(g, .3); g.evaluate("()=>{const g=TOWERS.game,b=(" + MEJOR + ")();const h=g.at[1];g.c=b.c;g.at=[b.at[0],Math.min(h,g.h-Math.max(...b.c.map(c=>c[1]))-1),b.at[2]];TOWERS.move()}"); f.hold(g, .34, lambda t, i=i: g.evaluate("a=>{TOWERS.stage.orb.theta=a;TOWERS.stage.dirty()}", .4 + (i + t) * .045)); g.keyboard.press('Space'); f.hold(g, .42)
        n = g.evaluate("TOWERS.game.floors")
        if n > pisos: pisos = n; f.say(T('Un piso completo se entrega', 'A complete floor is delivered'), T('Y lo de arriba baja', 'And what is above comes down'))
    f.hold(g, .5); f.show = False; f.say(T('Jugalos en blackline-cad.org/games', 'Play them at blackline-cad.org/games'), T('En la computadora y en el teléfono, sin cuenta', 'On computers and phones, with no account')); f.hold(g, 2.4, lambda t: g.evaluate("a=>{TOWERS.stage.orb.theta=a;TOWERS.stage.dirty()}", .8 + t * .5)); print('pisos', pisos); f.end(); b.close()
print(L, f.n / FPS, 's', '' if MUESTRA else f'{os.path.getsize(out) // 1024} KB')
