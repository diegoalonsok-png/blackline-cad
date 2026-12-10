"""Muebles y artefactos en planta. Origen abajo-izquierda, frente hacia y=0, espalda en y=d. Cada función devuelve (ancho, fondo)."""
import math, random
def cama(b, w=1.6, d=2.08):
    b.r(-.02, d-.06, w+.04, .06); b.rr(0, 0, w, d-.06, .05); n = 1 if w < 1.2 else 2; pw = min(.66, (w-.2)/n-.06)
    for i in range(n):
        x = w/n*(i+.5)-pw/2; y = d-.58; b.cv([(x+.04, y), (x+pw/2, y+.03), (x+pw-.04, y), (x+pw, y+.06), (x+pw-.02, y+.2), (x+pw, y+.34), (x+pw-.05, y+.4), (x+pw/2, y+.37), (x+.05, y+.4), (x, y+.34), (x+.02, y+.2), (x, y+.06)], True, "CONTORNO"); b.cv([(x+.1, y+.12), (x+pw/2, y+.16), (x+pw-.12, y+.1)])
    y = d-.82; b.cv([(0, y), (w*.3, y+.02), (w*.7, y-.01), (w, y+.02)], ly="CONTORNO"); b.cv([(0, y-.2), (w*.35, y-.18), (w*.7, y-.21), (w, y-.18)])
    b.cv([(w, y-.18), (w-.3, y-.2), (w*.55, y-.62)]); b.cv([(w*.55, y-.62), (w*.72, y-.5), (w, y-.48)])
    b.r(0, .22, w, .38); k = int(w/.09)
    for i in range(1, k): b.l(w*i/k, .22, w*i/k, .6)
    return w, d
def mesaluz(b, w=.5, d=.42): b.rr(0, 0, w, d, .03); b.c(w/2, d/2, .13); b.c(w/2, d/2, .05); b.l(.05, .03, w-.05, .03); return w, d
def cuna(b): 
    b.rr(0, 0, 1.3, .7, .04); b.rr(.05, .05, 1.2, .6, .06, "DETALLE"); b.rr(.1, .17, .28, .36, .08, "DETALLE"); b.cv([(.62, .05), (.6, .3), (.63, .65)]); b.cv([(.72, .05), (.7, .35), (.73, .65)])
    for i in range(1, 16): b.l(1.3*i/16, 0, 1.3*i/16, .05); b.l(1.3*i/16, .65, 1.3*i/16, .7)
    return 1.3, .7
def placard(b, w=2.4, d=.62):
    b.r(0, 0, w, d); n = max(2, round(w/.9)); pw = w/n
    for i in range(n): b.r(i*pw-(.03 if i else 0), (.0 if i % 2 else .035), pw+.03, .03, "DETALLE")
    for i in range(1, n): b.l(i*pw, .07, i*pw, d)
    b.l(.03, d/2+.03, w-.03, d/2+.03, "OCULTO"); random.seed(int(w*100)); x = .1
    while x < w-.1:
        a = random.uniform(-.06, .06)
        if min(abs(x-i*pw) for i in range(n+1)) > .07: b.l(x-a, .12, x+a, d-.06)
        x += random.uniform(.07, .12)
    return w, d
def comoda(b, w=1.2, d=.5): 
    b.r(0, 0, w, d); b.r(0, -.02, w, .02, "DETALLE"); b.rr(.1, .12, .3, .22, .02, "DETALLE"); b.c(w-.25, d/2, .12); b.c(w-.25, d/2, .07); [b.l(w-.25+.07*math.cos(a), d/2+.07*math.sin(a), w-.25+.16*math.cos(a), d/2+.16*math.sin(a)) for a in [i*math.pi/4 for i in range(8)]]; return w, d
