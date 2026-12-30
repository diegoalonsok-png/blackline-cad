"""Ambientes propios de Blackline: baños, suites y vestidores, con medidas interiores. Uso: python3 scripts/ambientes.py [id…]"""
import sys, os, json
sys.path.insert(0,os.path.dirname(__file__)); from ambientes_kit import Room
OUT=os.path.join(os.path.dirname(__file__),'..','assets','ambientes','v1'); os.makedirs(OUT,exist_ok=True); L=[]
def room(id,es,en,cat,W,D,t=.15):
    def deco(f): L.append((id,es,en,cat,W,D,t,f)); return f
    return deco
B='bathroom'; H='bedroom'
def base(r,xs=None,ys=None,o=.32,left=0,below=0):
    """Cotas: cadena y total, abajo y a la izquierda. left y below las corren si hay muebles que sobresalen."""
    k=r.t+o+below
    if xs: r.cota('h',-k,[0,*xs,r.W]); r.cota('h',-k-o,[0,r.W])
    else: r.cota('h',-k,[0,r.W])
    k=r.t+o+left
    if ys: r.cota('v',-k,[0,*ys,r.D]); r.cota('v',-k-o,[0,r.D])
    else: r.cota('v',-k,[0,r.D])

@room('amb-bano-01','Baño con ducha, bidet y vanitory','Bathroom with shower, bidet and vanity',B,2.62,2.10)
def f(r):
    r.shower(0,0,.90,2.10,'N'); r.glass(.90,.75,.90,2.10); r.top(1.02,1.60,1.72,2.10); r.basin(1.37,2.10,180); r.wc(2.62,1.70,90); r.bidet(2.62,1.12,90); r.cut(1.55,-.15,2.35,0); r.door(2.35,0,.80,180,-90); r.win('N',.15,.75,1); base(r,[.90,1.55,2.35],[.75])
@room('amb-bano-02','Baño alargado con bañera y ducha','Long bathroom with tub and shower',B,3.82,2.10)
def f(r):
    r.shower(2.82,0,3.82,2.10,'E'); r.glass(2.82,.70,2.82,2.10); r.tub(.375,1.05,90,1.70,.72); r.top(.95,1.55,1.75,2.10); r.basin(1.35,2.10,180); r.bidet(2.14,2.10,180); r.wc(2.52,0,0,False); r.cut(1.05,-.15,1.85,0); r.door(1.05,0,.80,0,90); r.win('W',.45,1.65); base(r,[1.05,1.85,2.82],[.70])
@room('amb-bano-03','Baño cuadrado con ducha en esquina','Square bathroom with corner shower',B,2.20,2.20)
def f(r):
    r.shower(1.20,1.20,2.20,2.20,'N'); r.glass(1.20,1.20,1.20,2.20); r.glass(1.20,1.20,1.55,1.20); r.wc(2.20,.98,90); r.bidet(2.20,.33,90); r.top(0,.95,.48,2.20,.02); r.basin(0,1.58,-90); r.cut(.25,-.15,1.05,0); r.door(.25,0,.80,0,90); r.win('W',1.30,1.90,1); base(r,[.25,1.05,1.20],[.95,1.20])
@room('amb-bano-04','Baño cuadrado con bañera','Square bathroom with tub',B,2.20,2.20)
def f(r):
    r.tub(1.10,1.80,180,2.20,.80,'in'); r.wc(0,1.02,-90); r.top(1.72,.15,2.20,1.25,.02); r.basin(2.20,.70,90); r.cut(.75,-.15,1.55,0); r.door(.75,0,.80,0,90); r.win('N',.70,1.50); base(r,[.75,1.55],[1.40])
@room('amb-bano-05','Baño con ducha pasante','Bathroom with walk-in shower',B,2.60,2.20)
def f(r):
    r.shower(1.60,0,2.60,2.20,'E'); r.glass(1.60,.80,1.60,2.20); r.top(.10,1.72,1.45,2.20); r.basin(.42,2.20,180,.45); r.basin(1.12,2.20,180,.45); r.wc(0,1.25,-90,False); r.bidet(0,.60,-90); r.cut(.45,-.15,1.25,0); r.slide(.40,.02,1.30,.06); r.win('E',.60,1.60); base(r,[.45,1.25,1.60],[.80,1.72])
@room('amb-bano-06','Baño con ducha y lavarropas','Bathroom with shower and washing machine',B,2.70,2.20)
def f(r):
    r.shower(0,1.20,1.70,2.20,'W'); r.glass(.60,1.20,1.70,1.20); r.at(2.38,1.88); r.rect('MOBILIARIO',-.30,-.30,.30,.30); r.circ('MOBILIARIO',0,0,.20,True,True); r.wc(2.70,1.12,90); r.top(2.05,.05,2.70,.72,.02); r.basin(2.70,.38,90,.46); r.cut(.45,-.15,1.25,0); r.door(.45,0,.80,0,90); r.win('N',.50,1.20,1); base(r,[.45,1.25,1.70],[1.20])
@room('amb-bano-07','Baño con bañera exenta','Bathroom with freestanding tub',B,2.50,2.30)
def f(r):
    r.tub(1.25,1.84,0,1.70,.75); r.wc(0,.85,-90,False); r.top(2.0,.20,2.50,1.30,.02); r.basin(2.50,.75,90,.55); r.cut(.75,-.15,1.55,0); r.door(1.55,0,.80,180,-90); r.win('N',.55,1.95); base(r,[.75,1.55],[1.40])
