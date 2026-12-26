"""Estar, comedor, dormitorio y oficina: segunda tanda (26 dic 2026). Dibujo propio a medida real; frente hacia -y, respaldo o pared en +y."""
import math,random
from casa3d_kit import *
from casa3d_1 import pillow,bed,books,drawers,chair,plate,bowl,wineglass,bottle,mug,teddy
from casa3d_2 import sofa,plantpot

# ---------- estar ----------
def cushion_row(o,x0,x1,y,z,mat,n):
    w=(x1-x0)/n
    for i in range(n):
        with o.at(x0+w*(i+.5),y,z,rx=-12):o.soft(mat,-w/2+.004,w/2-.004,-.085,.09,-.20,.21,.32,22,8)
def corner_sofa(o):
    """Sofá esquinero en L de 2,80 × 2,10: brazo, tres asientos al frente, rincón y dos asientos al costado."""
    with o.at(mx=True):_corner(o)
def _corner(o):
    m='grey';W,Dp=2.80,2.10;d=.92
    o.box(m,-W/2+.02,W/2-.02,Dp/2-d,Dp/2-.02,.145,.32,.03,2);o.box(m,W/2-d,W/2-.02,-Dp/2+.02,Dp/2-d,.145,.32,.03,2)
    o.box(m,-W/2,-W/2+.18,Dp/2-d,Dp/2,.14,.62,.06,3);o.box(m,W/2-d,W/2,-Dp/2,-Dp/2+.18,.14,.62,.06,3)
    o.box(m,-W/2+.10,W/2-.04,Dp/2-.24,Dp/2,.14,.80,.07,3);o.box(m,W/2-.24,W/2,-Dp/2+.10,Dp/2-.04,.14,.80,.07,3)
    for i in range(3):
        x=-W/2+.18+i*.60;o.box(m,x+.004,x+.596,Dp/2-d+.02,Dp/2-.22,.31,.475,.05,3)
        with o.at(x+.30,Dp/2-.26,.655,rx=-12):o.soft(m,-.29,.29,-.085,.09,-.20,.21,.32,22,8)
    o.box(m,W/2-d+.02,W/2-.22,Dp/2-d+.02,Dp/2-.22,.31,.475,.05,3)
    for i in range(2):
        y=-Dp/2+.18+i*.58;o.box(m,W/2-d+.02,W/2-.22,y+.004,y+.576,.31,.475,.05,3)
        with o.at(W/2-.26,y+.29,.655,rz=90,rx=-12):o.soft(m,-.28,.28,-.085,.09,-.20,.21,.32,22,8)
    for x,c,a in((-W/2+.40,'amber',10),(W/2-.40,'linen',-35),(W/2-.30,'blue',-80)):
        with o.at(x,Dp/2-.34 if a>-60 else -.2,.62,rz=a,rx=-22):o.soft(c,-.21,.21,-.06,.06,-.20,.20,.45,20,7)
    for x,y in((-W/2+.08,Dp/2-d+.08),(-W/2+.08,Dp/2-.08),(W/2-.08,Dp/2-.08),(W/2-d+.08,-Dp/2+.08),(W/2-.08,-Dp/2+.08),(W/2-d+.08,Dp/2-d+.08)):o.cyl('black',x,y,.022,0,.15,12)
def wingback(o,mat='green'):
    """Sillón orejero tapizado con patas torneadas."""
    for s in(-1,1):
        o.box(mat,s*.30-.07,s*.30+.07,-.36,.30,.18,.62,.05,3)
        with o.at(s*.33,.10,.60):o.soft(mat,-.055,.055,-.25,.18,-.02,.48,.5,18,8)
    o.box(mat,-.30,.30,-.38,.30,.18,.40,.04,3);o.soft(mat,-.25,.25,-.40,.22,.38,.50,.3,22,7)
    with o.at(0,.30,.70,rx=-10):o.box(mat,-.34,.34,-.08,.08,-.32,.40,.08,3)
    with o.at(0,.20,.66,rx=-14):o.soft(mat,-.25,.25,-.05,.05,-.18,.30,.35,20,8)
    for x in(-.32,.32):
        for y in(-.32,.26):o.lathe('walnut',[(.024,0),(.018,.03),(.026,.09),(.02,.15),(.03,.18)],(x,y,0),12)