def silla(b): b.rr(0, 0, .44, .42, .07); b.rr(-.01, .4, .46, .06, .03); b.cv([(.06, .06), (.22, .08), (.38, .06)]); return .44, .46
def sillaof(b):
    b.rr(.08, .02, .48, .46, .12); b.cv([(.06, .42), (.16, .56), (.32, .6), (.48, .56), (.58, .42)], ly="CONTORNO"); b.cv([(.1, .4), (.18, .51), (.32, .545), (.46, .51), (.54, .4)]); b.rr(.0, .14, .07, .28, .03); b.rr(.57, .14, .07, .28, .03); return .64, .6
def escritorio(b, w=1.4, d=.65):
    sillaof(b.at(w/2+.32, .62, 180)); b.sobre(lambda q: q.rr(0, .5, w, d, .02)); b.rr(w/2-.18, .72, .36, .24, .02, "DETALLE"); b.r(w/2-.18, .96, .36, .02, "DETALLE"); b.r(w/2-.14, .83, .28, .09, "DETALLE"); b.c(w-.2, .95, .1); b.c(w-.2, .95, .04); b.rr(.1, .62, .22, .3, .01, "DETALLE"); return w, d+.5
def sofa(b, n=3, w=2.2, d=.92):
    b.rr(.0, d-.22, w, .22, .07); b.rr(0, 0, .19, d-.22, .06); b.rr(w-.19, 0, .19, d-.22, .06); cw = (w-.38)/n
    for i in range(n): x = .19+cw*i; b.rr(x, .02, cw, d-.24, .06); b.sobre(lambda q: q.rr(x+.02, d-.4, cw-.04, .18, .07))
    return w, d
def sofaL(b, w=2.9, d=1.7):
    b.rr(0, d-.22, w, .22, .07); b.rr(0, d-.95, .19, .73, .06); b.rr(w-.2, .0, .2, d-.22, .06)
    for i in range(2): x = .19+.84*i; b.rr(x, d-.93, .84, .69, .06); b.sobre(lambda q: q.rr(x+.02, d-.4, .8, .18, .07))
    x = 1.87; b.rr(x, .02, w-.2-x, d-.24, .08); b.sobre(lambda q: q.rr(x+.02, d-.4, w-.24-x, .18, .07)); return w, d
def sillon(b, w=.82, d=.82): b.rr(0, d-.2, w, .2, .08); b.rr(0, 0, .15, d-.2, .06); b.rr(w-.15, 0, .15, d-.2, .06); b.rr(.15, .02, w-.3, d-.22, .07); b.sobre(lambda q: q.rr(.18, d-.36, w-.36, .15, .06)); return w, d
def relax(b): 
    b.cv([(.1, 0), (.75, 0), (.85, .25), (.8, .6), (.62, .85), (.43, .9), (.24, .85), (.05, .6), (0, .25)], True, "CONTORNO"); b.cv([(.17, .08), (.43, .05), (.68, .08), (.72, .4), (.6, .66), (.43, .7), (.25, .66), (.13, .4)], True); return .85, .9
def puf(b, r=.27): b.c(r, r, r, "CONTORNO"); b.c(r, r, r-.05); return 2*r, 2*r
def ratona(b, w=1.1, d=.6): b.rr(0, 0, w, d, .08); b.rr(.04, .04, w-.08, d-.08, .06, "DETALLE"); b.rr(.2, .16, .26, .2, .01, "DETALLE"); b.c(w-.25, d/2, .09); b.c(w-.25, d/2, .06); return w, d
def ratonas(b): b.c(.4, .4, .4, "CONTORNO"); b.c(.4, .4, .37); b.c(.98, .28, .25, "CONTORNO"); b.c(.98, .28, .225); return 1.23, .8
def rack(b, w=1.8, d=.4): b.r(0, 0, w, d); b.l(w/3, 0, w/3, .05); b.l(2*w/3, 0, 2*w/3, .05); b.rr(w/2-.55, d-.16, 1.1, .05, .02); b.r(w/2-.15, d-.2, .3, .04, "DETALLE"); return w, d
def alfombra(b, w, d):
    b.r(0, 0, w, d, "DETALLE"); b.r(.08, .08, w-.16, d-.16, "DETALLE"); n = int(d/.07)
    for i in range(n+1): y = d*i/n; b.l(-.05, y, 0, y); b.l(w, y, w+.05, y)
    return w, d
