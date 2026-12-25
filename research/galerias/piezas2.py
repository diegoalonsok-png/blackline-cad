"""Segunda serie de piezas originales Blackline: estares completos, sofá modular, muebles, placares y baño en vista.
Planta: espalda en y=d, frente hacia y=0. Vistas: piso en y=0. Medidas en metros."""
from piezas import *
# ---------- componentes en planta
def marco(b, x, y, w, h, rot=0): q = b.at(x, y, rot); q.R(-w/2, -h/2, w, h, .004, D_); q.r(-w/2+.02, -h/2+.02, w-.04, h-.04, D_)
def libro(b, x, y, rot=0, a=.2, c=.27): q = b.at(x, y, rot); q.R(-a/2, -c/2, a, c, .004, D_); q.l(-a/2+.02, -c/2, -a/2+.02, c/2)
def vela(b, x, y, r=.05): b.O(x, y, r, D_); b.c(x, y, r*.72); b.c(x, y, r*.16)
def taza(b, x, y, rot=0): b.O(x, y, .062, D_); b.O(x, y, .038, D_); q = b.at(x, y, rot); q.forma(tramo((.036, 0), (.058, 0), .008, .008), D_)
def lampara_p(b, x, y, r=.19): b.O(x, y, r); b.c(x, y, r*.62); b.c(x, y, .02); [b.l(x+.02*cos(a), y+.02*sin(a), x+r*.62*cos(a), y+r*.62*sin(a)) for a in (pi/6, 5*pi/6, 3*pi/2)]
def lampara_brazo(b, x, y, rot=0, L=.85):
    q = b.at(x, y, rot); q.O(0, 0, .13); q.c(0, 0, .11); q.forma(tramo((-.12, 0), (L, 0), .011, .009)); q.O(0, 0, .03, D_); q.O(L*.5, 0, .018, D_); q.B([(L-.02, -.03), (L+.05, -.1), (L+.17, -.095), (L+.2, 0), (L+.17, .095), (L+.05, .1), (L-.02, .03)]); q.cv([(L+.05, -.1), (L+.075, 0), (L+.05, .1)])
def sofa(b, w=2.1, n=3, d=.92, izq=True, der=True, coj=(), r=.05, br=.15, pata=False):
    """Sofá recto por módulos; coj: (x relativo, giro, tamaño)."""
    x0 = br if izq else 0; x1 = w-(br if der else 0); m = (x1-x0)/n; b.R(0, 0, w, d, r)
    for i in range(n): b.R(x0+m*i, 0, m, d-.2, .045)
    b.R(0, d-.22, w, .22, r)
    for i in range(1, n): b.l(x0+m*i, d-.22, x0+m*i, d)
    if izq: b.R(0, 0, br, d, r)
    if der: b.R(w-br, 0, br, d, r)
    for x, a, s in coj: almohadon(b, w*x, d-.33, s, a, s*.72)
def ele(b, W=2.8, D=2.3, d=.95, n=3, m=2, coj=True, chaise=False, sd=1):
    """Esquinero: brazo largo atrás y brazo corto a la derecha."""
    b.forma(unary_union([redondo(0, D-d, W, d, .05), redondo(W-d, 0, d, D, .05)])); p = .2
    for i in range(n): b.R(.15+(W-d-.15)/n*i, D-d, (W-d-.15)/n, d-p, .04)
    b.R(W-d, D-d, d-p, d-p, .04)
    for i in range(m): b.R(W-d, .0+(0 if chaise else .15)+(D-d-(0 if chaise else .15))/m*i, d-p, (D-d-(0 if chaise else .15))/m, .04)
    b.forma(unary_union([redondo(0, D-p, W, p, .05), redondo(W-p, .55 if chaise else 0, p, D-(.55 if chaise else 0), .05)])); b.R(0, D-d, .15, d, .05)
    if not chaise: b.R(W-d, 0, d, .15, .05)
    if coj:
        rnd = random.Random(sd); almohadon(b, .42, D-.33, .46, rnd.uniform(-9, 9), .3); almohadon(b, .42+(W-d)/n*1.1, D-.33, .44, rnd.uniform(-14, 14), .3); almohadon(b, W-.36, D-.36, .46, 45, .32); almohadon(b, W-.34, .75 if chaise else .5, .44, 90+rnd.uniform(-10, 10), .3)
def esq(b, x, y, W, D, lado, **k):
    """Esquinero con su caja en x, y. lado: esquina donde se unen los brazos (a = atrás, f = frente; d = derecha, i = izquierda)."""
    ele({'ad': lambda: b.at(x, y), 'ai': lambda: b.at(x+W, y, 180, -1), 'fd': lambda: b.at(x, y+D, 0, -1), 'fi': lambda: b.at(x+W, y+D, 180)}[lado](), W, D, **k)