def club(o,mat='wine'):
    """Sillón de cuero, de brazos anchos."""
    o.box(mat,-.40,.40,-.39,.39,.10,.40,.05,3)
    for s in(-1,1):o.box(mat,min(s*.42,s*.25),max(s*.42,s*.25),-.42,.40,.10,.66,.08,4)
    o.box(mat,-.40,.40,.18,.42,.10,.80,.09,4);o.soft(mat,-.25,.25,-.42,.20,.38,.52,.28,22,7)
    with o.at(0,.12,.62,rx=-10):o.soft(mat,-.24,.24,-.07,.07,-.18,.18,.35,20,7)
    o.legs('black',-.36,.36,-.34,.34,.10,.018,0,.016)
def pouf(o,mat='amber'):
    o.rings(mat,[np.array([(r*math.cos(2*math.pi*i/32),r*math.sin(2*math.pi*i/32),z) for i in range(32)]) for r,z in((.20,0),(.225,.02),(.235,.08),(.235,.34),(.225,.40),(.18,.425),(.05,.43))])
    o.ring('linen',(0,0,.40),.226,.008,'z',36,6);o.ring('linen',(0,0,.02),.226,.008,'z',36,6);o.ball('linen',(0,0,.43),.02,10,6,1,1,.5)
def sidetable(o):
    o.lathe('walnut',[(.24,.52),(.245,.525),(.245,.545),(.24,.55)],n=40);o.cyl('black',0,0,.018,0,.52,12);o.cyl('black',0,0,.16,0,.012,28,.004)
    o.lathe('ceramic',[(.06,.55),(.065,.56),(.07,.66),(.03,.72),(.012,.74)],n=24);o.cyl('black',0,0,.006,.74,.80,8);o.lathe('linen',[(.10,.80),(.13,.80),(.11,.96),(.08,.96)],(0,0,0),28,cap=False);o.lathe('linen',[(.08,.96),(.11,.96),(.13,.80),(.10,.80)],(0,0,0),28,cap=False)
    books(o,-.18,.05,-.12,.04,.55,flat=True,seed=9)
def coffee_rect(o):
    """Mesa ratona de roble con tapa de vidrio y revistero."""
    o.box('oak',-.60,.60,-.30,.30,.36,.38,.006);o.box('glass',-.58,.58,-.28,.28,.38,.392,.003)
    for x in(-.56,.56):o.box('oak',x-.03,x+.03,-.30,.30,0,.36,.006)
    o.box('oak',-.53,.53,-.28,.28,.10,.12,.004);books(o,-.45,.10,-.20,.10,.12,flat=True,seed=4);o.lathe('ceramic',[(.07,0),(.11,.04),(.10,.09),(.06,.10)],(.32,0,.12),28)
    for i in range(3):o.ball(['red','amber','green'][i],(.30+i*.03,-.02+i*.02,.21),.03,12,7)
    mug(o,-.30,.10,.392,'white')
def rug(o):
    o.box('linen',-1.0,1.0,-1.5,1.5,0,.012,.004);o.box('blue',-.92,.92,-1.42,1.42,.0,.0135,.002);o.box('linen',-.84,.84,-1.34,1.34,.0,.0145,.002)
    for i in range(5):y=-1.0+i*.5;o.box('amber',-.40,.40,y-.04,y+.04,0,.015,.002)
    for y in(-1.5,1.5):
        for i in range(40):x=-.98+i*.05;o.box('linen',x,x+.012,y-.04 if y<0 else y,y if y<0 else y+.04,0,.006,.001)
def fireplace(o):
    """Hogar a leña de mampostería con boca abierta, troncos y fuego."""
    for x0,x1 in((-.75,-.45),(.45,.75)):o.box('stone',x0,x1,-.05,.45,0,1.20,.006)
    o.box('stone',-.45,.45,-.05,.45,.82,1.20,.006);o.box('stone',-.45,.45,.36,.45,0,.82,.004);o.box('stone',-.85,.85,-.12,.45,1.14,1.22,.01,2);o.box('stone',-.80,.80,-.30,.10,0,.06,.006)
    o.box('black',-.45,.45,.30,.36,.06,.82,.004);o.box('black',-.45,.45,-.05,.36,.06,.09,.004);o.box('black',-.45,.45,-.05,.36,.78,.82,.004)
    for x in(-.45,.41):o.box('black',x,x+.04,-.05,.36,.06,.82,.004)
    for i in range(3):o.tube('walnut',[(-.30,.08+i*.08,.13+(i%2)*.07),(.30,.12+i*.06,.13+(i%2)*.07)],.045,10)
    for i in range(5):x=-.18+i*.09;o.tube('amber',[(x,.12,.18),(x+.03,.12,.30),(x-.01,.12,.42+.05*(i%2))],[.05,.03,.002],8,smooth=3)
    for i in range(4):x=-.12+i*.08;o.tube('red',[(x,.08,.20),(x+.02,.08,.28),(x,.08,.34)],[.03,.015,.002],8,smooth=3)
    books(o,.35,.70,.05,.40,1.22,.20,6)