def mesa(b, n=6, w=None, d=.9):
    lado = (n-2)//2 if n > 4 else n//2; cab = n > 4; w = w or max(1.2, lado*.62+.1); X = .42 if cab else 0; Y = .42
    for i in range(lado):
        x = X+w*(i+.5)/lado; silla(b.at(x-.22, Y+d-.04+.0)); silla(b.at(x+.22, Y+.04, 180))
    if cab: silla(b.at(X+.04, Y+d/2-.22, 90)); silla(b.at(X+w-.04, Y+d/2+.22, 270))
    b.sobre(lambda q: (q.rr(X, Y, w, d, .03), q.rr(X+.03, Y+.03, w-.06, d-.06, .02, "DETALLE")))
    return w+2*X, d+2*Y
def redonda(b, n=4, r=.55):
    R = r+.42
    for i in range(n):
        a = 360*i/n; q = b.at(R, R, a); silla(q.at(-.22, r-.04))
    b.sobre(lambda q: (q.c(R, R, r, "CONTORNO"), q.c(R, R, r-.03)))
    return 2*R, 2*R
def oval(b, w=2.2, d=1.1):
    X, Y = .4, .42; c = b.at(X+w/2, Y+d/2)
    for i in (-.5, 0, .5): 
        y = d/2*math.sqrt(1-(i/(w/2))**2)-.06; silla(c.at(i-.22, y, 0)); silla(c.at(i+.22, -y, 180))
    silla(c.at(-w/2+.05, -.22, 90)); silla(c.at(w/2-.05, .22, 270)); b.sobre(lambda q: (q.e(X+w/2, Y+d/2, w/2, d/2, "CONTORNO"), q.e(X+w/2, Y+d/2, w/2-.04, d/2-.04))); return w+2*X, d+2*Y
def piano(b):
    b.cv([(0, .3), (0, 1.0), (.02, 1.62), (.2, 1.8), (.5, 1.82), (.72, 1.66), (.82, 1.3), (1.05, 1.02), (1.4, .9), (1.47, .6), (1.47, .3)], ly="CONTORNO"); b.r(0, 0, 1.47, .3); b.r(.12, .04, 1.23, .16, "DETALLE")
    for i in range(1, 36): b.l(.12+1.23*i/36, .04, .12+1.23*i/36, .2 if i % 7 in (3, 0) else .12)
    b.r(.35, .42, .77, .03, "DETALLE"); b.rr(.4, -.62, .67, .34, .04); b.rr(.43, -.59, .61, .28, .03, "DETALLE"); return 1.47, 1.82
# --- cocina
def anafe(b): b.rr(0, 0, .6, .5, .03); [(b.c(x, y, r), b.c(x, y, r*.45), b.l(x-r, y, x-r*.45, y), b.l(x+r*.45, y, x+r, y), b.l(x, y-r, x, y-r*.45), b.l(x, y+r*.45, x, y+r)) for x, y, r in ((.15, .36, .08), (.45, .36, .07), (.15, .15, .07), (.45, .15, .09))]; [b.c(.21+.06*i, .03, .012) for i in range(4)]; return .6, .5
def induccion(b): b.rr(0, 0, .6, .5, .02); [(b.c(x, y, r), b.c(x, y, r-.015), b.l(x-.02, y, x+.02, y), b.l(x, y-.02, x, y+.02)) for x, y, r in ((.16, .35, .09), (.44, .36, .085), (.16, .16, .075), (.44, .16, .09))]; b.l(.2, .03, .4, .03); return .6, .5
def bacha(b, dob=True):
    w = .84 if dob else .56; b.rr(0, 0, w, .48, .03)
    for x in ((.03, .43) if dob else (.03,)): q = .38 if dob else .5; b.rr(x, .03, q, .36, .06); b.rr(x+.02, .05, q-.04, .32, .05, "DETALLE"); b.c(x+q/2, .22, .035); b.c(x+q/2, .22, .015)
    b.c(w/2, .43, .025); b.poly([(w/2-.012, .42), (w/2-.012, .2), (w/2+.012, .2), (w/2+.012, .42)]); return w, .48