def alfombra(b, x, y, w, d, tipo="lisa"):
    g = box(x, y, x+w, y+d); b.R(x, y, w, d, 0, D_)
    if tipo == "lisa": b.r(x+.05, y+.05, w-.1, d-.1, D_)
    elif tipo == "rayas": [b.l(x, y+d*i/int(d/.09), x+w, y+d*i/int(d/.09)) for i in range(1, int(d/.09))]
    elif tipo == "rombos":
        s = .42; 
        def f(q):
            for i in range(-8, int(w/s)+9):
                for o in (0, .035): q.l(x+i*s+o, y, x+i*s+d+o, y+d); q.l(x+i*s+o, y+d, x+i*s+d+o, y)
        b.dentro(g, f)
    elif tipo == "guarda":
        for m in (.07, .11, .3, .34): b.r(x+m, y+m, w-2*m, d-2*m, D_)
        k = int((w-.44)/.16); [b.poly([(x+.22+.16*i, yy), (x+.3+.16*i, yy+.07), (x+.38+.16*i, yy), (x+.3+.16*i, yy-.07)], True) for i in range(k) for yy in (y+.205, y+d-.205)]
        for i in range(int((w-.8)/.3)):
            for j in range(int((d-.8)/.3)): cx, cy = x+.55+.3*i, y+.55+.3*j; b.poly([(cx-.1, cy), (cx, cy+.1), (cx+.1, cy), (cx, cy-.1)], True); b.poly([(cx-.05, cy), (cx, cy+.05), (cx+.05, cy), (cx, cy-.05)], True)
    elif tipo == "flecos": [b.l(xx, y+d*i/int(d/.05), xx+s, y+d*i/int(d/.05)) for i in range(int(d/.05)+1) for xx, s in ((x, -.07), (x+w, .07))]
    elif tipo == "curvas": b.dentro(g, lambda q: [q.cv([(x-.1, y+d*(.1+.17*i)), (x+w*.3, y+d*(.2+.16*i)), (x+w*.62, y+d*(.02+.17*i)), (x+w+.1, y+d*(.16+.17*i))]) for i in range(6)])
def ratona(b, x, y, w, d, r=.02, cosas=1):
    b.R(x, y, w, d, r); b.rr(x+.018, y+.018, w-.036, d-.036, max(0, r-.018), D_)
    if cosas: libro(b, x+w*.3, y+d*.5, 12); vela(b, x+w*.68, y+d*.6); 
    if cosas > 1: taza(b, x+w*.82, y+d*.32, 40)
def redonda(b, x, y, r, cosas=1): 
    b.O(x, y, r); b.c(x, y, r-.018)
    if cosas: vela(b, x+r*.35, y+r*.3, .05); libro(b, x-r*.3, y-r*.1, -20, .17, .23)
def mueble_tv(b, x, y, w=1.9, d=.4, rot=0):
    q = b.at(x, y, rot); q.R(0, 0, w, d); [q.l(w*i/3, 0, w*i/3, .03) for i in (1, 2)]; q.B([(w*.2, d*.5), (w*.5, d*.42), (w*.8, d*.5), (w*.8, d*.58), (w*.5, d*.52), (w*.2, d*.58)]); planta(q, w*.91, d*.5, .13, 7, 1, 5); libro(q, w*.08, d*.5, 90, .16, .22)
def escritorio(b, x, y, rot=0, w=1.3, d=.62):
    q = b.at(x, y, rot); s_oficina(q.at(w*.5, -.14, 180)); q.R(0, 0, w, d, .01); q.R(w*.34, d*.35, .36, .25, .01, D_); q.l(w*.34, d*.35+.04, w*.34+.36, d*.35+.04); q.R(w*.34+.03, d*.35+.07, .3, .14, .004, D_); taza(q, w*.13, d*.4); vela(q, w*.88, d*.7, .07); libro(q, w*.82, d*.3, 8)
def puf(b, x, y, r=.27): b.O(x, y, r); b.c(x, y, r-.03); boton(b, x, y, r*.6)
def butaca_red(b):
    b.B([(-.36, -.3), (-.3, -.38), (0, -.41), (.3, -.38), (.36, -.3), (.34, .12), (0, .2), (-.34, .12)]); g = LineString([(.4*cos(rad(a)), -.02+.36*sin(rad(a))) for a in range(-28, 209, 5)]).buffer(.075, 10); b.forma(g); b.cv([(.4*cos(rad(a)), -.02+.36*sin(rad(a))) for a in range(-20, 201, 20)])
def reposera(b): b.R(-.33, -.72, .66, 1.44, .12); [b.l(-.33, y, .33, y) for y in (-.3, .12, .42)]; almohadon(b, 0, .54, .5, 0, .26)
def comedor(b, x, y, w, d, n, silla=s_tapizada, cab=True, r=.03, rot=0):
    q = b.at(x, y, rot); filas(q, 0, 0, w, d, [w*(i+.5)/n for i in range(n)], silla, cab); q.R(0, 0, w, d, r); q.rr(.02, .02, w-.04, d-.04, max(0, r-.02), D_); flores(q, w/2, d/2, .16)
# ---------- estares completos
def e_comedor_rombos(b):
    comedor(b, 0, .35, .9, 1.9, 0, cab=False)
    for yy in (.3, .95, 1.6): s_barrotes(b.at(-.12, .35+yy, 90)); s_barrotes(b.at(1.02, .35+yy, 270))
    b.R(0, .35, .9, 1.9, .03); b.rr(.02, .37, .86, 1.86, .015, D_); flores(b, .45, 1.3, .17); alfombra(b, 2.1, .0, 2.5, 2.1, "rombos"); esq(b, 1.7, .15, 2.7, 2.6, "ai", d=.92, n=2, m=2); ratona(b, 3.1, .6, .62, .62); puf(b, 4.45, .1, .3); planta(b, 4.8, 2.4, .36, 11, 3, 3)
def e_piel_escritorio(b):
    alf_piel(b.at(1.6, 1.15, 8)); sofa(b.at(.95, .55, 90), 1.9, 2, .92, coj=((.25, 12, .42), (.72, -10, .42))); redonda(b, 1.5, .75, .24); pala(b.at(2.35, .55, 24)); escritorio(b, 3.65, .7, 90, 1.4, .6); planta(b, .45, .12, .27, 9, 2, 7); b.R(1.1, 2.62, .95, .3, .01); libros(b, 1.13, 2.64, .9, .24, 8)