def stove(o):
    """Salamandra de hierro con caño a techo."""
    o.lathe('black',[(.16,.08),(.25,.10),(.27,.14),(.27,.70),(.24,.76),(.10,.80),(.07,.80)],(0,0,0),36)
    for a in(0,120,240):
        r=math.radians(a);o.tube('black',[(.2*math.cos(r),.2*math.sin(r),.10),(.24*math.cos(r),.24*math.sin(r),0)],[.02,.016],8)
    with o.at(0,-.27,.36,rx=90):o.lathe('black',[(.13,0),(.13,.012),(.10,.016)],n=28);o.cyl('glass',0,0,.10,.015,.02,28)
    with o.at(0,-.27,.36,rx=90):o.cyl('amber',0,0,.08,.005,.012,24)
    o.cyl('black',0,0,.065,.80,2.60,20);o.ring('black',(0,0,1.30),.067,.006,'z',20,5)
    o.box('stone',-.42,.42,-.42,.42,0,.03,.004)
def sideboard(o):
    drawers(o,1.8,.45,.80,4,1,'walnut',.18,False)
    o.lathe('ceramic',[(.05,0),(.09,.08),(.08,.22),(.04,.30),(.045,.33)],(-.60,0,.80+.0),28)
    for i in range(5):a=i*1.2;o.tube('green',[(-.60,0,1.12),(-.60+.12*math.cos(a),.12*math.sin(a),1.38)],[.004,.003],5,smooth=0)
    books(o,.25,.70,-.12,.10,.80,.26,3);bowl(o,-.05,0,.80,.12,'ceramic')
def mirror_floor(o):
    o.box('oak',-.32,.32,-.02,.02,.02,1.72,.006);o.box('glass',-.28,.28,-.024,-.02,.06,1.68,.002);o.box('chrome',-.28,.28,-.022,-.019,.06,1.68,.001)
    with o.at(0,.18,0):o.tube('oak',[(0,0,0),(0,-.16,1.2)],.012,8)
def ficus(o):
    o.lathe('linen',[(.15,0),(.17,.02),(.21,.38),(.20,.40),(.18,.40),(.17,.34)],n=36)
    o.tube('walnut',[(0,0,.34),(.02,.01,.9),(-.02,.02,1.3)],[.022,.015,.01],8,smooth=3)
    R=random.Random(11)
    for b in range(7):
        a=b*2.6;z=.95+b*.11;L=.22+.12*R.random();e=(L*math.cos(a),L*math.sin(a),z+.12);o.tube('walnut',[(0,0,z),e],[.009,.005],6)
        for i in range(22):
            t=R.random();q=R.random()*6.28;r=.04+.13*R.random();c=(e[0]*t+r*math.cos(q),e[1]*t+r*math.sin(q),z+.12*t+(R.random()-.4)*.22)
            with o.at(*c,rz=math.degrees(q),ry=25+R.random()*45):o.ball('green',(0,0,0),.06,8,5,1,.55,.14)
def kentia(o):
    """Palmera kentia en canasto."""
    o.lathe('amber',[(.17,0),(.18,.02),(.21,.32),(.20,.34),(.19,.34),(.18,.30)],n=36)
    for i in range(14):o.ring('walnut',(0,0,.04+i*.022),.18+i*.0022,.003,'z',36,4) if i%3==0 else None
    o.cyl('walnut',0,0,.185,.28,.30,24)
    R=random.Random(5)
    for i in range(11):
        a=i*2.39;L=.9+.5*R.random();e=.9+.4*R.random()
        pts=[(0,0,.30),(L*.25*math.cos(a),L*.25*math.sin(a),.30+e*.9),(L*.6*math.cos(a),L*.6*math.sin(a),.30+e*1.15),(L*math.cos(a),L*math.sin(a),.30+e*.95)]
        o.tube('green',pts,[.008,.006,.004,.002],5,smooth=4)
        for k in range(6):
            t=.35+k*.11
            P=[pts[1][j]+(pts[3][j]-pts[1][j])*t for j in range(3)];P[2]=.30+e*(.9+.25*math.sin(math.pi*t))
            for s in(-1,1):
                with o.at(*P,rz=math.degrees(a)+s*62,ry=32):o.ball('green',(.11,0,0),.12,8,5,1,.2,.05)