def heladera(b, w=.75, d=.7): b.rr(0, .05, w, d-.05, .02); b.r(0, 0, w, .05); b.rr(.05, -.035, .03, .035, .005, "DETALLE"); b.l(.04, d-.04, w-.04, .09); b.l(.04, .09, w-.04, d-.04); return w, d
def heladera2(b): b.rr(0, .06, .91, .68, .02); b.r(0, 0, .45, .06); b.r(.46, 0, .45, .06); b.r(.39, -.04, .03, .04, "DETALLE"); b.r(.49, -.04, .03, .04, "DETALLE"); b.l(.455, .06, .455, .74); return .91, .74
def lavav(b): b.r(0, 0, .6, .6, "DETALLE"); b.l(0, .04, .6, .04); b.rr(.08, .1, .44, .42, .03, "OCULTO"); b.tx(.3, .3, .1, "LV"); return .6, .6
def bajo(b, w, d=.6):
    b.r(0, 0, w, d); b.l(0, .03, w, .03); n = max(1, round(w/.6)); b.l(0, d-.35, w, d-.35, "OCULTO"); return w, d
def banqueta(b): b.c(.19, .19, .19, "CONTORNO"); b.c(.19, .19, .15); return .38, .38
def linea(b, w=3.0, hel=True, ind=False):
    h = .75 if hel else 0; bajo(b, w-h)
    L = w-h; bacha(b.at(.12, .07)); (induccion if ind else anafe)(b.at(L-.72, .05))
    if L > 2.2: lavav(b.at(1.0, 0)) if L > 2.6 else None
    if hel: heladera(b.at(L, -.06))
    return w, .64
def cocinaL(b, w=2.8, d=2.2):
    b.poly([(0, 0), (.6, 0), (.6, d-.6), (w, d-.6), (w, d), (0, d)], True, "CONTORNO"); b.poly([(.57, 0), (.57, d-.63), (w, d-.63)]); bacha(b.at(.85, d-.53)); anafe(b.at(.55, .55, 90)); heladera(b.at(w, d-.64)); b.poly([(0, d-.6), (.6, d-.6)], ly="OCULTO"); return w+.75, d
def cocinaU(b, w=2.8, d=2.4):
    b.poly([(0, 0), (.6, 0), (.6, d-.6), (w-.6, d-.6), (w-.6, 0), (w, 0), (w, d), (0, d)], True, "CONTORNO"); b.poly([(.57, 0), (.57, d-.63), (w-.57, d-.63), (w-.57, 0)]); bacha(b.at(w/2-.42, d-.53)); anafe(b.at(.55, .8, 90)); lavav(b.at(w-.6, .62, 0)); return w, d
def isla(b, w=2.2, d=.95, bq=3, pileta=True):
    b.rr(0, .42, w, d, .03); b.l(0, .72, w, .72, "OCULTO"); pileta is None or (bacha if pileta else induccion)(b.at(w/2-.42 if pileta else w/2-.3, .42+d-.08, 0, -1))
    for i in range(bq): banqueta(b.at(w*(i+.5)/bq-.19, 0))
    return w, d+.42
# --- baño
def inodoro(b):
    b.rr(0, .52, .4, .18, .04); b.c(.2, .61, .03); b.cv([(.07, .52), (.03, .34), (.05, .16), (.11, .045), (.2, .0), (.29, .045), (.35, .16), (.37, .34), (.33, .52)], ly="CONTORNO"); b.cv([(.1, .44), (.08, .32), (.1, .18), (.14, .09), (.2, .065), (.26, .09), (.3, .18), (.32, .32), (.3, .44), (.2, .47)], True); return .4, .7