@room('amb-bano-08','Baño con bañera y ducha separadas','Bathroom with separate tub and shower',B,2.80,2.30)
def f(r):
    r.shower(1.80,1.30,2.80,2.30,'N'); r.glass(1.80,1.30,1.80,2.30); r.glass(1.80,1.30,2.15,1.30); r.tub(.85,1.92,0,1.70,.74,'in'); r.wc(2.80,.85,90); r.top(0,.10,.48,1.25,.02); r.basin(0,.68,-90,.55); r.cut(.95,-.15,1.75,0); r.door(1.75,0,.80,180,-90); r.win('N',.35,1.35); base(r,[.95,1.75],[1.30])
@room('amb-bano-09','Baño lineal con sector húmedo','Linear bathroom with wet zone',B,3.77,2.40)
def f(r):
    r.shower(2.52,0,2.96,2.40,'N',False); r.tub(3.37,1.10,90,1.70,.75); r.glass(2.52,.80,2.52,2.40); r.top(.10,1.88,2.10,2.40); r.basin(.60,2.40,180); r.basin(1.60,2.40,180); r.wc(2.15,0,0,False); r.bidet(1.50,0,0); r.towel(0,1.20,-90,.45); r.cut(.30,-.15,1.10,0); r.door(.30,0,.80,0,90); r.win('E',.75,2.10); base(r,[.30,1.10,2.52],[.80,1.88])
@room('amb-bano-10','Baño familiar compacto','Compact family bathroom',B,2.62,2.50)
def f(r):
    r.tub(2.245,1.65,-90,1.70,.75,'in'); r.top(0,2.0,1.60,2.50); r.basin(.42,2.50,180); r.basin(1.18,2.50,180); r.wc(0,1.42,-90); r.bidet(0,.85,-90); r.cut(.95,-.15,1.75,0); r.door(1.75,0,.80,180,-90); r.win('E',1.05,2.05); base(r,[.95,1.75],[.80,2.0])
@room('amb-bano-11','Baño con ducha de fondo','Bathroom with full-width shower',B,2.80,2.50)
def f(r):
    r.shower(0,1.50,2.80,2.50,'W'); r.glass(.90,1.50,2.80,1.50); r.top(2.30,.10,2.80,1.40,.02); r.basin(2.80,.42,90,.45); r.basin(2.80,1.08,90,.45); r.wc(0,.95,-90,False); r.cut(1.0,-.15,1.80,0); r.door(1.0,0,.80,0,90); r.win('N',.70,2.10); base(r,[1.0,1.80],[1.50])
@room('amb-bano-12','Baño con doble bacha, bidet y ducha','Bathroom with double sink, bidet and shower',B,2.555,2.57)
def f(r):
    r.wall(1.0,2.37,2.555,2.57); r.shower(0,1.37,1.0,2.57,'N'); r.glass(1.0,1.37,1.0,2.37); r.glass(0,1.37,.50,1.37); r.top(0,0,2.555,.50); r.basin(.878,0,0,.60,.36); r.basin(1.678,0,0,.60,.36); r.bidet(1.43,2.37,180); r.wc(2.125,2.37,180,False); r.towel(0,1.0,-90,.30); r.cut(2.555,.70,2.705,1.50); r.door(2.555,.70,.80,90,90); r.at(0,0); r.cota('h',2.57+.45,[0,.50,1.0,1.43,2.125,2.555]); base(r,[.878,1.678],[.50,1.0,1.37]); r.cota('v',2.555+.45,[0,.50,.70,1.50,2.37])
@room('amb-bano-13','Baño principal simétrico con bañera central','Symmetric main bathroom with central tub',B,4.50,2.40)
def f(r):
    r.shower(.15,1.40,1.30,2.40,'W',False); r.at(0,0); r.rect('MESADAS',0,1.40,.15,2.40); r.rect('MESADAS',4.35,1.40,4.50,2.40); r.glass(1.30,1.40,1.30,2.40); r.glass(0,1.40,.60,1.40); r.door(.60,1.40,.62,0,50,True); r.glass(3.20,1.40,3.20,2.40); r.glass(3.90,1.40,4.50,1.40); r.door(3.90,1.40,.62,180,-50,True); r.wc(4.35,1.90,90,False); r.tub(2.25,1.90,0,1.50,.70); r.top(0,0,.60,1.40); r.basin(0,.80,-90,.50,.36,.12); r.top(3.90,0,4.50,1.40); r.basin(4.50,.80,90,.50,.36,.12); r.cut(1.45,-.15,3.05,0); r.slide(.70,-.095,1.50,-.055); r.slide(3.00,-.095,3.80,-.055); r.win('N',.15,4.35,4); r.cota('h',2.4+.5,[0,.15,1.30,3.20,4.35,4.50]); base(r,[.60,3.90],[1.40])