def tripod_lamp(o):
    for a in(90,210,330):
        r=math.radians(a);o.tube('walnut',[(.28*math.cos(r),.28*math.sin(r),0),(0,0,1.30)],[.014,.011],8)
    o.lathe('linen',[(.20,1.28),(.21,1.28),(.17,1.58),(.16,1.58)],n=36);o.cyl('white',0,0,.16,1.57,1.58,36);o.ball('white',(0,0,1.40),.04,12,7)
def coat_stand(o):
    o.cyl('black',0,0,.18,0,.025,32,.006);o.cyl('walnut',0,0,.02,.02,1.78,14);o.ball('walnut',(0,0,1.79),.03,12,7)
    for k,z in((0,1.68),(1,1.52)):
        for i in range(4):a=math.radians(i*90+k*45);o.tube('walnut',[(0,0,z),(.10*math.cos(a),.10*math.sin(a),z+.06),(.14*math.cos(a),.14*math.sin(a),z+.10)],.008,6,smooth=3)
    with o.at(.12,0,1.30):o.soft('blue',-.13,.13,-.07,.07,-.50,.30,.4,16,8)
    with o.at(-.08,-.08,1.50,rz=40):o.lathe('amber',[(.12,0),(.12,.01),(.09,.06),(.08,.12),(.0,.13)],n=24)
def condenser(o):
    """Unidad exterior de aire acondicionado sobre ménsulas."""
    o.box('white',-.42,.42,-.15,.15,.08,.66,.01,2)
    with o.at(-.08,-.152,.37,rx=90):
        o.ring('grey',(0,0,0),.22,.012,'z',36,6)
        o.cyl('black',0,0,.215,-.002,.0,32)
        for i in range(9):y=-.20+i*.05;w=math.sqrt(max(0,.215**2-y*y));o.box('grey',-w,w,y-.004,y+.004,.0,.006,.001)
    for i in range(14):z=.12+i*.037;o.box('grey',.24,.40,-.155,-.148,z,z+.014,.002)
    for x in(-.36,.36):o.box('steel',x-.02,x+.02,-.20,.18,0,.08,.004)
    o.tube('chrome',[(.40,.10,.25),(.48,.10,.25),(.48,.10,.0)],.008,8);o.tube('black',[(.40,.05,.30),(.50,.05,.30),(.50,.05,0)],.012,8)

# ---------- comedor ----------
def round_table(o):
    o.lathe('oak',[(.55,.73),(.555,.735),(.555,.755),(.55,.76)],n=56);o.lathe('oak',[(.06,.0),(.30,.0),(.30,.03),(.06,.06),(.05,.70),(.12,.73)],n=32)
    for i in range(4):
        a=math.radians(45+i*90);chair(o,.70*math.cos(a),.70*math.sin(a),math.degrees(a)+90)
        x,y=.38*math.cos(a),.38*math.sin(a);plate(o,x,y,.76);wineglass(o,x+.10*math.cos(a+1.2),y+.10*math.sin(a+1.2),.76)
    bowl(o,0,0,.76,.12);[o.ball(['red','amber','green','red'][i],(-.04+i*.03,.02*(i%2),.80),.032,12,7) for i in range(4)]
def square_table(o):
    o.box('walnut',-.45,.45,-.45,.45,.73,.76,.008,2);o.legs('walnut',-.40,.40,-.40,.40,.73,.025,0,.02);o.box('walnut',-.40,.40,-.40,.40,.66,.73,.006)
    for i in range(4):a=i*90;r=math.radians(a);chair(o,.62*math.cos(r),.62*math.sin(r),a+90,'blue')
def bar_stool(o):
    o.lathe('black',[(.02,0),(.20,0),(.20,.012),(.03,.03)],n=32);o.cyl('chrome',0,0,.025,.03,.68,14);o.ring('chrome',(0,0,.30),.16,.008,'z',32,6)
    for a in(0,90,180,270):r=math.radians(a);o.tube('chrome',[(0,0,.30),(.16*math.cos(r),.16*math.sin(r),.30)],.006,6)
    o.cyl('black',0,0,.06,.66,.69,20);o.soft('walnut',-.20,.20,-.20,.20,.68,.76,.32,28,7)
def upholstered_chair(o):
    o.legs('walnut',-.19,.19,-.20,.18,.44,.018,.02,.013);o.soft('linen',-.23,.23,-.24,.22,.42,.52,.3,22,7)
    with o.at(0,.20,.50,rx=-8):o.box('linen',-.22,.22,-.035,.035,0,.46,.03,3)