def e_rayada(b):
    alfombra(b, .55, .2, 2.3, 1.9, "rayas"); sofa(b.at(0, 1.75), 2.2, 2, .95, coj=((.22, -12, .5), (.72, 10, .5))); q = b.at(1.35, 1.2); q.E(0, 0, .62, .24); q.e(0, 0, .6, .22); libro(q, -.25, 0, 70); vela(q, .3, .02); redonda(b, 2.65, 2.2, .3); redonda(b, 1.95, .55, .3); butaca_almohadon(b.at(.12, .72, 118)); reposera(b.at(3.35, 1.55, 318)); lampara_brazo(b, .5, .05, 65, .7)
def e_u_grande(b):
    b.R(.65, 0, 2.7, 2.6, 0, D_); b.r(.75, .1, 2.5, 2.4, D_); sofa(b.at(.92, .3, 90), 1.95, 2, .92, coj=((.3, -8, .42),)); ele(b.at(1.0, .55), 2.8, 2.45, .95, 2, 2, sd=4); b.PG([(1.35, .85), (2.5, .98), (2.42, 1.62), (1.3, 1.5)]); libro(b, 1.75, 1.2, 10); vela(b, 2.1, 1.32); [puf(b, 2.95+.3*i, .02-.22*i, .19) for i in range(3)]
def e_ele_redonda(b): esq(b, 0, .3, 2.1, 2.5, 'ai', d=.92, n=1, m=2, sd=2); redonda(b, 1.65, 1.2, .46); vela(b, 1.5, 1.4, .09); butaca_almohadon(b.at(1.55, .05, 160)); puf(b, .55, -.05, .25)
def e_guarda(b):
    alfombra(b, .55, .05, 2.5, 1.7, "guarda"); ele(b.at(.35, 0), 3.2, 2.55, .95, 2, 2, sd=6); redonda(b, 1.35, .95, .38); mueble_tv(b, .75, 2.62, 2.1, .3); pala(b.at(.05, .0, 140)); puf(b, .75, .42, .24)
def e_diagonal(b):
    q = b.at(1.05, 1.35, -14); q.R(0, 0, 2.1, 1.5, 0, D_); q.r(.07, .07, 1.96, 1.36, D_); esq(b, 0, 0, 2.2, 2.6, 'fi', n=1, m=2, sd=9); q = b.at(1.75, 1.35, 28); ratona(q, 0, 0, 1.0, .42, .01, 1); escritorio(b, 2.0, 3.15, 8, 1.2, .55); planta(b, .75, 3.2, .32, 11, 3, 4); planta(b, 1.3, 3.3, .24, 9, 2, 6)
def e_ele_butacas(b): ele(b, 2.35, 2.35, .92, 2, 2, sd=3); ratona(b, .15, .55, 1.0, .5, .01, 2); butaca_red(b.at(.1, -.45, 180)); butaca_red(b.at(1.15, -.45, 180))
def e_lineal(b): sofa(b.at(.45, 1.25), 2.75, 3, .92, coj=((.14, 10, .46), (.5, -12, .46), (.8, 8, .44))); lampara_brazo(b, .15, 1.7, 0, .5); ratona(b, 1.35, .35, 1.2, .5, .01, 2); butaca_red(b.at(.3, .65, 90)); butaca_red(b.at(.3, -.4, 90))
def e_barra_largo(b):
    b.R(.55, 2.75, 2.5, .62, .02); b.r(.6, 2.95, 1.1, .1, D_); b.r(1.85, 2.95, 1.1, .1, D_); [banqueta(b, .86+.47*i, 2.52) for i in range(5)]
    for i in range(5): b.R(.62+.48*i, 3.35, .44, .42, .08)
    esq(b, .1, 0, 3.1, 1.9, 'fd', n=4, m=1, sd=5); redonda(b, 3.5, 1.5, .22); ratona(b, .75, 1.2, 1.0, .42, .01, 1); planta(b, .15, 2.35, .36, 12, 3, 9)
def e_sala_tres(b):
    sofa(b.at(.75, 2.75), 2.0, 2, .92, coj=((.2, 9, .46), (.76, -9, .46))); sofa(b.at(3.6, 2.45, 270), 2.1, 3, .92, coj=((.25, 8, .42), (.6, -11, .42), (.82, 7, .4))); ratona(b, 1.35, .95, 1.25, .8, .01, 2); b.l(1.975, .95, 1.975, 1.75); puf(b, .95, 1.9, .24); puf(b, 2.05, .05, .24); mueble_tv(b, .35, 1.1, 1.9, .34, 90); pala(b.at(.65, .3, 145)); pala(b.at(2.7, .05, 198)); redonda(b, 3.95, 3.35, .2, 0); redonda(b, 4.2, 3.0, .14, 0)
def e_dos_usos(b):
    butaca_almohadon(b.at(.55, 3.35, 18)); redonda(b, 1.3, 3.2, .2, 0); redonda(b, 1.35, 1.95, .34); puf(b, 1.75, 1.7, .2); ele(b.at(1.9, 1.35, 0), 1.7, 2.1, .95, 1, 1, chaise=False, sd=8); mueble_tv(b, .32, 1.1, 1.6, .32, 90)
    for a in (0, 90, 180, 270): s_casco(b.at(1.45, .1).at(0, 0, a).at(0, .62))
    b.O(1.45, .1, .5); b.c(1.45, .1, .48); flores(b, 1.45, .1, .17); planta(b, .15, .65, .3, 10, 2, 12); planta(b, 2.75, .75, .3, 12, 3, 13)
def e_enfrentados(b):
    sofa(b.at(1.0, 2.55), 1.35, 2, .85, coj=((.25, 9, .4), (.75, -7, .4))); sofa(b.at(1.55+.45, .85, 180), 2.0, 3, .85, coj=((.2, 7, .42), (.55, -9, .42), (.82, 9, .4))); sofa(b.at(3.35, 2.3, 270), 2.0, 3, .85, coj=((.3, 6, .4), (.7, -10, .4))); ratona(b, 1.05, 1.2, .32, .95, .01, 0); ratona(b, 1.42, 1.3, .32, .95, .01, 1); q = b.at(.2, 1.35, 100); butaca_red(q); planta(b, 3.0, 3.05, .3, 11, 3, 15); planta(b, .25, 2.15, .28, 9, 2, 16); redonda(b, 3.0, .35, .2, 0)