@room('amb-bano-14','Baño principal con tocador y doble acceso','Main bathroom with dressing table and two doors',B,5.0,2.40)
def f(r):
    r.wall(1.0,1.80,1.12,2.40); r.wall(3.88,1.80,4.0,2.40); r.top(1.12,1.80,3.88,2.40); r.basin(1.75,2.40,180,.55,.36,.12); r.basin(3.25,2.40,180,.55,.36,.12); r.at(2.5,1.78); r.rect('MOBILIARIO',-.24,-.30,.24,.18,.06); r.shower(.15,0,1.30,1.0,'W',False); r.at(0,0); r.rect('MESADAS',0,0,.15,1.0); r.glass(1.30,0,1.30,1.0); r.glass(0,1.0,.40,1.0); r.door(.40,1.0,.58,0,-50,True); r.glass(.98,1.0,1.30,1.0); r.glass(3.70,0,3.70,1.25); r.glass(4.60,1.25,5.0,1.25); r.door(4.60,1.25,.58,180,50,True); r.glass(3.70,1.25,4.02,1.25); r.wc(4.03,0,0,False); r.bidet(4.68,0,0); r.tub(2.5,.50,0,1.50,.70); r.cut(.08,2.40,.90,2.55); r.door(.08,2.40,.82,0,-90); r.cut(4.10,2.40,4.92,2.55); r.door(4.92,2.40,.82,180,90); r.win('S',.15,4.85,4); r.cota('h',2.4+.5,[0,1.0,4.0,5.0]); base(r,[.15,1.30,3.70,4.85],[1.0,1.80])
@room('amb-bano-15','Baño con vanitory doble y ducha con asiento','Bathroom with double vanity and seated shower',B,2.59,2.66)
def f(r):
    r.top(0,0,.56,2.66); [r.basin(0,y,-90,.46,.34,.12) for y in (.38,1.60)]; r.at(0,0); r.line('MESADAS',(0,.76),(.56,.76)); r.line('MESADAS',(0,1.22),(.56,1.22)); r.line('MESADAS',(0,1.98),(.56,1.98)); r.wall(1.51,.95,1.66,1.74); r.wall(1.66,.95,2.59,1.05); r.shower(1.66,1.05,2.59,2.66,'N'); r.at(0,0); r.rect('MESADAS',1.66,1.05,2.59,1.43); r.glass(1.58,1.74,1.58,2.0); r.door(1.58,2.66,.64,-90,-32,True); r.wc(2.59,.46,90); r.cut(.63,2.66,1.34,2.81); r.door(.63,2.66,.71,0,-90); r.win('S',.62,1.42); r.cota('h',2.66+.45,[0,.63,1.34,2.59]); base(r,[.62,1.42],[.76,1.22,1.98])
@room('amb-bano-16','Baño con bañera girada y dos cabinas','Bathroom with angled tub and two cabins',B,4.0,2.50)
def f(r):
    r.wall(1.46,1.50,1.58,2.35); r.wall(2.58,1.50,2.70,2.35); r.at(0,0); r.rect('MESADAS',.20,2.35,1.52,2.50); r.rect('MESADAS',3.85,.50,4.0,2.50); r.tub(.79,1.42,72,1.50,.70); r.table(.27,1.80,.15); r.shower(1.58,1.50,2.58,2.50,'W',False); r.door(1.58,1.50,.60,0,45,True); r.glass(2.18,1.50,2.58,1.50); r.wc(3.85,2.0,90,False); r.door(2.70,1.50,.60,0,45,True); r.glass(3.30,1.50,3.85,1.50); r.wall(1.46,0,1.58,.50); r.wall(2.58,0,2.70,.50); r.at(0,0); r.rect('MESADAS',.20,0,1.46,.30); r.top(2.70,0,3.85,.50); r.basin(3.28,0,0,.46,.32,.08); r.cut(1.58,-.15,2.58,0); r.door(1.58,0,.50,0,90); r.door(2.58,0,.50,180,-90); r.win('W',.15,2.35); r.cota('h',2.5+.5,[0,1.46,1.58,2.58,2.70,3.85,4.0]); base(r,[.20,1.58,2.58,3.85],[.30,.50,1.50,2.35])
@room('amb-bano-17','Baño con sector de ducha y bañera pasante','Bathroom with wet room behind the vanity',B,2.70,3.99)
def f(r):
    r.wall(0,1.80,1.0,1.92); r.wall(1.80,1.80,2.70,1.92); r.shower(0,0,1.0,1.80,'S',False); r.glass(1.0,.10,1.0,1.80); r.tub(2.27,.90,90,1.66,.72); r.top(0,1.92,.68,3.99); r.basin(0,2.42,-90,.48,.36,.14); r.basin(0,3.47,-90,.48,.36,.14); r.wc(2.70,2.45,90); r.at(0,0); r.rect('MOBILIARIO',2.10,3.10,2.70,3.92); r.cut(1.0,3.99,1.80,4.14); r.door(1.0,3.99,.80,0,-90); base(r,[1.0,1.80],[1.80,1.92])
@room('amb-bano-18','Baño en suite con vestidor pasante','Ensuite with walk-through wardrobe',H,4.10,4.15)
def f(r):
    r.wall(2.24,1.10,2.36,3.0); r.wall(1.60,3.0,2.36,3.12); r.wall(1.60,1.0,2.36,1.12); r.wall(2.24,0,2.36,1.0); r.wall(2.24,3.12,2.36,4.15); r.closet(0,0,.60,4.15); r.closet(1.60,0,2.24,1.0); r.closet(1.60,3.12,2.24,4.15); r.top(2.36,1.20,2.86,2.92); r.basin(2.36,1.62,-90,.48,.34,.10); r.basin(2.36,2.50,-90,.48,.34,.10); r.shower(2.36,3.15,4.10,4.15,'E'); r.glass(3.20,3.15,4.10,3.15); r.tub(3.70,2.30,90,1.70,.76); r.wc(4.10,.58,90); r.bidet(4.10,1.20,90); r.cut(2.36,-.15,3.20,0); r.slide(2.0,-.10,2.80,-.06); r.cut(.65,4.15,1.55,4.30); r.win('E',1.20,2.90); r.cota('h',4.15+.5,[0,.60,1.60,2.36,4.10]); base(r,[.60,2.36],[1.0,3.12]); r.at(0,0); r.text('Vestidor',1.10,2.05,.12); r.text('Baño',3.05,.62,.12)