def china_cabinet(o):
    W,D=1.0,.42;drawers(o,W,D,.80,2,1,'walnut',.12,False)
    o.box('walnut',-W/2,W/2,-D/2+.04,D/2,.80,2.0,.006);o.box('walnut',-W/2-.02,W/2+.02,-D/2+.02,D/2+.01,1.98,2.04,.006,2)
    for s in(-1,1):o.box('glass',min(0,s*W/2-s*.03),max(0,s*W/2-s*.03),-D/2+.035,-D/2+.04,.84,1.96,.002);o.box('walnut',s*W/2-.03 if s>0 else -W/2,s*W/2 if s>0 else -W/2+.03,-D/2+.02,-D/2+.045,.80,1.98,.004)
    o.box('walnut',-.015,.015,-D/2+.02,-D/2+.045,.80,1.98,.003)
    for z in(1.18,1.56):o.box('glass',-W/2+.03,W/2-.03,-D/2+.06,D/2-.02,z,z+.008,.002)
    for k,z in enumerate((.84,1.19,1.57)):
        for i in range(5):
            x=-.38+i*.19
            if k==0:plate(o,x,.10,z,.11)
            elif k==1:wineglass(o,x,-.02,z);wineglass(o,x+.07,.08,z)
            else:o.lathe('ceramic',[(.04,0),(.05,.03),(.045,.13),(.025,.16),(.03,.19)],(x,.02,z),20)
# ---------- dormitorio ----------
def king(o):
    bed(o,1.8,2.0,True,'walnut','amber')
    o.box('linen',-1.0,1.0,1.01,1.11,.30,1.25,.06,3)
    for i in range(4):
        for j in range(3):o.ball('linen',(-.75+i*.5,1.005,.55+j*.28),.012,8,5)
def queen_upholstered(o):
    bed(o,1.6,2.0,True,'white','blue')
    o.soft('grey',-.95,.95,1.0,1.12,.25,1.30,.25,24,9)
def trundle(o):
    """Cama marinera: una plaza con cajones y carrito de segunda cama."""
    bed(o,.8,1.9,False,'white','toyblue')
    o.box('white',-.48,.48,-.99,.97,.0,.30,.008);o.box('white',-.45,.45,-1.01,-.99,.03,.27,.004)
    for i,x in enumerate((-.43,.0)):o.box('white',x,x+.43,-1.03,-1.01,.04,.26,.004);o.handle(x+.17,x+.26,-1.03,.20,'oak')
def dressing_table(o):
    o.box('white',-.55,.55,-.22,.22,.74,.77,.006);o.legs('oak',-.50,.50,-.18,.18,.74,.018,.0,.015)
    for x in(-.52,.18):o.box('white',x,x+.34,-.21,.21,.60,.74,.006);o.handle(x+.13,x+.21,-.21,.67,'oak')
    with o.at(0,.20,1.22,rx=90):o.cyl('glass',0,0,.355,-.004,.004,48)
    o.ring('oak',(0,.20,1.22),.36,.016,'y',48,8)
    o.box('oak',-.03,.03,.18,.22,.77,.90,.004)
    for i in range(3):o.lathe(['red','amber','glass'][i],[(.02,0),(.022,.06),(.008,.075),(.01,.09)],(-.35+i*.06,.05,.77),14)
    o.lathe('oak',[(.18,0),(.18,.012),(.03,.03),(.03,.40),(.17,.42)],(0,-.45,0),28);o.soft('linen',-.18,.18,-.63,-.27,.40,.48,.35,24,7)