def e_ele_puf(b): esq(b, 0, 0, 3.0, 2.2, 'fi', n=2, m=1, sd=11); redonda(b, 1.7, 1.75, .42); puf(b, 1.32, 2.0, .2); tina(b.at(2.75, 2.1, 318)); puf(b, 3.2, 1.45, .18); planta(b, .4, 2.6, .34, 12, 3, 17); lampara_brazo(b, 3.25, .75, 250, .35)
def e_chaise_butacas(b): sofa(b.at(3.5, .92, 180), 2.75, 4, .92, coj=((.15, 6, .42), (.8, -10, .44))); b.R(3.5, 0, .95, 1.35, .06); almohadon(b, 4.1, .4, .46, 78, .32); redonda(b, 2.0, 1.7, .42); puf(b, 1.65, 1.85, .19); butaca_red(b.at(.35, 2.4, 90)); butaca_red(b.at(.35, 1.4, 90))
def e_curvas(b):
    alfombra(b, .85, .25, 3.2, 1.75, "curvas"); q = b.at(4.4, 0); sofa(b.at(4.6, 2.1, 270), 2.1, 2, .95, coj=((.25, 12, .46), (.7, -8, .46))) ; sofa(b.at(3.75, .85, 180), 2.2, 2, .9, coj=((.25, 9, .42), (.75, -9, .42))); ratona(b, 1.5, 1.35, 1.35, .26, .01, 0); ratona(b, 1.7, .98, 1.35, .32, .01, 2); vela(b, 1.8, 1.48, .06); butaca_red(b.at(.4, 2.05, 90)); butaca_red(b.at(.4, .6, 90)); redonda(b, .4, 1.32, .2, 0); redonda(b, 4.2, .1, .2, 0); lampara_brazo(b, .85, -.05, 20, .4)
def e_reposera(b): q = b.at(.55, 1.35); q.R(0, 0, 2.1, .72, .04); q.R(0, .5, 2.1, .22, .05); q.R(0, 0, .42, .7, .02, D_); libro(q, .2, .3, 10); manta(q, 1.35, .28, .62, .5, 8); almohadon(q, 1.85, .35, .42, 92, .3); b.B([(.85, .2), (1.35, .1), (1.95, .28), (2.02, .7), (1.6, .82), (1.05, .74), (.8, .5)]); libro(b, 1.35, .45, 30); vela(b, 1.7, .5); redonda(b, 2.25, .1, .2, 0); butaca_red(b.at(3.3, 1.05, 270)); butaca_red(b.at(3.3, 0, 270)); redonda(b, 3.25, 1.8, .2, 0)
def e_oval_ele(b):
    q = b.at(.2, 2.85); 
    for x in (.42, 1.0, 1.58): s_casco(q.at(x, 1.0)); s_casco(q.at(x, -.12, 180))
    q.R(0, 0, 2.0, .88, .43); q.rr(.02, .02, 1.96, .84, .41, D_); [plato(q, x, y, r, .1, False) for x, y, r in ((.45, .2, 0), (1.55, .2, 0), (.45, .68, 180), (1.55, .68, 180))]; flores(q, 1.0, .44, .13)
    esq(b, 0, 0, 2.4, 2.15, 'fd', n=1, m=1, sd=14); b.E(.75, 1.5, .24, .5); b.e(.75, 1.5, .22, .48); vela(b, .75, 1.5, .08); puf(b, .1, 2.2, .28)
def e_comedor_oval(b):
    comedor(b, 0, .55, .95, 2.0, 0, cab=False); 
    for y in (.4, 1.0, 1.6): s_barrotes(b.at(-.14, .55+y, 90)); s_barrotes(b.at(1.09, .55+y, 270))
    s_barrotes(b.at(.475, 2.69, 0)); s_barrotes(b.at(.475, .41, 180)); b.R(0, .55, .95, 2.0, .3); b.rr(.02, .57, .91, 1.96, .28, D_); flores(b, .475, 1.55, .17); esq(b, 1.65, 0, 2.5, 2.1, 'fd', d=.92, n=2, m=1, sd=15); mueble_tv(b, 2.0, 3.1, 2.1, .34); butaca_almohadon(b.at(1.35, 3.25, 50)); g = b.B([(1.6, 1.55), (1.95, 1.2), (2.55, 1.25), (2.75, 1.7), (2.4, 2.15), (1.85, 2.1)]); libro(b, 2.15, 1.65, 15); vela(b, 2.4, 1.8)
def e_dos_sofas(b): sofa(b.at(.75, 2.35), 1.9, 2, .9, coj=((.2, -10, .46), (.7, 8, .44))); sofa(b.at(.9, .3, 90), 1.95, 2, .9, coj=((.25, 8, .44), (.75, -9, .44))); redonda(b, .35, 2.75, .22, 0); vela(b, .35, 2.75, .08); g = b.O(2.0, 1.55, .36); b.dentro(g, lambda q: [q.cv([(1.6, 1.2+.09*i), (1.9, 1.27+.09*i), (2.15, 1.17+.09*i), (2.42, 1.26+.09*i)]) for i in range(8)]); b.B([(1.2, .75), (1.55, .55), (1.9, .7), (1.85, 1.1), (1.5, 1.25), (1.2, 1.1)]); libro(b, 1.5, .9, 20); butaca_almohadon(b.at(1.2, -.05, 165)); redonda(b, .4, .0, .16, 0)
def e_ele_planta(b):
    esq(b, 0, 0, 2.6, 2.5, 'ai', n=2, m=2, sd=18); redonda(b, 2.95, 2.25, .22, 0); vela(b, 2.95, 2.25, .06); q = b.at(1.35, .25); q.R(0, 0, 1.15, .98, 0); q.r(.05, .05, 1.05, .88, D_); q.r(.18, .18, .79, .62, D_); planta(q, .575, .49, .27, 11, 3, 19); planta(b, .45, -.5, .42, 13, 3, 20); butaca_red(b.at(1.4, -.6, 180)); butaca_red(b.at(2.9, -.6, 180)); redonda(b, 2.15, -.55, .2, 0); vela(b, 2.15, -.55, .06); planta(b, 4.0, 2.5, .4, 12, 3, 21); reposera(b.at(3.95, 1.55, 78)); escritorio(b, 4.6, -.75, 90, 1.25, .6)