def cama(r,x,y,g=0,w=1.8): 
    """Cama con alfombra y mesas de luz."""
    r.bed(x,y,g,w); return r
@room('amb-suite-01','Suite con vestidor y baño al fondo','Suite with walk-in closet and bathroom behind',H,4.24,8.61,.20)
def f(r):
    # baños abajo (y 0–3.17), vestidor (3.29–4.39..), dormitorio arriba
    r.wall(1.29,0,1.41,3.17); r.wall(0,3.17,2.35,3.29); r.wall(3.25,3.17,4.24,3.29); r.closet(0,3.29,2.35,3.89); r.closet(3.25,3.29,4.24,3.89); r.wall(1.0,5.39,4.24,5.49); r.closet(1.0,4.79,4.24,5.39); r.shower(0,2.40,1.29,3.17,'N'); r.wall(0,0,1.29,.15) ; r.wc(.95,.15,0,False); r.top(.75,1.05,1.29,1.90,.08); r.basin(1.29,1.48,90,.42,.42,.08,'oval'); r.top(1.41,1.30,2.0,3.17,.08); r.basin(1.41,2.40,-90,.60,.40,.10,'oval'); r.wc(1.41,.72,-90,False); r.tub(3.75,2.25,90,1.70,.76,'oval'); r.shower(3.27,0,4.24,1.25,'S'); r.glass(3.27,1.25,4.24,1.25); r.rug(1.6,6.0,4.0,7.7); r.bed(2.85,5.49,0,1.8); r.night(1.62,5.49); r.night(4.0,5.49,0,.42); r.armchair(.70,7.95,140); r.table(1.45,8.10,.25); r.plant(3.90,8.28,.28); r.cut(-.2,.95,0,1.65); r.door(0,1.65,.70,-90,90); r.cut(-.2,3.95,0,4.75); r.door(0,4.75,.80,-90,90); r.win('N',.25,4.0,3); base(r,[1.29,1.41],[3.17,5.39],.4); r.at(0,0); r.text('Dormitorio',1.0,6.7,.16); r.text('Baño',2.65,.9,.14); r.text('Vestidor',2.75,4.32,.14)
@room('amb-suite-02','Suite principal con vestidor y baño a lo ancho','Wide main suite with dressing room and bathroom',H,8.68,5.20,.20)
def f(r):
    r.wall(6.30,0,6.38,2.05); r.wall(6.30,3.10,6.38,5.20); r.rug(.9,1.0,3.2,4.1); r.bed(0,2.60,-90,2.0); r.night(0,1.35,-90); r.night(0,3.85,-90); r.armchair(2.6,.62,25); r.armchair(3.55,.62,-25); r.table(3.08,.95,.24); r.plant(.42,.55,.34); r.closet(4.03,0,4.68,1.90); r.closet(4.03,3.35,4.68,5.20); r.closet(5.70,0,6.30,1.90); r.closet(5.70,3.35,6.30,5.20); r.door(6.30,2.05,.525,90,90); r.door(6.30,3.10,.525,-90,-90); r.shower(6.38,4.20,8.68,5.20,'W',False); r.glass(6.38,4.20,7.0,4.20); r.glass(7.8,4.20,8.68,4.20); r.wc(8.68,3.70,90,False); r.top(8.13,1.12,8.68,3.20); r.basin(8.68,2.62,90,.56,.40,.08,'oval'); r.basin(8.68,1.70,90,.56,.40,.08,'oval'); r.tub(7.53,.55,0,1.80,.80); r.cut(2.45,5.20,3.95,5.40); r.door(2.45,5.20,.75,0,-90); r.door(3.95,5.20,.75,180,90); r.win('S',.55,2.05); r.win('S',2.55,4.05); r.win('S',4.75,5.65); r.win('S',6.80,8.30); base(r,[4.03,6.30,6.38],[1.90,3.35],.4); r.at(0,0); r.text('Dormitorio',2.95,2.6,.18); r.text('Vestidor',5.18,2.6,.16); r.text('Baño',7.25,2.6,.16)