def inodoros(b): b.r(-.06, .52, .5, .1); b.cv([(.02, .52), (.01, .3), (.04, .13), (.1, .035), (.19, .0), (.28, .035), (.34, .13), (.37, .3), (.36, .52)], ly="CONTORNO"); b.cv([(.08, .42), (.07, .28), (.09, .15), (.13, .075), (.19, .055), (.25, .075), (.29, .15), (.31, .28), (.3, .42), (.19, .45)], True); b.rr(.1, .55, .18, .04, .02, "DETALLE"); return .38, .62
def bidet(b): b.cv([(.02, .56), (.01, .34), (.04, .14), (.1, .035), (.19, .0), (.28, .035), (.34, .14), (.37, .34), (.36, .56)], ly="CONTORNO"); b.l(.02, .56, .36, .56, "CONTORNO"); b.cv([(.09, .4), (.07, .26), (.09, .14), (.13, .075), (.19, .055), (.25, .075), (.29, .14), (.31, .26), (.29, .4), (.19, .44)], True); b.c(.19, .5, .025); b.c(.19, .24, .02); return .38, .56
def vanitory(b, w=.9, n=1, d=.5):
    b.rr(0, 0, w, d, .02); b.l(0, .03, w, .03)
    for i in range(n): x = w*(i+.5)/n; b.rr(x-.24, .07, .48, .32, .1); b.rr(x-.21, .1, .42, .26, .08, "DETALLE"); b.c(x, .23, .025); b.c(x, d-.06, .025); b.poly([(x-.012, d-.07), (x-.012, .28), (x+.012, .28), (x+.012, d-.07)])
    return w, d
def lavatorio(b): b.rr(0, 0, .55, .42, .1); b.rr(.06, .05, .43, .26, .1, "DETALLE"); b.c(.275, .17, .02); b.c(.275, .37, .022); b.l(.275, .35, .275, .22); return .55, .42
def banera(b, w=1.7, d=.75): b.r(0, 0, w, d); b.rr(.06, .07, w-.12, d-.14, .26); b.rr(.1, .11, w-.2, d-.22, .22, "DETALLE"); b.c(.28, d/2, .035); b.c(.28, d/2, .015); b.c(.035, d/2-.08, .02); b.c(.035, d/2+.08, .02); return w, d
def exenta(b, w=1.75, d=.82): b.rr(0, 0, w, d, d/2); b.rr(.06, .06, w-.12, d-.12, d/2, "DETALLE"); b.e(w/2, d/2, w/2-.16, d/2-.14); b.c(w/2, d/2, .035); b.c(w/2, d+.1, .03, "CONTORNO"); b.poly([(w/2-.015, d+.08), (w/2-.015, d-.16), (w/2+.015, d-.16), (w/2+.015, d+.08)]); return w, d+.13
def ducha(b, w=.9, d=.9):
    b.r(0, 0, w, d); b.rr(.04, .04, w-.08, d-.08, .04, "DETALLE"); b.r(0, 0, w, .03); b.c(w/2, d/2, .045); b.c(w/2, d/2, .02)
    for x, y in ((.04, .04), (w-.04, .04), (w-.04, d-.04), (.04, d-.04)): b.l(x, y, w/2+(x-w/2)*.12, d/2+(y-d/2)*.12)
    b.rr(w/2-.1, d-.32, .2, .2, .03, "OCULTO"); return w, d