# ---------- sofá modular en tres proyecciones
def modular_pl(b):
    b.R(0, 0, 1.33, 1.57, .05); b.R(1.34, .57, 1.61, 1.0, .05); b.forma(unary_union([redondo(0, 1.39, 1.335, .18, .05), redondo(0, .57, .17, 1.0, .05)])); b.forma(unary_union([redondo(1.335, 1.39, 1.615, .18, .05), redondo(2.78, .57, .17, 1.0, .05)])); b.l(0, 1.57, .17, 1.39); b.l(2.95, 1.57, 2.78, 1.39)
    b.cv([(.2, .04), (.66, .055), (1.3, .04)]); b.cv([(1.37, .62), (2.0, .61), (2.76, .62)])
    for x, y, a, s, h in ((.55, 1.22, -3, .7, .3), (1.3, 1.23, 4, .6, .3), (.2, .92, 82, .6, .3), (2.35, 1.24, -2, .74, .3), (2.72, .95, 97, .58, .28), (2.32, 1.03, -26, .5, .28), (.95, 1.02, 7, .5, .26)): almohadon(b, x, y, s, a, h)
def modular_fre(b):
    [b.PG([(x, 0), (x+.02, 0), (x+.02, .11), (x+.13*k, .125), (x+.13*k, .14), (x, .14)]) for x, k in ((.03, 1), (1.36, 1))]; [b.PG([(x, 0), (x-.02, 0), (x-.02, .11), (x-.13, .125), (x-.13, .14), (x, .14)]) for x in (1.33, 2.92)]
    b.R(.02, .14, 1.32, .14, .012); b.R(1.35, .14, 1.58, .14, .012); b.R(.1, .3, 2.75, .36, .03)
    for x, w, h, a in ((.5, .62, .4, 3), (1.25, .62, .38, -3), (2.35, .72, .42, 2), (.92, .5, .34, -5), (2.42, .5, .34, 5)): almohadon(b, x, .44+h/2, w, a, h)
    b.R(.02, .28, 1.32, .15, .05); b.R(1.35, .28, 1.45, .15, .05); [b.cv([(x, .345), (x+w/2, .34), (x+w, .345)]) for x, w in ((.05, 1.26), (1.38, 1.39))]; b.R(0, .14, .16, .52, .05); b.R(2.79, .14, .16, .52, .05); almohadon(b, .2, .66, .4, 70, .26); almohadon(b, 2.76, .68, .38, 112, .26)
def modular_lat(b):
    [b.PG([(x, 0), (x+.02, 0), (x+.02, .11), (x+.11, .125), (x+.11, .14), (x, .14)]) for x in (.03, .84)]; b.PG([(1.54, 0), (1.52, 0), (1.52, .11), (1.41, .125), (1.41, .14), (1.54, .14)]); almohadon(b, .34, .74, .38, 60, .24); almohadon(b, .68, .73, .5, -4, .3); b.R(.98, .26, .59, .16, .05); b.R(.0, .14, 1.57, .13, .02); b.R(0, .14, 1.0, .51, .05); b.cv([(1.0, .33), (1.25, .325), (1.55, .33)])
# ---------- muebles sueltos en planta
def silla_curva(b): b.B([(-.24, -.2), (0, -.26), (.24, -.2), (.25, .05), (.2, .2), (-.2, .2), (-.25, .05)]); b.cv([(-.225, .06), (0, .04), (.225, .06)]); [b.forma(tramo((k*.2, .17), (k*.27, .25), .012, .01)) for k in (-1, 1)]
def silla_barril(b): [b.R(k*.27-.02, -.05, .04, .12, .015) for k in (-1, 1)]; b.B([(-.22, -.24), (.22, -.24), (.23, .05), (-.23, .05)]); g = LineString([(.25*cos(rad(a)), .02+.24*sin(rad(a))) for a in range(-8, 189, 6)]).buffer(.03, 8); b.forma(g)
def taburete3(b):
    for a in (20, 110, 200, 290): q = b.at(0, 0, a+20); q.forma(tramo((.17, 0), (.29, 0), .014, .012)); q.l(.2, .0, .27, .0)
    b.O(0, 0, .21); b.c(0, 0, .195)
def par_butacas(b): pala(b.at(0, 0, 150)); pala(b.at(1.15, .02, 208))
def sofa_manta(b): sofa(b, 2.45, 2, .92, coj=((.14, 14, .46), (.4, -8, .46), (.62, 6, .44), (.86, -12, .46)), br=.18); manta(b, .72, .22, .42, .52, 8)
def sofa_simple(b): b.R(0, 0, 1.8, .85, .06); [b.R(.01+.9*i, 0, .88, .66, .06) for i in range(2)]; b.R(0, .62, 1.8, .23, .06); b.cv([(.03, .8), (.9, .81), (1.77, .8)])
def mesa_dos(b):
    b.R(0, 0, 1.6, .65, .005); [(b.at(x, .325).R(-.15, -.15, .3, .3, .06, D_), plato(b, x, .325, 90 if x < .8 else 270, .11)) for x in (.24, 1.36)]; vela(b, .8, .325, .1); vela(b, .8, .13, .04); vela(b, .8, .52, .04); taza(b, .5, .16); taza(b, 1.12, .48)