@room('amb-suite-03','Habitación de hotel con placard, baño y balcón','Hotel room with closet, bathroom and balcony',H,3.85,6.80)
def f(r):
    r.wall(1.85,5.15,2.0,6.80); r.wall(0,5.0,.60,5.15); r.wall(1.85,5.0,2.10,5.15); r.wall(2.90,5.0,3.85,5.15); r.closet(0,6.22,1.85,6.80); r.closet(0,5.15,.58,6.22,.55,False); r.shower(3.05,5.15,3.85,6.80,'N'); r.glass(3.05,5.55,3.05,6.80); r.wc(2.45,6.80,180); r.bidet(2.0,5.72,-90); r.basin(1.85,5.62,90,.45,.34,.06); r.door(2.10,5.0,.80,0,-90) ; r.rug(.42,1.60,1.92,4.05); r.bed(3.85,2.83,90,1.8); r.night(3.85,1.62,90); r.night(3.85,4.05,90); r.tv(0,2.83,-90,1.8); r.chair(.80,1.15,0); r.desk(0,0,1.40,.60); r.wall(1.40,0,1.55,.95); r.wall(1.55,.80,1.70,.95); r.wall(3.55,.80,3.85,.95); r.win((1.70,.80,3.55,.95),0,0,3); r.plant(1.95,.40,.26); r.plant(3.48,.40,.26); r.cut(-.15,4.05,0,4.95); r.door(0,4.95,.90,-90,90); r.cut(1.55,-.15,3.85,-.03); r.cota('h',6.8+.55,[0,1.85,2.0,3.85]); base(r,[1.40,1.55],[.80,.95,5.0,5.15],.4); r.at(0,0); r.text('Vestidor',1.18,5.72,.13); r.text('Balcón',2.70,.40,.13)
def suite(r):
    """Caja común de la serie de suites: 5,20 × 8,20 m, frente vidriado a la derecha."""
    r.win('E',2.75,5.45,3); r.win('E',.55,1.60,1); r.win('E',6.45,7.55,1)
def tele(r,x,y,g=180): r.tv(x,y,g,1.6)
@room('amb-suite-04','Suite con dos vestidores y baño abierto','Suite with twin closets and open bathroom',H,5.20,8.20,.25)
def f(r):
    suite(r); r.wall(.95,6.20,4.05,6.32); r.closet(0,7.60,5.20,8.20,.8,False); r.closet(1.95,6.32,2.55,7.60,.64,False); r.closet(2.55,6.32,3.15,7.60,.64,False); r.tv(2.55,6.20,180,1.6); r.rug(1.25,3.45,3.85,5.20); r.wall(.95,2.62,4.05,2.90); r.bed(2.50,2.90,0,1.8); r.night(1.28,2.90,0,.45); r.night(3.72,2.90,0,.45); r.closet(.95,2.02,1.85,2.62,.45,False); r.closet(3.15,2.02,4.05,2.62,.45,False); r.top(1.85,2.02,3.15,2.62); r.basin(2.5,2.62,180,.62,.40,.10); r.glass(1.30,0,1.30,.95); r.glass(0,.95,.60,.95); r.wc(0,.48,-90,False); r.tub(2.5,.52,0,1.70,.78); r.shower(3.70,0,5.20,.95,'E'); r.glass(3.70,0,3.70,.95); r.cut(-.25,5.15,0,6.05); r.door(0,6.05,.90,-90,90); base(r,[1.30,3.70],[.95,2.62,6.20,7.60],.42); r.at(0,0); r.text('Vestidor',.98,6.95,.15); r.text('Vestidor',4.15,6.95,.15); r.text('Baño',2.5,1.45,.15)
@room('amb-suite-05','Suite con dos vestidores y baño con sector húmedo','Suite with twin closets and wet-zone bathroom',H,5.20,8.20,.25)
def f(r):
    suite(r); r.wall(.95,6.20,4.05,6.32); r.closet(0,7.60,5.20,8.20,.8,False); r.closet(1.95,6.32,2.55,7.60,.64,False); r.closet(2.55,6.32,3.15,7.60,.64,False); r.rug(1.25,3.75,3.85,5.30); r.bed(2.5,6.20,180,1.8); r.night(1.28,6.20,180,.5); r.night(3.72,6.20,180,.5); r.wall(1.30,2.45,5.20,2.60); r.tv(2.7,2.60,0,1.6); r.wall(0,2.45,.45,2.60); r.door(.45,2.45,.85,0,-90); r.glass(2.85,.0,2.85,2.45); r.shower(2.85,0,3.75,2.45,'S',False); r.tub(4.60,1.22,90,1.75,.80); r.top(.20,0,1.75,.52); r.basin(.60,0,0,.50,.36,.08); r.basin(1.36,0,0,.50,.36,.08); r.wc(2.30,0,0,False); r.cut(-.25,3.0,0,3.90); r.door(0,3.0,.90,90,-90); base(r,[2.85],[2.45,2.60,6.20,7.60],.42); r.at(0,0); r.text('Vestidor',.98,6.95,.15); r.text('Vestidor',4.15,6.95,.15); r.text('Baño',1.6,1.55,.15)
@room('amb-suite-06','Suite con placard lateral y baño integrado','Suite with side wardrobe and integrated bathroom',H,5.20,8.20,.25)
def f(r):
    suite(r); r.closet(0,3.70,.60,8.20,.75,False); r.rug(1.75,5.0,4.25,6.60); r.bed(3.0,8.20,180,1.8); r.night(1.78,8.20,180,.5); r.night(4.22,8.20,180,.5); r.wall(1.75,3.05,3.95,3.20); r.wall(1.75,2.55,1.90,3.05); r.closet(1.75,3.20,3.95,3.75,.73,False); r.closet(0,1.15,.60,2.45,.65,False); r.top(2.15,2.50,3.95,3.05); r.basin(2.65,3.05,180,.52,.36,.08); r.basin(3.45,3.05,180,.52,.36,.08); r.glass(1.50,0,1.50,1.0); r.glass(0,1.0,.65,1.0); r.wc(.42,0,0,False); r.bidet(1.10,0,0); r.tub(2.65,.55,0,1.70,.78); r.shower(3.90,0,5.20,1.0,'E'); r.glass(3.90,0,3.90,1.0); r.cut(-.25,2.60,0,3.50); r.door(0,2.60,.90,90,-90); base(r,[1.50,3.90],[1.0,3.05,3.20],.42); r.at(0,0); r.text('Baño',2.7,1.55,.15)