def walkin(b, w=1.4, d=.9): b.r(0, 0, w, d, "DETALLE"); b.r(.0, 0, w*.6, .02); b.rr(w/2-.35, d-.13, .7, .07, .01, "DETALLE"); [b.l(w/2-.33+.033*i, d-.12, w/2-.33+.033*i, d-.07) for i in range(1, 20)]; b.rr(w*.3-.14, d/2-.16, .28, .28, .03, "OCULTO"); [b.l(x*.2, 0, x*.2, d) for x in range(1, int(w/.2)+1) if x*.2 < w-.01]; return w, d
def jacuzzi(b): b.rr(0, 0, 1.8, 1.8, .35); b.rr(.08, .08, 1.64, 1.64, .3, "DETALLE"); b.cv([(.5, .2), (.9, .28), (1.3, .2), (1.55, .45), (1.5, .9), (1.58, 1.35), (1.3, 1.6), (.9, 1.5), (.5, 1.6), (.22, 1.35), (.3, .9), (.22, .45)], True); b.c(.9, .9, .05); [b.c(.9+.55*math.cos(a), .9+.55*math.sin(a), .03) for a in [i*math.pi/4 for i in range(8)]]; return 1.8, 1.8
# --- exterior
def arbol(b, R=1.5, sd=1, tipo=0):
    rnd = random.Random(sd)
    if tipo == 0:
        n = 22; pts = []
        for i in range(n):
            a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n; r = R*rnd.uniform(.9, 1); pts.append((R+R*.86*math.cos(a0), R+R*.86*math.sin(a0))); pts.append((R+r*math.cos((a0+a1)/2), R+r*math.sin((a0+a1)/2)))
        b.cv(pts, True, "CONTORNO", 5)
        def rama(x, y, a, L, k):
            X, Y = x+L*math.cos(a), y+L*math.sin(a); b.l(x, y, X, Y)
            if k: [rama(X, Y, a+t, L*.62, k-1) for t in (-.5-rnd.uniform(0, .2), .08, .55+rnd.uniform(0, .2))]
        for i in range(6): rama(R, R, 2*math.pi*i/6+rnd.uniform(-.2, .2), R*.36, 2)
    elif tipo == 1:
        for i in range(9):
            a = 2*math.pi*i/9+rnd.uniform(-.1, .1); m = R*rnd.uniform(.93, 1); q = b.at(R, R, math.degrees(a)); q.cv([(0, 0), (m*.5, .06*R), (m, 0)], ly="CONTORNO"); 
            for k in range(3, 14): t = k/14; h = .2*R*math.sin(math.pi*t)**.7; q.l(m*t, .05*R*math.sin(math.pi*t), m*(t+.1), h); q.l(m*t, .02*R, m*(t+.1), -h+.05*R)
        b.c(R, R, .07*R, "CONTORNO")
    else:
        b.c(R, R, R, "CONTORNO"); 
        for i in range(72): a = 2*math.pi*i/72; r0 = R*(.12 if i % 4 == 0 else .4 if i % 2 == 0 else .68); b.l(R+r0*math.cos(a), R+r0*math.sin(a), R+R*math.cos(a), R+R*math.sin(a))
        b.c(R, R, .06*R, "CONTORNO")
    return 2*R, 2*R
def auto(b):
    W, L = 1.84, 4.5; b.cv([(.12, .3), (.3, .06), (.92, 0), (1.54, .06), (1.72, .3), (1.8, .9), (1.8, 2.2), (1.81, 3.5), (1.74, 4.2), (1.5, 4.46), (.92, 4.5), (.34, 4.46), (.1, 4.2), (.03, 3.5), (.04, 2.2), (.04, .9)], True, "CONTORNO")
    b.cv([(.2, 1.5), (.55, 1.28), (.92, 1.22), (1.29, 1.28), (1.64, 1.5)], ly="CONTORNO"); b.cv([(.3, 2.0), (.6, 1.88), (.92, 1.85), (1.24, 1.88), (1.54, 2.0)]); b.l(.2, 1.5, .3, 2.0); b.l(1.64, 1.5, 1.54, 2.0)
    b.cv([(.3, 2.0), (.27, 2.7), (.33, 3.45)]); b.cv([(1.54, 2.0), (1.57, 2.7), (1.51, 3.45)]); b.cv([(.33, 3.45), (.92, 3.56), (1.51, 3.45)]); b.cv([(.25, 3.85), (.92, 4.0), (1.59, 3.85)], ly="CONTORNO"); b.l(.33, 3.45, .25, 3.85); b.l(1.51, 3.45, 1.59, 3.85)
    b.cv([(.2, 1.55), (.13, 2.4), (.17, 3.7)]); b.cv([(1.64, 1.55), (1.71, 2.4), (1.67, 3.7)]); b.cv([(.35, .25), (.42, .8), (.4, 1.3)]); b.cv([(1.49, .25), (1.42, .8), (1.44, 1.3)])
    b.cv([(.14, .3), (.3, .16), (.46, .13)]); b.cv([(1.7, .3), (1.54, .16), (1.38, .13)]); b.cv([(.05, 1.5), (-.1, 1.52), (-.1, 1.66), (.05, 1.68)], ly="CONTORNO"); b.cv([(1.79, 1.5), (1.94, 1.52), (1.94, 1.66), (1.79, 1.68)], ly="CONTORNO"); return W, L