def walk_in(o):
    """Vestidor abierto: barral con ropa, estantes, cajonera y zapatero."""
    W,D,H=1.8,.60,2.40;o.box('oak',-W/2,W/2,D/2-.015,D/2,0,H,.002)
    for x in(-W/2,-.30,.30,W/2-.025):o.box('oak',x,x+.025,-D/2,D/2-.01,0,H,.004)
    o.box('oak',-W/2,W/2,-D/2,D/2-.01,H-.025,H,.003)
    o.tube('chrome',[(-W/2+.03,0,1.95),(-.30,0,1.95)],.012,10);o.tube('chrome',[(-W/2+.03,0,1.00),(-.30,0,1.00)],.012,10)
    cols=['blue','linen','red','grey','white','black','amber','toyblue']
    for row,z in((0,1.95),(1,1.00)):
        for i in range(9):
            x=-W/2+.08+i*.064;c=cols[(i+row*3)%8];L=.70 if row==0 and i%3==0 else .45
            o.tube('chrome',[(x,0,z),(x,0,z-.05)],.003,4);o.soft(c,x-.016,x+.016,-.21,.21,z-L,z-.04,.45,14,7)
    for z in(.45,.85,1.25,1.65,2.05):o.box('oak',-.275,.275,-D/2+.01,D/2-.02,z,z+.022,.003)
    for k,z in enumerate((.475,.875,1.275,1.675)):
        for i in range(3):x=-.20+i*.20;o.box(cols[(i+k)%8],x-.08,x+.08,-.18,.12,z,z+.04+.012*((i+k)%3),.01)
    books(o,-.24,.24,-.18,.10,2.072,.24,4,fill=.6)
    for z in(0,.30,.60):o.box('white',.34,W/2-.04,-D/2,D/2-.03,z+.03,z+.28,.006);o.handle(.52,.68,-D/2,z+.20,'chrome')
    for i,z in enumerate((1.05,1.30)):
        o.tube('chrome',[(.33,-.20,z),(W/2-.03,-.20,z-.08)],.006,6)
        for j in range(4):x=.40+j*.12;o.box(['black','red','blue','grey'][(i+j)%4],x-.04,x+.04,-.24,.05,z-.03+(.0 if True else 0),z+.05,.02,2)
def tallboy(o):drawers(o,.60,.45,1.30,1,6,'white',.12,False);o.lathe('ceramic',[(.04,0),(.06,.05),(.05,.16),(.03,.20)],(-.15,0,1.30),20)
def bed_bench(o):
    o.box('walnut',-.70,.70,-.20,.20,.38,.42,.006);o.soft('linen',-.70,.70,-.20,.20,.40,.48,.3,30,7)
    for x in(-.62,.62):
        for y in(-.15,.15):o.cyl('walnut',x,y,.02,0,.38,12)
    o.box('walnut',-.62,.62,-.14,.14,.10,.12,.004);books(o,-.40,.20,-.10,.10,.12,flat=True,seed=7)

# ---------- oficina ----------
def office_chair(o,mat='black',x=0,y=0,rz=0):
    with o.at(x,y,0,rz=rz):
        for i in range(5):
            a=math.radians(90+i*72);c,s=math.cos(a),math.sin(a);o.tube('chrome',[(0,0,.10),(.30*c,.30*s,.07)],[.022,.014],8);o.ball('black',(.30*c,.30*s,.035),.032,10,6,1,.5,1)
        o.cyl('chrome',0,0,.025,.09,.42,14);o.cyl('black',0,0,.04,.10,.30,14)
        o.box('black',-.20,.20,-.18,.20,.42,.46,.01);o.soft(mat,-.25,.25,-.24,.24,.44,.53,.3,24,7)
        for s in(-1,1):o.tube('black',[(s*.21,0,.46),(s*.24,.02,.66),(s*.24,-.14,.66)],.012,8);o.box('black',s*.24-.03,s*.24+.03,-.20,.04,.65,.68,.012,2)
        o.tube('black',[(0,.20,.46),(0,.26,.60)],.02,8)
        with o.at(0,.27,.62,rx=-12):o.soft(mat,-.23,.23,-.04,.04,0,.52,.3,24,8)
def l_desk(o):
    """Escritorio en L con monitor, teclado y cajonera."""
    o.box('white',-.80,.80,-.35,.35,.72,.745,.005);o.box('white',.45,.80,-1.40,-.35,.72,.745,.005)
    for x,y in((-.76,-.31),(-.76,.31)):o.box('steel',x-.025,x+.025,y-.025,y+.025,0,.72,.004)
    o.box('steel',.73,.78,-1.38,-1.33,0,.72,.004);o.box('steel',.47,.52,-1.38,-1.33,0,.72,.004)
    with o.at(.30,0,0):drawers(o,.40,.55,.60,1,3,'white',.04,False)
    o.box('black',-.32,.32,.20,.24,1.0,1.36,.008);o.box('screen',-.31,.31,.196,.20,1.01,1.35,.004);o.box('black',-.02,.02,.24,.27,.745,1.10,.004);o.box('black',-.12,.12,.15,.30,.745,.755,.006)
    o.box('grey',-.22,.22,-.12,.03,.745,.765,.004);o.soft('black',.30,.37,-.10,.0,.745,.775,.4,14,6)
    mug(o,-.55,-.05,.745,'amber');books(o,-.75,-.55,.05,.28,.745,.25,2);o.ball('green',(.62,-1.20,.86),.09,12,7);o.lathe('stone',[(.06,0),(.08,.11),(.07,.12)],(.62,-1.20,.745),20)
    office_chair(o,'blue',-.05,-.65,180)