def fuente(b, x, y, w=.34, d=.14, rot=0): q = b.at(x, y, rot); q.R(-w/2, -d/2, w, d, .03, D_); q.rr(-w/2+.025, -d/2+.02, w-.05, d-.04, .02, D_)
def mesa_cuatro(b):
    b.R(0, 0, 2.1, .98, .005); [plato(b, x, y, r, .12) for x, y, r in ((.55, .18, 0), (1.55, .18, 0), (.55, .8, 180), (1.55, .8, 180))]; fuente(b, .85, .5, .3, .13, 8); b.E(1.3, .5, .15, .075, D_); b.e(1.3, .5, .12, .05); vela(b, .5, .49, .05); vela(b, 1.05, .47, .035); taza(b, .22, .2, 40); taza(b, .22, .8, 80); taza(b, 1.9, .2, 200); fuente(b, 1.86, .5, .13, .13, 5); fuente(b, .25, .5, .16, .1, 18)
def mesa_banquete(b):
    b.R(0, 0, 2.4, 1.35, .01); b.r(.03, .03, 2.34, 1.29, D_)
    for x in (.68, 1.72):
        for y, r in ((.23, 0), (1.12, 180)): b.R(x-.27, y-.16, .54, .32, .14, D_); plato(b, x, y, r, .11)
    fuente(b, 1.05, .78, .36, .14); fuente(b, 1.35, .7, .14, .22); b.E(.6, .62, .17, .08, D_); b.E(2.17, .68, .09, .15, D_); b.e(2.17, .68, .065, .12); vela(b, 1.22, .46, .09); vela(b, .92, .6, .055); fuente(b, 1.75, .66, .26, .2); [taza(b, x, y, a) for x, y, a in ((.28, .3, 30), (.28, 1.05, 80), (2.1, .3, 150), (2.1, 1.08, 210), (1.2, 1.1, 0))]
def auxiliar_libros(b): b.O(0, 0, .36); b.c(0, 0, .345); libro(b, -.2, .02, 0, .08, .28); libro(b, .13, .05, 48, .22, .26)
def auxiliar_cafe(b): b.O(0, 0, .24); b.c(0, 0, .225); taza(b, .09, .06, 30); b.R(-.14, -.13, .13, .14, .01, D_); b.c(-.1, -.09, .02); b.c(-.05, -.04, .02)
def lampara_art(b): lampara_brazo(b, 0, 0, -78, .7)
def lampara_tri(b):
    for a in (15, 135, 255): q = b.at(0, 0, a); q.R(.08, -.025, .16, .05, .01); q.R(.2, -.035, .05, .07, .01, D_)
    b.B([(.13*cos(rad(a)), .13*sin(rad(a))) for a in range(15, 375, 60)]); b.c(0, 0, .04)
def escritorio_lampara(b):
    [b.PG([(x, y), (x+k*.05, y+j*.06), (x+k*.05, y+j*.12), (x, y+j*.1)]) for x, k in ((0, -1), (1.6, 1)) for y, j in ((0.02, 0), (.55, 1)) if j] ; b.R(0, 0, 1.6, .75, .01); b.R(.65, .4, .62, .27, .005, D_); q = b.at(1.0, .32, 26); q.R(0, 0, .52, .03, .003, D_); vela(b, .5, .62, .04); lampara_brazo(b, .3, .24, 6, .22)
def revistero(b): b.R(0, 0, .8, .36, .005); b.r(.02, .02, .76, .32, D_); [b.R(.34+.045*i, .05, .035, .26, .003, D_) for i in range(6)]; b.R(.63, .05, .12, .26, .003, D_); vela(b, .2, .18, .05); b.l(.1, .12, .3, .24)
def planta_aspa(b): planta(b, 0, 0, .34, 6, 1, 23); b.O(0, 0, .1); b.c(0, 0, .085); b.c(0, 0, .03)
def aparador_marcos(b): b.R(0, 0, 1.65, .4, .005); marco(b, .16, .27, .24, .05, 32); marco(b, .4, .27, .18, .05, 12); marco(b, 1.36, .28, .32, .07, 0)
def cuenco(b):
    b.O(0, 0, .15); b.c(0, 0, .135); [b.B([(x-.07, y), (x-.02, y+.022), (x+.06, y+.012), (x+.02, y-.02)], D_) for x, y in ((-.02, .05), (.02, .0), (-.03, -.05), (.04, .08))]; [b.O(.165*cos(a), .165*sin(a), .012, D_) for a in (0, pi/2, pi, 3*pi/2)]