def reposera(b): 
    b.rr(0, 0, .7, 1.95, .05); b.l(0, 1.3, .7, 1.3); b.rr(.12, 1.6, .46, .26, .06, "DETALLE")
    for i in range(1, 13): b.l(.06, .1*i, .64, .1*i)
    return .7, 1.95
def sombrilla(b): 
    R = 1.4; P = [(R+R*math.cos(math.pi/8+i*math.pi/4), R+R*math.sin(math.pi/8+i*math.pi/4)) for i in range(8)]; b.poly(P, True, "CONTORNO"); [b.l(R, R, *p) for p in P]; b.c(R, R, .05); b.poly([(R+(p[0]-R)*.93, R+(p[1]-R)*.93) for p in P], True); return 2*R, 2*R
def piscina(b, w=8, d=4):
    b.rr(0, 0, w, d, .25); b.rr(.3, .3, w-.6, d-.6, .12, "CONTORNO"); b.rr(.36, .36, w-.72, d-.72, .1, "DETALLE")
    for i in range(1, 4): b.l(w-.36-.35*i, .36, w-.36-.35*i, d-.36)
    for k in range(5):
        x = .9+1.2*k; y = 1+(k*1.3) % 2; b.cv([(x, y), (x+.25, y+.07), (x+.5, y), (x+.75, y+.07), (x+1, y)])
    n = int(w/.5)
    for i in range(1, n): b.l(w*i/n, 0, w*i/n, .3); b.l(w*i/n, d-.3, w*i/n, d)
    return w, d
def parrilla(b): 
    b.r(0, 0, 2.6, .75); b.r(.15, .1, 1.1, .6); [b.l(.15+1.1*i/18, .1, .15+1.1*i/18, .7) for i in range(1, 18)]; bacha(b.at(1.75, .16), False); b.l(1.4, 0, 1.4, .75); return 2.6, .75
def escaleraC(b, r=1.1):
    b.c(r, r, r, "CONTORNO"); b.c(r, r, .1, "CONTORNO"); n = 16
    for i in range(14): a = 2*math.pi*i/n; b.l(r+.1*math.cos(a), r+.1*math.sin(a), r+r*math.cos(a), r+r*math.sin(a), "DETALLE")
    b.a(r, r, r*.6, 10, 280); a = math.radians(280); x, y = r+.6*r*math.cos(a), r+.6*r*math.sin(a); b.poly([(x-.1, y+.06), (x, y), (x-.1, y-.08)]); return 2*r, 2*r
def reunion(b, n=8):
    w = n/2*.75+.3
    for i in range(n//2): x = .65+w*(i+.5)/(n/2); sillaof(b.at(x-.32, 1.9)); sillaof(b.at(x+.32, .8, 180))
    sillaof(b.at(.7, 1.03, 90)); sillaof(b.at(w+.6, 1.67, 270)); b.sobre(lambda q: (q.rr(.65, .75, w, 1.2, .3), q.rr(.7, .8, w-.1, 1.1, .25, "DETALLE"))); return w+1.3, 2.7
def puesto4(b):
    for mx, my, r in ((0, 0, 0), (1.4, 0, 0), (1.4, 2.4, 180), (2.8, 2.4, 180)): 
        q = b.at(mx, my, r); escritorio(q.at(0, 0), 1.4, .65)
    b.r(0, 1.17, 2.8, .06); return 2.8, 2.4