@room('amb-suite-07','Suite con escritorio tras la cama y vestidor','Suite with desk behind the bed and closet',H,5.20,8.20,.25)
def f(r):
    suite(r); r.closet(0,7.60,5.20,8.20,.8,False); r.at(0,0); r.rect('MOBILIARIO',.95,6.10,4.05,6.60,.06); r.chair(2.75,6.98,170); r.rug(1.25,3.70,3.85,5.30); r.bed(2.5,6.10,180,1.8,2.05,False); r.night(1.28,6.10,180,.5); r.night(3.72,6.10,180,.5); r.wall(1.75,2.75,5.20,2.90); r.wall(0,2.75,.85,2.90); r.tv(2.9,2.90,0,1.6); r.wall(1.75,2.10,1.90,2.75); r.wall(1.75,0,1.90,1.20); r.closet(0,0,.60,2.75,.65,False); r.closet(.60,0,1.75,.60,.57,False); r.top(2.05,2.23,3.55,2.75); r.basin(2.8,2.75,180,.60,.36,.08); r.wc(4.35,2.75,180,False); r.shower(1.90,0,3.05,1.15,'S'); r.glass(1.90,1.15,2.45,1.15); r.glass(3.05,0,3.05,1.15); r.tub(4.15,.55,0,1.75,.80); r.cut(-.25,3.0,0,3.90); r.door(0,3.0,.90,90,-90); base(r,[1.75,1.90,3.05],[1.20,2.75,2.90,7.60],.42); r.at(0,0); r.text('Vestidor',1.18,1.72,.15); r.text('Baño',3.75,1.55,.15)
@room('amb-suite-08','Suite con vestidor detrás de la cama y tocador','Suite with closet behind the bed and dressing table',H,5.20,8.20,.25)
def f(r):
    suite(r); r.closet(0,7.60,5.20,8.20,.8,False); r.closet(0,6.32,.60,7.60,.64,False); r.wall(0,6.20,3.85,6.32); r.rug(.75,3.60,3.10,5.20); r.bed(1.95,6.20,180,1.8); r.night(.72,6.20,180,.5); r.night(3.12,6.20,180,.42); r.desk(3.42,4.20,3.95,6.20); r.chair(4.28,5.05,-90); r.wall(0,2.45,3.95,2.60); r.wall(4.80,2.45,5.20,2.60); r.tv(1.95,2.60,0,1.5); r.door(4.80,2.45,.85,180,90); r.glass(2.25,0,2.25,2.45); r.shower(1.20,0,2.25,2.45,'S',False); r.tub(.60,1.22,90,1.75,.80); r.wc(2.65,0,0,False); r.top(3.15,0,5.05,.52); r.basin(3.62,0,0,.52,.36,.08); r.basin(4.55,0,0,.52,.36,.08); r.cut(-.25,2.85,0,3.75); r.door(0,2.85,.90,90,-90); base(r,[2.25,3.95],[2.45,2.60,6.20,6.32],.42); r.at(0,0); r.text('Vestidor',2.6,6.95,.15); r.text('Baño',3.3,1.45,.15)
@room('amb-suite-09','Suite con vestidor en L y baño completo','Suite with L-shaped closet and full bathroom',H,5.20,8.20,.25)
def f(r):
    suite(r); r.closet(0,4.70,.60,8.20,.70,False); r.rug(1.75,5.0,4.25,6.60); r.bed(3.0,8.20,180,1.8); r.night(1.78,8.20,180,.5); r.night(4.22,8.20,180,.5); r.wall(1.65,3.60,5.20,3.75); r.tv(3.0,3.75,0,1.6); r.wall(1.65,2.60,1.80,3.60); r.wall(1.65,0,1.80,1.75); r.closet(0,0,.60,3.60,.60,False); r.closet(.60,0,1.65,.60,.52,False); r.shower(1.80,2.45,3.20,3.60,'W'); r.glass(2.55,2.45,3.20,2.45); r.wall(3.20,2.45,3.32,3.60); r.closet(3.32,3.0,5.20,3.60,.62,False); r.tub(4.60,1.15,90,1.75,.80); r.wc(3.45,0,0,False); r.top(1.80,.25,2.35,1.55); r.basin(1.80,.90,-90,.60,.36,.10); r.cut(-.25,3.75,0,4.60); r.door(0,3.75,.85,90,-90); base(r,[1.65,1.80,3.20],[1.75,2.60,3.60,3.75],.42); r.at(0,0); r.text('Vestidor',1.12,2.5,.15); r.text('Baño',3.2,1.45,.15)