def lateral_cuad(b): b.R(0, 0, .52, .54, .005); b.O(.19, .13, .07, D_); b.O(.34, .08, .045, D_)
def consola_lampara(b): b.R(0, 0, 1.2, .3, .005); vela(b, .15, .14, .09); marco(b, .48, .25, .3, .06); marco(b, .77, .265, .18, .04); marco(b, 1.0, .17, .16, .05, -30); [b.R(x, y, .015, .05, .003, D_) for x in (.1, 1.08) for y in (-.05, .3)]
def lateral_adornos(b): b.R(0, 0, .48, .46, .01); vela(b, .24, .33, .09); vela(b, .33, .17, .1); vela(b, .13, .2, .05); b.R(.22, -.025, .04, .025, .004, D_)
def butaca_manta(b): b.R(0, 0, .82, .76, .03); b.R(0, .58, .82, .18, .04); b.R(-.04, .0, .08, .7, .02); b.R(.78, .0, .08, .7, .02); almohadon(b, .38, .5, .56, -4, .24); manta(b, .66, .16, .5, .62, 24)
def valija(b): b.R(0, 0, .42, .55, .03); [(b.R(x, y, .06, .06, .02, D_)) for x in (0, .36) for y in (0, .49)]; b.forma(suave([(.13, .55), (.15, .58), (.27, .58), (.29, .55), (.26, .565), (.16, .565)]))
def tocadiscos(b): b.R(0, 0, .82, .48, .01); b.r(.02, .02, .78, .44, D_); [b.R(x, -.03, .1, .03, .01, D_) for x in (.16, .56)]; b.O(.36, .25, .17, D_); b.c(.36, .25, .06); b.c(.36, .25, .01); q = b.at(.66, .4, 235); q.O(0, 0, .03, D_); q.R(0, -.006, .26, .012, .004, D_); b.O(.7, .1, .03, D_)
def aparador_objetos(b): b.R(0, 0, 1.65, .46, .005); q = b.at(.18, .25); q.R(-.09, -.09, .18, .18, .005, D_); q.O(0, 0, .06, D_); [q.l(0, 0, .06*cos(a), .06*sin(a)) for a in (.5, 2.6, 4.7)]; [b.R(.68+.03*i, .23-(.05+.03*(2-abs(2-i))), .022, 2*(.05+.03*(2-abs(2-i))), .003, D_) for i in range(5)]; fuente(b, 1.33, .2, .26, .16)
def mesa_maquina(b): b.R(0, 0, .65, .4, .005); vela(b, .08, .32, .05); q = b.at(.33, .2); q.R(-.13, -.08, .3, .17, .01, D_); [q.c(-.09+.035*i, -.05+.035*j, .01) for i in range(7) for j in range(2)]
def mesa_triangular(b): b.PG([(0, 0), (.62, 0), (.31, .52)]); flores(b, .31, .17, .1); [b.O(x, .0, .02, D_) for x in (.02, .6)]
def lampara_globo(b): b.O(0, 0, .14); b.c(0, 0, .12); b.O(0, -.18, .045, D_); b.forma(tramo((0, -.14), (0, .2), .009, .009)); b.R(-.03, .18, .06, .05, .01, D_)
def cama_manta_pie(b, w=1.6, d=2.05):
    b.R(-.05, d-.03, w+.1, .06, .01); b.R(0, 0, w, d-.02, .03); [almohadon(b, x, d-.2, .66, 0, .3) for x in (.42, w-.42)]; g = b.B([(-.06, d-.5), (w*.5, d-.47), (w+.06, d-.5), (w+.08, .3), (w+.14, .0), (w*.7, -.08), (w*.35, -.03), (-.12, -.06), (-.08, .4)]); b.dentro(g, lambda q: (q.cv([(-.1, d-.92), (w*.5, d-.9), (w+.1, d-.93)]), q.cv([(w*.52, -.05), (w*.6, .4), (w*.72, .72), (w*1.1, .5)]), q.cv([(w*.72, .7), (w*.8, .3), (w*.76, -.05)]), q.cv([(w*.86, .6), (w*.95, .2), (w*.92, -.05)])))
def cama_tres_almohadas(b, w=1.6, d=2.0):
    b.R(-.03, d-.03, w+.06, .05, .01); b.R(0, 0, w, d-.02, .03); almohadon(b, .42, d-.2, .72, 8, .36); almohadon(b, w-.42, d-.2, .7, -9, .36); almohadon(b, w*.52, d-.37, .5, 2, .22); b.B([(-.08, d-.44), (w*.5, d-.42), (w+.08, d-.45), (w+.1, d-.8), (w*.5, d-.82), (-.1, d-.79)]); b.B([(-.07, d-.8), (w*.5, d-.83), (w+.07, d-.8), (w+.05, .5), (w+.09, .02), (w*.6, -.03), (w*.2, .01), (-.09, -.0), (-.05, .5)])
def divan(b, w=2.2, d=.9):
    b.R(0, 0, w, d, .01); b.r(.06, .05, w-.12, d-.11, D_); [b.R(.03+.73*i, -.025, .69, .025, 0, D_) for i in range(3)]; [b.R(.36+.73*i, -.045, .04, .02, .004, D_) for i in range(3)]; almohadon(b, .3, .34, .5, 28, .36); almohadon(b, .32, .62, .46, -22, .32); almohadon(b, .72, .52, .52, 24, .4)
def nido_deshecho(b, w=2.1, d=.95):
    b.R(0, 0, w, d, .01); b.r(.04, .04, w-.08, d-.08, D_); [b.R(x, y, .06, .035, .005, D_) for x in (.4, 1.6) for y in (-.035, d)]; almohadon(b, 1.82, .76, .42, 0, .24); almohadon(b, .3, .4, .52, 80, .4); g = b.B([(.34, .92), (.95, .84), (1.6, .74), (1.98, .5), (2.0, .1), (1.7, -.05), (1.1, -.08), (.6, -.07), (.5, .05), (.62, .5)]); b.dentro(g, lambda q: (q.cv([(.55, .7), (.9, .4), (1.05, .05)]), q.cv([(1.2, .75), (1.5, .5), (1.8, .4)]), q.cv([(.8, .82), (1.1, .6), (1.3, .2)])))