def meeting(o):
    o.box('walnut',-1.20,1.20,-.55,.55,.72,.75,.01,2)
    for x in(-.85,.85):o.box('steel',x-.04,x+.04,-.40,.40,0,.72,.006)
    o.box('steel',-.85,.85,-.03,.03,.10,.16,.004)
    for i,x in enumerate((-.70,0,.70)):
        for s in(-1,1):office_chair(o,'grey',x,s*.85,180 if s<0 else 0)
        o.box('linen',x-.11,x+.11,-.35,-.20,.75,.752,.001);o.box('linen',x-.11,x+.11,.20,.35,.75,.752,.001)
    bottle(o,0,.05,.75,'glass',lab='white');[wineglass(o,-.15+i*.1,-.08,.75,False) for i in range(3)]
def filing(o):
    o.box('grey',-.235,.235,-.31,.31,0,1.32,.006)
    for i in range(4):z=.04+i*.32;o.box('grey',-.225,.225,-.325,-.31,z,z+.30,.004);o.handle(-.06,.06,-.325,z+.24,'chrome');o.box('white',-.04,.04,-.328,-.325,z+.17,z+.21,.002)
def metal_shelf(o):
    for x in(-.44,.44):
        for y in(-.19,.19):o.box('steel',x-.02,x+.02,y-.02,y+.02,0,2.0,.002)
    for z in(.10,.55,1.0,1.45,1.95):o.box('steel',-.45,.45,-.20,.20,z,z+.025,.003)
    cols=['amber','linen','blue','grey']
    for k,z in enumerate((.125,.575,1.025,1.475)):
        for i in range(3):x=-.30+i*.30;h=.28 if (i+k)%2 else .22;o.box(cols[(i+k)%4] if k!=1 else 'amber',x-.13,x+.13,-.17,.17,z,z+h,.006);o.box('white',x-.05,x+.05,-.172,-.17,z+.08,z+.14,.001)
def water_cooler(o):
    o.box('white',-.16,.16,-.16,.16,0,.98,.02,2);o.box('grey',-.08,.08,-.163,-.16,.60,.80,.004)
    for x,c in((-.04,'red'),(.04,'toyblue')):o.box(c,x-.012,x+.012,-.19,-.16,.74,.77,.004)
    o.box('grey',-.09,.09,-.20,-.10,.55,.565,.004)
    o.lathe('water',[(.03,.98),(.04,1.02),(.13,1.06),(.135,1.40),(.12,1.46),(.04,1.48),(.03,1.50)],n=32)

# ---------- música ----------
def grand_piano(o):
    """Piano de cola de 1,80 con tapa abierta sobre la vara, atril, lira de tres pedales y banqueta."""
    C=[(-.74,-.90),(.74,-.90),(.74,-.42),(.71,-.16),(.60,.08),(.42,.26),(.26,.42),(.17,.60),(.10,.76),(-.02,.86),(-.20,.90),(-.56,.90),(-.70,.84),(-.74,.72)]
    o.prism('black',C,.60,.95,'z');o.prism('amber',[(x*.9-.01,y*.9+.02) for x,y in C if y>-.75]+[(.62,-.70),(-.66,-.70)][::-1],.95,.956,'z')
    for i in range(22):x=-.62+i*.058;L=.82-.42*max(0,(x+.1)/.7);o.box('white',x,x+.004,-.66,-.66+L+.40,.956,.96,.001)
    with o.at(-.74,0,.955,ry=-42):o.prism('black',[(x+.74,y) for x,y in C if y>-.60]+[(1.48,-.58),(0,-.58)][::-1],.0,.022,'z')
    o.tube('black',[(.50,-.05,.95),(.48,-.05,1.50)],.008,6)
    o.box('black',-.74,.74,-.92,-.58,.95,.975,.004)
    o.box('black',-.80,.80,-1.08,-.90,.60,.66,.008)
    for sx in(-1,1):o.box('black',min(sx*.80,sx*.72),max(sx*.80,sx*.72),-1.08,-.90,.60,.78,.012,2)
    n=52;w=1.40/n
    for i in range(n):x=-.70+i*w;o.box('white',x+.0006,x+w-.0006,-1.07,-.92,.66,.678,.0015)
    for i in range(n-1):
        if (i%7) in(0,2,3,5,6):x=-.70+(i+1)*w;o.box('black',x-.0065,x+.0065,-1.01,-.92,.678,.690,.0015)
    o.box('black',-.72,.72,-.92,-.86,.66,.78,.006)
    with o.at(0,-.74,.975,rx=-14):o.box('black',-.32,.32,-.01,.01,0,.26,.004);o.box('white',-.20,-.004,-.016,-.012,.06,.24,.001);o.box('white',.004,.20,-.016,-.012,.06,.24,.001)
    for x,y in((-.66,-.82),(.66,-.82),(-.52,.74)):o.lathe('black',[(.05,0),(.04,.02),(.035,.30),(.05,.56),(.06,.60)],(x,y,0),16);o.cyl('amber',x,y,.03,0,.02,12)
    o.box('black',-.10,.10,-.84,-.80,.06,.60,.006);o.box('black',-.14,.14,-.86,-.76,.04,.08,.008)
    for i in range(3):x=-.05+i*.05;o.box('amber',x-.012,x+.012,-.92,-.84,.07,.08,.003)
    o.legs('black',-.30,.30,-1.62,-1.40,.46,.018,.01);o.box('black',-.36,.36,-1.68,-1.34,.44,.48,.008);o.soft('black',-.35,.35,-1.67,-1.35,.47,.54,.3,24,7)