@room('amb-suite-10','Suite con galería de acceso y baño en esquina','Suite with entry gallery and corner bathroom',H,5.20,8.20,.25)
def f(r):
    suite(r); r.closet(0,7.60,5.20,8.20,.8,False); r.wall(.95,6.10,4.05,6.25); r.closet(1.60,6.25,3.40,6.65,.6,False); r.rug(1.25,3.65,3.85,5.20); r.bed(2.5,6.10,180,1.8); r.night(1.28,6.10,180,.45); r.night(3.72,6.10,180,.45); r.wall(1.05,2.65,3.75,2.80); r.wall(4.60,2.65,5.20,2.80); r.tv(2.5,2.80,0,1.6); r.wall(2.35,0,2.50,2.65); r.closet(1.75,.60,2.35,2.65,.68,False); r.closet(0,0,2.35,.60,.59,False); r.door(4.60,2.65,.85,180,90); r.top(2.50,1.35,3.02,2.35); r.basin(2.50,1.85,-90,.55,.36,.08); r.wc(5.20,2.10,90,False); r.shower(2.50,0,3.45,.95,'S'); r.glass(3.45,0,3.45,.95); r.glass(2.50,.95,3.0,.95); r.tub(4.35,.72,35,1.70,.85,'oval'); r.cut(-.25,6.55,0,7.45); r.door(0,6.55,.90,90,-90); base(r,[2.35,2.50,3.45],[2.65,2.80,6.10,6.25],.42); r.at(0,0); r.text('Vestidor',.90,1.55,.15); r.text('Baño',3.75,1.75,.15)
@room('amb-suite-11','Suite con cama al centro y respaldo exento','Suite with freestanding headboard',H,5.20,8.20,.25)
def f(r):
    suite(r); r.closet(0,7.60,5.20,8.20,.8,False); r.wall(1.35,4.10,1.50,6.70); r.closet(.95,4.35,1.35,6.45,.7,False); r.rug(2.55,4.0,4.55,6.80); r.bed(1.50,5.40,-90,1.8); r.night(1.50,4.22,-90,.42); r.night(1.50,6.58,-90,.42); r.wall(1.65,2.75,5.20,2.90); r.closet(1.65,2.90,4.85,3.10,.8,False); r.wall(2.05,2.05,2.20,2.75); r.wall(2.05,0,2.20,1.15); r.closet(0,0,.60,2.75,.65,False); r.closet(.60,0,2.05,.60,.72,False); r.top(2.20,2.23,4.10,2.75); r.basin(2.70,2.75,180,.52,.36,.08); r.basin(3.60,2.75,180,.52,.36,.08); r.wc(4.62,2.75,180,False); r.shower(2.20,0,3.25,1.10,'S'); r.glass(2.20,1.10,2.75,1.10); r.glass(3.25,0,3.25,1.10); r.tub(4.25,.55,0,1.70,.78); r.cut(-.25,5.0,0,5.90); r.door(0,5.90,.90,-90,90); base(r,[2.05,2.20,3.25],[1.15,2.75,2.90,7.60],.42); r.at(0,0); r.text('Vestidor',1.30,1.72,.15); r.text('Baño',3.85,1.55,.15)
@room('amb-suite-12','Suite principal con baño grande y vestidor','Master suite with large bathroom and dressing room',H,10.70,8.10,.18)
def f(r):
    r.w.clear(); t=.18; from shapely.geometry import box,Polygon
    P=[(0,2.0),(2.65,2.0),(2.65,0),(10.70,0),(10.70,8.10),(0,8.10)]; g=Polygon(P); r.w.append(g.buffer(t,join_style=2).difference(g)); r.wall(6.10,2.95,6.28,3.10); r.wall(6.10,4.0,6.28,8.10); r.wall(2.65,2.80,7.70,2.95); r.wall(8.55,2.80,10.70,2.95); r.wall(9.35,2.95,9.47,3.25); r.wall(9.35,4.05,9.47,5.05); r.wall(9.35,4.95,10.70,5.07); r.rug(2.35,4.0,5.6,7.0); r.bed(6.10,5.55,90,2.0); r.night(6.10,4.25,90); r.night(6.10,6.85,90); r.bench(3.35,5.55,-90,1.8,.5); r.tv(0,5.4,-90,3.2); r.armchair(1.75,7.35,200); r.armchair(3.35,7.35,160); r.table(2.55,7.45,.25); r.plant(.42,7.65,.32); r.top(6.28,4.25,6.88,7.30); r.basin(6.28,5.0,-90,.55,.42,.09,'oval'); r.basin(6.28,6.55,-90,.55,.42,.09,'oval'); r.tub(9.92,6.0,100,1.62,.86,'oval') ; r.shower(9.40,6.95,10.70,8.10,'N'); r.glass(9.40,6.95,9.40,7.45); r.glass(9.40,6.95,10.70,6.95); r.wc(10.05,2.95,0); r.door(9.35,3.25,.80,90,90); r.cut(6.10,3.10,6.28,4.0); r.door(6.28,3.10,.90,90,-90); r.closet(2.65,2.20,7.60,2.80,.75,True); r.closet(8.65,2.20,10.70,2.80,.7,True); r.closet(2.65,0,3.25,2.20,.73,False); r.closet(10.10,0,10.70,2.20,.73,False); r.bench(6.7,.75,0,2.2,.6); r.rug(5.3,.45,8.1,1.65); r.cut(.45,1.82,2.05,2.0); r.door(.45,2.0,.80,0,90); r.door(2.05,2.0,.80,180,-90); r.win((.45,8.10,5.65,8.28),0,0,3); r.win((6.65,8.10,8.95,8.28),0,0,2); r.cota('h',8.1+.65,[0,6.10,6.28,10.70]); r.cota('h',8.1+1.15,[0,10.70]); r.cota('h',-.65,[2.65,10.70]); r.cota('v',10.7+.65,[0,2.80,2.95,5.07,8.10]); r.cota('v',-.65,[2.0,8.10]); r.at(0,0); r.text('Dormitorio',2.0,3.35,.2); r.text('Baño',8.05,5.1,.2); r.text('Vestidor',6.7,.22,.18)