def ventilador(b): [b.at(0, 0, a).R(.06, -.055, .5, .11, .02) for a in (45, 135, 225, 315)]; b.O(0, 0, .08); b.c(0, 0, .04)
def consola_adornos(b): b.R(0, 0, 1.8, .42, .005); marco(b, .25, .32, .17, .05); marco(b, .1, .2, .1, .05, 40); [(b.O(x, y, .05, D_), [b.l(x, y, x+.035*cos(t), y+.035*sin(t)) for t in (0, 2.1, 4.2)]) for x, y in ((.5, .2), (.62, .18), (.74, .17))]; b.E(.95, .28, .08, .035, D_); b.O(1.5, .2, .13, D_); b.c(1.5, .2, .06); [b.l(1.5, .2, 1.5+.06*cos(t), .2+.06*sin(t)) for t in (pi/2, 7*pi/6, 11*pi/6)]
def bacha_auxiliar(b): b.R(0, 0, .92, .36, .01); b.r(.02, .02, .88, .32, D_); b.l(.42, .02, .42, .34); b.rr(.06, .05, .32, .26, .08, D_); b.R(.46, .19, .1, .12, .005, D_); b.R(.59, .1, .18, .2, .015, D_); b.l(.8, .02, .8, .34)
def brasero(b): b.R(-.16, -.16, .32, .32, .05); b.rr(-.13, -.13, .26, .26, .04, D_); b.O(0, 0, .1, D_); b.c(0, 0, .07); [b.l(.03*cos(a), .03*sin(a), .15*cos(a), .15*sin(a)) for a in (pi/4, 3*pi/4, 5*pi/4, 7*pi/4)]
def biombo(b):
    P = [(0, 0), (.52, .0), (.98, .26), (1.42, .0)]
    for p, q in zip(P, P[1:]): L = math.dist(p, q); a = math.degrees(math.atan2(q[1]-p[1], q[0]-p[0])); b.at(*p, a).R(.01, -.012, L-.02, .024, .004)
def silla_listones(b): b.R(0, 0, .6, .72, .01); [b.l(0, .06*i, .6, .06*i) for i in range(1, 6)]; [b.l(0, .42+.06*i, .6, .42+.06*i) for i in range(5)]; b.R(-.03, .34, .66, .05, .01); [b.R(x, y, .03, .05, .005, D_) for x in (-.03, .6) for y in (.05, .62)]
def mesa_trabajo(b): b.R(0, 0, 1.45, .72, .005); marco(b, .36, .63, .27, .08, 18); b.R(.56, .64, .34, .03, .003, D_); [b.R(x, -.02, .14, .02, .004, D_) for x in (.32, .98)]
def zapatos(b, x, y, rot=0, s=1):
    for k in (-1, 1): q = b.at(x+k*.055*s, y, rot+k*4); q.B([(-.04*s, -.13*s), (0, -.15*s), (.04*s, -.13*s), (.03*s, 0), (.042*s, .09*s), (0, .14*s), (-.042*s, .09*s), (-.03*s, 0)], D_); q.e(0, -.08*s, .022*s, .04*s)
def percha(b, x, y, L=.46, t=.045, rot=0): q = b.at(x, y, rot); q.forma(suave([(-t/2, -L/2), (t/2, -L/2), (t*.36, 0), (t/2, L/2), (-t/2, L/2), (-t*.36, 0)]), D_)
def camisa(b, x, y, rot=0): q = b.at(x, y, rot); q.B([(-.14, -.16), (.14, -.16), (.15, .1), (.06, .16), (-.06, .16), (-.15, .1)], D_); q.poly([(-.05, .15), (0, .08), (.05, .15)], False); q.l(0, .08, 0, -.05)
def bolso(b, x, y, rot=0): q = b.at(x, y, rot); q.R(-.22, -.13, .44, .26, .1, D_); q.rr(-.17, -.1, .3, .2, .08, D_); q.R(.22, -.05, .03, .1, .01, D_)
def placard(b, w, d, div, cont):
    b.r(0, 0, w, d); b.r(.02, .02, w-.04, d-.04, D_)
    for x in div: b.R(x-.01, .02, .02, d-.04, 0, C)
    for f in cont: f(b)
def barral(x0, x1, d, n, sd=1):
    def f(b):
        rnd = random.Random(sd); b.l(x0, d*.52, x1, d*.52); b.l(x0, d*.52+.018, x1, d*.52+.018); [percha(b, x0+.08+(x1-x0-.16)*(i+.5)/n, d*.53, d*.72, .045, rnd.uniform(-7, 7)) for i in range(n)]
    return f
def placard_a(b): placard(b, 1.95, .56, (.97,), [barral(1.2, 1.93, .56, 6, 2), lambda q: bolso(q, .62, .34), lambda q: zapatos(q, .14, .17), lambda q: q.R(.06, .33, .18, .12, .02, D_)])
def placard_b(b): placard(b, .7, .5, (), [barral(.3, .68, .5, 5, 3), lambda q: (zapatos(q, .14, .14, 0, .75), zapatos(q, .14, .36, 0, .75))])
def placard_c(b): placard(b, 1.5, .5, (.76,), [barral(.42, .75, .5, 4, 4), lambda q: (q.R(.05, .06, .18, .16, .01, D_), zapatos(q, .32, .14, 0, .8), camisa(q, .96, .24), camisa(q, 1.3, .24))])
def placard_d(b): placard(b, 1.35, .42, (.68,), [lambda q: (camisa(q, .2, .2), camisa(q, .5, .2), zapatos(q, .82, .15, 0, .85), zapatos(q, 1.0, .17, 0, .85), q.R(1.1, .33, .2, .04, .015, D_))])
def placard_e(b): placard(b, 2.95, .62, (.98, 1.96), [barral(.02, .96, .62, 5, 5), barral(1.0, 1.55, .62, 5, 6), lambda q: (q.R(1.62, .32, .28, .24, .01, D_), q.r(1.65, .35, .22, .18, D_), bolso(q, 2.7, .42), zapatos(q, 2.12, .16), zapatos(q, 2.34, .17), q.E(2.14, .46, .09, .035, D_), q.E(2.36, .46, .09, .035, D_))])