SET=[('sofa-esquinero','Corner sofa','Sofá esquinero en L','sofas',corner_sofa),('sillon-orejero','Wingback armchair','Sillón orejero','chairs',wingback),('sillon-club','Leather club armchair','Sillón de cuero','chairs',club),('puf','Round pouf','Puf redondo','chairs',pouf),
('mesa-auxiliar','Side table with lamp','Mesa auxiliar con velador','tables',sidetable),('mesa-ratona-vidrio','Coffee table with glass top','Mesa ratona con tapa de vidrio','tables',coffee_rect),('alfombra','Bordered rug','Alfombra con guarda','furniture',rug),
('hogar-lena','Wood-burning fireplace','Hogar a leña','furniture',fireplace),('salamandra','Wood stove with flue','Salamandra con caño','furniture',stove),('aparador','Sideboard','Aparador','furniture',sideboard),('espejo-pie','Floor mirror','Espejo de pie','furniture',mirror_floor),
('ficus','Ficus tree in pot','Ficus en maceta','furniture',ficus),('kentia','Kentia palm in basket','Palmera kentia en canasto','furniture',kentia),('lampara-tripode','Tripod floor lamp','Lámpara de pie trípode','lighting',tripod_lamp),('perchero','Coat stand','Perchero de pie','furniture',coat_stand),
('aire-exterior','Air-conditioner outdoor unit','Unidad exterior de aire acondicionado','land',condenser),
('mesa-redonda','Round table for four','Mesa redonda para cuatro','tables',round_table),('mesa-cuadrada','Square table with four chairs','Mesa cuadrada con cuatro sillas','tables',square_table),('banqueta-alta','Bar stool','Banqueta alta','chairs',bar_stool),('silla-tapizada','Upholstered chair','Silla tapizada','chairs',upholstered_chair),('cristalero','China cabinet','Cristalero','furniture',china_cabinet),
('cama-king','King bed','Cama king','bed',king),('cama-respaldo-tapizado','Bed with upholstered headboard','Cama con respaldo tapizado','bed',queen_upholstered),('cama-marinera','Captain bed with trundle','Cama marinera con carrito','bed',trundle),('tocador','Dressing table with stool','Tocador con banqueta','bed',dressing_table),
('vestidor','Walk-in closet unit','Vestidor abierto','bed',walk_in),('sinfonier','Tall chest of drawers','Sinfonier','bed',tallboy),('banco-pie-cama','Bench for the foot of the bed','Banco de pie de cama','bed',bed_bench),
('silla-oficina','Office chair','Silla de oficina','office',lambda o:office_chair(o)),('escritorio-l','L-shaped desk with monitor','Escritorio en L con monitor','office',l_desk),('mesa-reunion','Meeting table for six','Mesa de reunión para seis','office',meeting),
('archivo','Filing cabinet','Archivo de cuatro cajones','office',filing),('estanteria-metal','Metal shelving with boxes','Estantería metálica con cajas','office',metal_shelf),('dispenser-agua','Water cooler','Dispenser de agua','office',water_cooler),
('piano-cola','Grand piano','Piano de cola','furniture',grand_piano)]