@room('amb-suite-13','Retiro con vestidor, baño y estudio','Retreat with closet, bathroom and study',H,7.29,8.10,.18)
def f(r):
    r.w.clear(); t=.18; from shapely.geometry import Polygon
    P=[(0,3.95),(3.10,3.95),(3.10,0),(7.29,0),(7.29,8.10),(0,8.10)]; g=Polygon(P); r.w.append(g.buffer(t,join_style=2).difference(g)); r.wall(2.40,3.95,2.58,5.22); r.wall(2.40,6.82,2.58,8.10); r.slide(2.47,6.75,2.51,7.65); r.slide(2.47,4.40,2.51,5.30); r.closet(0,4.55,.55,8.10); r.closet(0,3.95,2.40,4.55); r.table(1.30,6.35,.36); r.bench(1.5,8.10,180,1.7,.45); r.rug(3.65,5.55,6.15,7.40); r.bed(4.92,8.10,180,1.6); r.desk(2.62,7.65,4.05,8.10); r.chair(3.05,7.35,180); r.night(5.99,8.10,180,.42); r.bench(4.92,5.56,0,1.6,.36); r.armchair(6.78,6.95,100); r.armchair(6.78,5.95,80); r.table(7.08,6.46,.13); r.wall(4.30,4.60,5.59,4.78); r.wall(6.39,4.60,7.29,4.78); r.slide(6.0,4.67,6.80,4.71); r.wall(4.30,1.95,4.48,4.60); r.wall(4.48,1.95,7.29,2.08); r.wall(5.70,2.08,5.79,3.0); r.wall(4.48,2.95,4.85,3.05); r.wall(5.55,2.95,5.95,3.05); r.wall(6.65,2.95,7.29,3.05); r.door(4.85,3.05,.70,0,60,True); r.door(6.65,3.05,.70,180,-60,True); r.top(4.48,3.12,5.0,4.55); r.basin(4.48,3.50,-90,.46,.34,.10); r.basin(4.48,4.20,-90,.46,.34,.10); r.tub(6.90,3.82,90,1.50,.72,'in'); r.shower(4.48,2.08,5.70,2.95,'W',False); r.wc(7.29,2.52,90,False); r.desk(5.05,.10,5.75,1.70); r.desk(5.75,.10,7.0,.45); r.chair(4.65,.95,-90); r.chair(6.25,1.05,90); r.armchair(3.70,.62,-140); r.table(3.60,1.45,.22); r.cut(2.92,1.90,3.10,3.45); r.slide(2.98,2.95,3.02,3.80); r.slide(2.98,1.50,3.02,2.35); r.win((.90,8.10,2.45,8.28),0,0,2); r.win((3.25,8.10,4.05,8.28),0,0,1); r.win((5.65,8.10,6.65,8.28),0,0,1); r.win((7.29,5.40,7.47,7.45),0,0,2); r.win((7.29,3.10,7.47,4.50),0,0,1); r.win((7.29,.25,7.47,1.75),0,0,2); r.cota('h',8.1+.6,[0,2.40,2.58,7.29]); r.cota('h',8.1+1.05,[0,7.29]); r.cota('h',-.6,[3.10,4.30,7.29]); r.cota('v',7.29+.6,[0,1.95,2.08,4.60,4.78,8.10]); r.cota('v',-.6,[3.95,8.10]); r.at(0,0); r.text('Vestidor',1.55,5.4,.17); r.text('Dormitorio',3.55,5.2,.17); r.text('Baño',5.75,3.55,.17); r.text('Estudio',4.45,1.62,.16)

import ambientes_cocinas, ambientes_estar, ambientes_casas, ambientes_placares; ambientes_cocinas.add(room,base); ambientes_estar.add(room,base); ambientes_casas.add(room,base); ambientes_placares.add(room,base)
if __name__=='__main__':
    only=set(sys.argv[1:]); idx=[]
    for id,es,en,cat,W,D,t,f in L:
        r=Room(); r.shell(W,D,t); 
        if not only or id in only:
            f(r); th=.09 if W*D<13 else .13; r.dxf(f'{OUT}/{id}.dxf',th); r.svg(f'{OUT}/{id}.svg',th)
        n=lambda v,s:(f'{v:.2f}').replace('.',s); idx.append(dict(id=id,es=f'{es} · {n(W,",")} × {n(D,",")} m',en=f'{en} · {n(W,".")} × {n(D,".")} m',cat=cat,type='room',w=W,d=D))
    # Los ambientes que arman otros guiones (los baños con vistas) quedan donde estaban.
    try: old=json.load(open(f'{OUT}/index.json'))['items']
    except Exception: old=[]
    new={x['id']:x for x in idx}; out=[new.pop(x['id'],x) for x in old]; out+=[x for x in idx if x['id'] in new]
    json.dump(dict(schema='blackline-seleccion-v1',units='m',license='© Blackline CAD',items=out),open(f'{OUT}/index.json','w'),ensure_ascii=False,indent=0); print(len(out))
