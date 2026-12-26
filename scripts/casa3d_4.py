"""Baño, cocina, lavadero, exterior y accesibilidad: segunda tanda (26 dic 2026). Dibujo propio a medida real; frente hacia -y, pared en +y."""
import math,random
from casa3d_kit import *
from casa3d_1 import books,drawers,chair,plate,bowl,wineglass,bottle,mug,counter,front,burners,pot,pan,toilet,washer
from casa3d_2 import plantpot

# ---------- baño ----------
def wall_toilet(o):
    """Inodoro suspendido con placa de descarga empotrada."""
    o.box('white',-.30,.30,.16,.20,0,1.12,.004);o.box('chrome',-.12,.12,.155,.162,.98,1.10,.006);o.box('white',-.05,.0,.151,.156,1.02,1.06,.004);o.box('white',.01,.06,.151,.156,1.02,1.06,.004)
    squircle(o,'ceramic',[(.10,.15,.12),(.15,.21,.16),(.175,.25,.30),(.18,.265,.395),(.18,.265,.405),(.15,.23,.405),(.12,.19,.34),(.06,.09,.26),(.05,.08,.26)],(0,-.11,0),40,.85)
    o.box('ceramic',-.16,.16,-.02,.16,.18,.40,.04,3)
    with o.at(0,.10,.415,rx=80):squircle(o,'white',[(.168,.24,-.012),(.176,.248,0),(.176,.248,.012),(.16,.23,.02)],(0,.24,0),36,.85)
    o.rings('white',[np.array([(a*math.copysign(abs(math.cos(2*math.pi*i/36))**.85,math.cos(2*math.pi*i/36)),-.11+b*math.copysign(abs(math.sin(2*math.pi*i/36))**.85,math.sin(2*math.pi*i/36)),z) for i in range(36)]) for a,b,z in((.18,.262,.405),(.18,.264,.418),(.17,.25,.425),(.12,.19,.425),(.11,.18,.414),(.11,.18,.405),(.18,.262,.405))],False)
    o.cyl('water',0,-.10,.06,.26,.28,20)
def pedestal_basin(o):
    o.lathe('ceramic',[(.10,0),(.11,.02),(.08,.30),(.075,.62),(.09,.70)],(0,.08,0),28)
    squircle(o,'ceramic',[(.10,.08,0),(.20,.16,.06),(.26,.21,.15),(.275,.225,.20),(.275,.225,.215),(.255,.205,.215),(.22,.17,.17),(.07,.06,.10),(.04,.04,.10)],(0,.0,.66),44,.7)
    o.box('ceramic',-.27,.27,.13,.23,.80,.875,.02,2);o.tap(0,.17,.875,.20,.12);o.cyl('chrome',0,0,.018,.76,.766,14)
    o.box('white',-.30,.30,.22,.24,1.05,1.75,.05,3);o.box('glass',-.285,.285,.214,.222,1.065,1.735,.04,3)
def double_vanity(o):
    W=1.4;o.box('walnut',-W/2,W/2,-.25,.25,.20,.82,.006)
    for i in range(4):x0=-W/2+i*W/4;o.box('walnut',x0+.006,x0+W/4-.006,-.268,-.248,.21,.81,.004);o.pull(x0+W/4-.05 if i%2==0 else x0+.05,-.268,.62,.74,'chrome')
    o.box('stone',-W/2-.01,W/2+.01,-.27,.26,.82,.85,.004)
    for x in(-.35,.35):
        o.lathe('ceramic',[(.06,0),(.15,.02),(.20,.08),(.205,.14),(.19,.14),(.17,.09),(.05,.04),(.02,.04)],(x,-.03,.85),40);o.tap(x,.19,.85,.28,.17)
    o.box('black',-W/2,W/2,.23,.25,1.15,1.95,.01);o.box('glass',-W/2+.02,W/2-.02,.224,.232,1.17,1.93,.006)
    for x in(-.63,.63):o.cyl('amber',x,.19,.03,1.40,1.70,16)
    for i,m in enumerate(('white','toyblue','green')):o.lathe(m,[(.03,0),(.032,.12),(.014,.14),(.014,.17)],(-.05+i*.07,.10,.85),16)
    o.legs('black',-W/2+.04,W/2-.04,-.21,.21,.20,.016)
def built_tub(o):
    """Bañera empotrada con frente revestido, grifería de pared y mampara rebatible."""
    W,D=1.60,.72
    o.box('white',-W/2,W/2,-D/2,-D/2+.03,0,.54,.004);o.box('white',-W/2,-W/2+.03,-D/2,D/2,0,.54,.004);o.box('white',W/2-.03,W/2,-D/2,D/2,0,.54,.004)
    e=lambda v,q=.4:math.copysign(abs(v)**q,v);hole=[(.70*e(math.cos(t)),.30*e(math.sin(t))) for t in np.linspace(0,2*math.pi,56,endpoint=False)]
    o.prism('stone',[(-W/2-.02,-D/2-.02),(W/2+.02,-D/2-.02),(W/2+.02,D/2),(-W/2-.02,D/2)],.54,.57,'z',holes=[hole[::-1]])
    squircle(o,'ceramic',[(.70,.30,.50),(.70,.30,.57),(.66,.27,.57),(.62,.24,.16),(.50,.17,.12),(.2,.06,.12)],(0,0,0),56,.4)
    squircle(o,'water',[(.62,.25,.38),(.645,.265,.42)],(0,0,0),56,.4)
    o.box('white',-W/2,W/2,D/2,D/2+.02,.57,2.10,.004)
    o.box('chrome',-.08,.08,D/2-.02,D/2,1.05,1.10,.01);o.tube('chrome',[(0,D/2-.01,.82),(0,D/2-.09,.82),(0,D/2-.12,.78)],.014,10,smooth=3)
    o.tube('chrome',[(-.4,D/2-.02,1.0),(-.4,D/2-.02,1.85)],.01,8);o.cyl('chrome',-.4,D/2-.08,.06,1.86,1.88,24);o.tube('chrome',[(-.4,D/2-.02,1.86),(-.4,D/2-.08,1.87)],.01,8)
    o.box('glass',-W/2+.04,-W/2+.80,-D/2+.06,-D/2+.07,.57,1.95,.002);o.box('chrome',-W/2+.02,-W/2+.05,-D/2+.04,-D/2+.09,.57,1.95,.004)
    o.lathe('linen',[(.03,0),(.032,.06),(.028,.06)],(.66,.25,.57),16)
def walkin_shower(o):
    W,D=1.2,.9;o.box('stone',-W/2,W/2,-D/2,D/2,0,.03,.006);o.box('chrome',-W/2+.05,W/2-.05,D/2-.10,D/2-.05,.03,.032,.001)
    o.box('glass',-W/2,.25,-D/2+.01,-D/2+.02,.03,2.0,.002);o.box('chrome',-W/2,.25,-D/2+.005,-D/2+.025,1.98,2.0,.002);o.tube('chrome',[(.25,-D/2+.015,2.0),(.25,D/2,2.0)],.008,8)
    o.box('white',-W/2,W/2,D/2,D/2+.02,.03,2.2,.004);o.box('white',-W/2-.02,-W/2,-D/2,D/2+.02,.03,2.2,.004)
    with o.at(.2,D/2-.25,2.14):o.cyl('chrome',0,0,.15,-.012,0,40,.003)
    o.tube('chrome',[(.2,D/2,2.2),(.2,D/2-.25,2.2),(.2,D/2-.25,2.14)],.01,8)
    o.box('chrome',.12,.28,D/2-.03,D/2,1.0,1.06,.01);o.box('stone',-.58,-.20,D/2-.11,D/2,1.10,1.12,.003)
    for i,m in enumerate(('amber','white','toyblue')):o.lathe(m,[(.028,0),(.03,.14),(.012,.155),(.012,.18)],(-.50+i*.09,D/2-.06,1.12),16)
def spa(o):
    """Hidromasaje esquinero de 1,40 con hidrojets y almohadones."""
    S=1.40;h=S/2;P=[(-h,-h),(h-.35,-h),(h,-h+.35),(h,h),(-h,h)];c=(-.04,.04);R=.56
    o.box('white',-h,h-.35,-h,-h+.03,0,.55,.004);o.box('white',h-.03,h,-h+.35,h,0,.55,.004);o.prism('white',[(h-.35,-h),(h,-h+.35),(h-.03,-h+.35),(h-.35,-h+.03)],0,.55,'z')
    hole=[(c[0]+R*math.cos(t),c[1]+R*math.sin(t)) for t in np.linspace(0,2*math.pi,48,endpoint=False)]
    o.prism('stone',[(x*1.02,y*1.02) for x,y in P],.55,.58,'z',holes=[hole[::-1]])
    o.lathe('ceramic',[(R,.50),(R,.586),(R-.04,.586),(R-.10,.20),(R-.25,.12),(.05,.12)],(c[0],c[1],0),48)
    o.lathe('water',[(R-.085,.36),(R-.07,.42),(.0,.42)],(c[0],c[1],0),48)
    for a in(0,72,144,216,288):o.ball('chrome',(c[0]+(R-.09)*math.cos(math.radians(a)),c[1]+(R-.09)*math.sin(math.radians(a)),.30),.02,10,6)
    for a in(90,180):
        with o.at(c[0]+(R+.04)*math.cos(math.radians(a)),c[1]+(R+.04)*math.sin(math.radians(a)),.61,rz=a+90):o.soft('grey',-.14,.14,-.05,.05,-.035,.035,.4,16,6)
    o.cyl('chrome',.52,.52,.03,.58,.60,16);o.tube('chrome',[(.52,.52,.60),(.52,.52,.72),(.44,.44,.74)],.012,8,smooth=3)
def column_cabinet(o):
    o.box('white',-.175,.175,-.15,.15,.10,1.70,.006);o.legs('chrome',-.14,.14,-.12,.12,.10,.012)
    for z0,z1 in((.11,.80),(.82,1.69)):o.box('white',-.17,.17,-.168,-.148,z0,z1,.004);o.pull(.12,-.168,z1-.18,z1-.06,'chrome')
def accessible_wc(o):
    """Inodoro accesible: barra fija en L sobre la pared lateral y barra rebatible del lado de la transferencia, con placas de fijación."""
    o.box('white',-.50,.55,.32,.34,0,1.6,.004);o.box('white',-.52,-.50,-.50,.34,0,1.6,.004)
    with o.at(0,.10,0):toilet(o)
    o.tube('steel',[(-.50,.20,.75),(-.46,.20,.75),(-.46,-.45,.75),(-.50,-.45,.75)],.017,10);o.tube('steel',[(-.46,-.10,.75),(-.46,-.10,1.45),(-.50,-.10,1.45)],.017,10)
    o.box('steel',.34,.42,.30,.32,.66,.90,.01);o.box('grey',.30,.42,.25,.31,.80,.84,.008)
    o.tube('steel',[(.36,.29,.82),(.36,-.45,.82),(.36,-.47,.80),(.36,-.47,.72),(.36,-.45,.70),(.36,.29,.70)],.017,10)
def urinal(o):
    o.box('white',-.30,.30,.16,.18,0,1.4,.004)
    squircle(o,'ceramic',[(.12,.10,.48),(.17,.15,.50),(.18,.17,.70),(.17,.165,1.0),(.14,.14,1.08),(.12,.12,1.08),(.15,.13,.98),(.155,.14,.70),(.13,.11,.53)],(0,.06,0),36,.7)
    o.cyl('chrome',0,.15,.02,1.10,1.24,12);o.box('chrome',-.04,.04,.14,.16,1.22,1.28,.01)
# ---------- cocina ----------
def dishwasher(o):
    o.box('white',-.30,.30,-.28,.30,.0,.82,.01);o.box('steel',-.298,.298,-.30,-.28,.08,.82,.006);o.handle(-.18,.18,-.30,.74,'chrome');o.box('screen',.10,.26,-.302,-.298,.77,.80,.003);o.box('black',-.29,.29,-.30,-.27,0,.08,.004)
def range_cooker(o):
    """Cocina de pie de 60 con horno visor y cuatro hornallas."""
    o.box('steel',-.30,.30,-.30,.30,.0,.86,.006);o.box('black',-.29,.29,-.31,-.29,.0,.10,.004)
    o.box('steel',-.29,.29,-.315,-.30,.12,.70,.006);o.box('glass',-.22,.22,-.318,-.314,.22,.60,.01,2);o.box('screen',-.21,.21,-.312,-.30,.23,.59,.006)
    o.handle(-.22,.22,-.315,.66,'chrome');o.box('black',-.29,.29,-.31,-.29,.72,.86,.004)
    for i in range(5):
        with o.at(-.22+i*.11,-.31,.79,rx=90):o.cyl('chrome',0,0,.018,0,.025,16,.004)
    burners(o,0,0,.86);o.box('steel',-.30,.30,.26,.30,.86,1.0,.004)
    pot(o,-.15,.12,.894,.09,.11)
def tall_oven(o):
    o.box('white',-.30,.30,-.30,.30,0,2.20,.006);o.box('black',-.29,.29,-.31,-.29,0,.10,.004)
    front(o,-.30,.30,-.30,.10,.80);front(o,-.30,.30,-.30,1.62,2.18)
    o.box('steel',-.29,.29,-.31,-.30,.82,1.42,.004);o.box('screen',-.24,.24,-.314,-.31,.90,1.30,.006);o.handle(-.22,.22,-.314,1.36,'chrome')
    o.box('steel',-.29,.29,-.31,-.30,1.43,1.61,.004);o.box('screen',-.26,.10,-.314,-.31,1.46,1.58,.004);o.box('screen',.14,.25,-.314,-.31,1.50,1.56,.002)
def l_kitchen(o):
    """Cocina en L de 2,60 × 1,80 con bacha, anafe, horno, alacenas y campana."""
    D=.62;A,B=2.60,1.80
    with o.at(0,0,0):
        counter(o,A,D,0,top='stone')
        x0=-A/2
        for i,(w,k) in enumerate(((.60,'d'),(.60,'oven'),(.80,'d'),(.60,'d'))):
            if k=='oven':o.box('steel',x0+.01,x0+w-.01,-D/2+.0,-D/2+.02,.12,.70,.004);o.box('screen',x0+.06,x0+w-.06,-D/2-.004,-D/2+.002,.20,.60,.006);o.handle(x0+.08,x0+w-.08,-D/2,.65,'chrome');front(o,x0,x0+w,-D/2+.02,.72,.86,'white','h')
            else:front(o,x0,x0+w,-D/2+.02,.12,.86,'white','v',1 if i%2 else -1)
            x0+=w
        burners(o,-A/2+.90,0,.90)
        for x in(-A/2,-A/2+.60,-A/2+1.20+.30):o.box('white',x+.003,x+.597,D/2-.35,D/2,1.50,2.20,.004);o.handle(x+.21,x+.39,D/2-.355,1.55,'black')
        o.box('steel',-A/2+.62,-A/2+1.18,D/2-.50,D/2,1.55,1.62,.006);o.box('steel',-A/2+.78,-A/2+1.02,D/2-.28,D/2,1.62,2.20,.004)
    with o.at(A/2-D/2,-(B-D)/2-D/2,0,rz=90):
        counter(o,B-D,D,0,top='stone')
        front(o,-(B-D)/2,(B-D)/2,-D/2+.02,.12,.86,'white','h')
        squircle(o,'steel',[(.36,.21,.90),(.34,.19,.89),(.33,.18,.72),(.25,.12,.71)],(0,0,0),40,.45);o.tap(0,.22,.90,.32,.20)
    mug(o,.2,.05,.90,'red');bowl(o,.6,.0,.90,.11,'ceramic');[o.ball(['red','green','amber'][i],(.58+i*.04,.02*(i%2),.94),.03,12,7) for i in range(3)]
def trolley(o):
    o.box('steel',-.30,.30,-.20,.20,.84,.86,.004)
    for z in(.10,.45):o.box('steel',-.28,.28,-.18,.18,z,z+.02,.004)
    for x in(-.28,.28):
        for y in(-.18,.18):o.cyl('steel',x,y,.012,.05,.84,10);o.ball('black',(x,y,.03),.03,10,6)
    o.tube('steel',[(.30,-.12,.86),(.36,-.12,.86),(.36,.12,.86),(.30,.12,.86)],.008,6)
    for i in range(3):o.ball(['red','amber','green'][i],(-.18+i*.08,0,.155),.04,12,7)
    for i in range(4):plate(o,.12,.0,.47+i*.025,.11)
    bottle(o,-.18,.05,.47,'wine',lab='linen')
def pedal_bin(o):
    o.lathe('steel',[(.13,0),(.14,.02),(.15,.58),(.145,.60)],n=36);o.lathe('steel',[(.152,.60),(.152,.62),(.13,.645),(.02,.65)],n=36);o.box('black',-.06,.06,-.20,-.13,.01,.035,.006)
# ---------- lavadero ----------
def dryer(o):
    washer(o);o.box('grey',-.20,.20,-.304,-.298,.20,.21,.004)
def laundry_sink(o):
    o.box('white',-.32,.32,-.26,.26,0,.60,.006);front(o,-.32,.0,-.26,.06,.58,'white','v',1);front(o,.0,.32,-.26,.06,.58,'white','v',-1)
    squircle(o,'stone',[(.29,.23,.60),(.31,.25,.60),(.31,.25,.92),(.28,.22,.92),(.27,.21,.66),(.20,.15,.62),(.05,.04,.62)],(0,0,0),40,.3)
    o.box('stone',-.31,.31,.20,.26,.92,1.05,.01);o.tap(0,.23,.92,.30,.20)
def water_heater(o):
    """Termotanque de pie de 120 litros con conexiones."""
    o.lathe('white',[(.0,.0),(.22,.0),(.24,.03),(.245,.10),(.245,1.30),(.23,1.36),(.15,1.40),(.0,1.41)],n=40)
    with o.at(0,-.245,.25,rx=90):o.box('grey',-.08,.08,-.07,.07,-.01,.01,.01)
    with o.at(0,-.245,.25,rx=90):o.cyl('chrome',.0,0,.025,.01,.035,16)
    for x,c in((-.10,'toyblue'),(.10,'red')):o.tube(c,[(x,0,1.40),(x,0,1.60)],.012,8)
    o.tube('steel',[(0,.05,1.41),(0,.05,1.80)],.05,16)
    o.tube('chrome',[(.10,-.10,.15),(.10,-.30,.15)],.01,8)
def ironing(o):
    P=[(-.62,-.17),(.40,-.17),(.55,-.12),(.66,0),(.55,.12),(.40,.17),(-.62,.17)];o.prism('grey',P,.86,.89,'z');o.prism('linen',[(x*.995,y*.95) for x,y in P],.89,.895,'z')
    for s in(-1,1):o.tube('steel',[(-.40,s*.15,0),(.25,s*.13,.86)],.012,8);o.tube('steel',[(.25,s*.16,0),(-.30,s*.14,.86)],.012,8)
    o.box('steel',-.62,-.45,-.10,.10,.86,.87,.004);o.box('white',-.60,-.47,-.06,.06,.87,.93,.02,2)
def parrilla(o):
    """Parrilla de ladrillo con campana, chimenea, mesada y leñero."""
    W,D=1.60,.75;o.box('red',-W/2,W/2,-D/2,D/2,0,.80,.006)
    o.box('black',-W/2+.15,W/2-.55,-D/2-.01,D/2-.10,.25,.78,.004);o.box('walnut',-W/2+.18,W/2-.58,-D/2-.02,D/2-.12,.25,.40,.01)
    for i in range(6):o.tube('walnut',[(-W/2+.20,-D/2+.05+i*.06,.30+.06*(i%2)),(W/2-.60,-D/2+.06+i*.06,.30+.06*(i%2))],.028,8)
    o.box('stone',-W/2-.03,W/2+.03,-D/2-.05,D/2,.80,.86,.006);o.box('black',-W/2+.05,W/2-.50,-D/2,D/2-.05,.86,.92,.004)
    for i in range(16):x=-W/2+.08+i*.064;o.box('steel',x,x+.008,-D/2+.02,D/2-.08,1.02,1.03,.002)
    o.box('steel',-W/2+.06,W/2-.52,-D/2+.02,-D/2+.04,.98,1.04,.004);o.box('steel',-W/2+.06,W/2-.52,D/2-.10,D/2-.08,.98,1.04,.004)
    o.box('red',-W/2,-W/2+.08,-D/2,D/2,.86,1.80,.006);o.box('red',W/2-.46,W/2-.38,-D/2,D/2,.86,1.80,.006);o.box('red',-W/2,W/2-.38,D/2-.08,D/2,.86,1.80,.006)
    o.box('red',-W/2,W/2-.38,-D/2-.02,D/2,1.80,1.95,.006);o.box('red',-W/2+.10,W/2-.48,-D/2+.08,D/2,1.95,2.15,.006,1,.72)
    o.box('red',-.30,.05,-.12,.20,2.15,2.70,.006);o.box('stone',-.34,.09,-.16,.24,2.70,2.75,.004)
    for i in range(3):
        for j in range(3):
            if (i+j)%4!=3:o.tube('walnut',[(W/2-.32+j*.09,-D/2+.06,.10+i*.09),(W/2-.32+j*.09,D/2-.10,.10+i*.09)],.04,8)
def garden_set(o):
    """Mesa de jardín con sombrilla y cuatro sillas de teca."""
    o.lathe('oak',[(.50,.71),(.505,.715),(.505,.735),(.50,.74)],n=40)
    for a in(45,135,225,315):r=math.radians(a);o.tube('oak',[(.30*math.cos(r),.30*math.sin(r),.71),(.40*math.cos(r),.40*math.sin(r),0)],[.025,.02],8)
    o.cyl('chrome',0,0,.02,0,2.30,12)
    n=8;R=1.35;pts=[(R*math.cos(2*math.pi*i/n),R*math.sin(2*math.pi*i/n)) for i in range(n)]
    for i in range(n):
        a,b=pts[i],pts[(i+1)%n];o.add('linen',[(0,0,2.32),(a[0],a[1],1.95),(b[0],b[1],1.95),(0,0,2.30),(a[0],a[1],1.94),(b[0],b[1],1.94)],[(0,1,2),(3,5,4),(0,3,4),(0,4,1),(1,4,5),(1,5,2),(2,5,3),(2,3,0)])
        o.tube('chrome',[(0,0,2.29),(a[0]*.98,a[1]*.98,1.94)],.006,5)
    o.ball('chrome',(0,0,2.34),.03,10,6)
    for i in range(4):
        a=math.radians(i*90);x,y=.78*math.cos(a),.78*math.sin(a)
        with o.at(x,y,0,rz=i*90+90):
            o.legs('oak',-.20,.20,-.20,.20,.42,.02,.0,.018);o.box('oak',-.23,.23,-.22,.22,.42,.45,.006)
            for s in(-1,1):o.tube('oak',[(s*.20,-.20,.42),(s*.21,-.25,.86)],.016,8);o.tube('oak',[(s*.22,-.18,.62),(s*.22,.20,.62),(s*.22,.20,.42)],.014,8)
            for z in(.62,.72,.82):o.box('oak',-.21,.21,-.24+(z-.62)*.1,-.22+(z-.62)*.1,z,z+.06,.006)
def lounger(o):
    """Reposera de teca con colchoneta, respaldo reclinado y ruedas."""
    L=1.95;o.box('oak',-.33,.33,-L/2,L/2,.26,.30,.006)
    for x in(-.31,.31):
        for y in(-L/2+.08,L/2-.10):o.box('oak',x-.03,x+.03,y-.03,y+.03,0,.28,.004)
    for i in range(10):y=-L/2+.08+i*.12;o.box('oak',-.30,.30,y,y+.08,.30,.32,.004)
    o.soft('white',-.30,.30,-L/2+.06,.30,.31,.37,.25,24,6)
    with o.at(0,.30,.33,rx=48):o.soft('white',-.30,.30,0,.65,-.03,.04,.25,24,6);o.box('oak',-.30,.30,.0,.62,-.05,-.03,.004)
    with o.at(0,.30,.33,rx=48):o.soft('amber',-.20,.20,.48,.62,.03,.11,.4,16,6)
    for x in(-.34,.34):
        with o.at(x,L/2-.10,.08,ry=90):o.cyl('rubber',0,0,.08,-.02,.02,20)
def garden_bench(o):
    o.box('oak',-.75,.75,-.22,.22,.44,.47,.004)
    for i in range(4):y=-.21+i*.11;o.box('oak',-.75,.75,y,y+.09,.45,.48,.006)
    for s in(-1,1):
        o.tube('black',[(s*.68,-.24,0),(s*.68,-.22,.45),(s*.70,-.22,.66),(s*.70,.10,.66)],.02,8,smooth=2);o.tube('black',[(s*.68,.24,0),(s*.68,.22,.45),(s*.68,.28,.90)],.02,8)
    for z in(.60,.72,.84):
        with o.at(0,.24+(z-.6)*.15,z,rx=-12):o.box('oak',-.75,.75,-.012,.012,0,.09,.006)
def big_planter(o):
    o.box('stone',-.40,.40,-.40,.40,0,.60,.02,2);o.box('walnut',-.37,.37,-.37,.37,.50,.57,.004)
    R=random.Random(13)
    for i in range(46):
        x,y=(R.random()-.5)*.62,(R.random()-.5)*.62;z=.70+R.random()*.55;r=.14+R.random()*.10
        o.ball('green',(x*.9,y*.9,z),r,10,6,1,1,.85)
    o.tube('walnut',[(0,0,.55),(0,0,.80)],.03,8)
def water_tank(o):
    """Tanque de agua de 1000 litros, tricapa, sobre base."""
    o.box('stone',-.62,.62,-.62,.62,0,.12,.006)
    prof=[(0,.12),(.50,.12),(.54,.15),(.55,.24),(.56,.40),(.555,.60),(.56,.80),(.555,1.00),(.56,1.20),(.54,1.32),(.42,1.40),(.25,1.43),(.0,1.44)]
    o.lathe('black',prof,(0,0,0),40);o.cyl('black',0,0,.20,1.43,1.50,28,.01)
    for z in(.40,.80,1.20):o.ring('black',(0,0,z),.562,.012,'z',40,5)
    o.tube('steel',[(.30,.40,.20),(.30,.70,.20),(.30,.70,0)],.02,8);o.tube('steel',[(-.30,.40,1.30),(-.30,.70,1.30)],.015,8)
def hammock(o):
    """Hamaca paraguaya sobre soporte de madera."""
    L=3.0;o.box('oak',-L/2,L/2,-.05,.05,0,.08,.008)
    for s in(-1,1):
        o.box('oak',s*L/2-.10,s*L/2+.10,-.45,.45,0,.08,.008)
        o.tube('oak',[(s*(L/2-.05),0,.05),(s*(L/2-.25),0,.80),(s*(L/2-.45),0,1.25)],.045,10,smooth=2)
    P=[];T=[];n=13;Y=np.linspace(-.42,.42,9)
    for y in Y:
        for x in np.linspace(-1.15,1.15,n):P.append((x,y*(1-.55*(x/1.15)**2),1.18-.62*(1-(x/1.15)**2)))
    for j in range(8):
        for i in range(n-1):a=j*n+i;T+=[(a,a+1,a+n+1),(a,a+n+1,a+n)]
    m=len(P);P+=[(x,y,z-.012) for x,y,z in P];T+=[(c+m,b+m,a+m) for a,b,c in T]
    for j in range(8):
        a=j*n;T+=[(a,a+n,a+n+m),(a,a+n+m,a+m)];a=j*n+n-1;T+=[(a,a+m,a+n+m),(a,a+n+m,a+n)]
    for i in range(n-1):a=i;T+=[(a,a+m,a+1+m),(a,a+1+m,a+1)];a=8*n+i;T+=[(a,a+1,a+1+m),(a,a+1+m,a+m)]
    o.add('red',P,T)
    for s in(-1,1):
        for y in(-.42,0,.42):o.tube('linen',[(s*1.15,y*.45,1.18),(s*(L/2-.42),0,1.24)],.006,5)
def wheelchair(o):
    """Silla de ruedas plegable de 0,65 de ancho."""
    for s in(-1,1):
        with o.at(s*.29,.10,.30,ry=90):o.ring('black',(0,0,0),.29,.018,'z',40,8);o.ring('chrome',(0,0,0),.26,.006,'z',40,5);o.cyl('chrome',0,0,.03,-.02,.02,12)
        with o.at(s*.29,.10,.30,ry=90):
            for i in range(12):a=i*math.pi/6;o.tube('chrome',[(0,0,0),(.27*math.cos(a),.27*math.sin(a),0)],.002,4)
        with o.at(s*.22,-.36,.09,ry=90):o.cyl('black',0,0,.09,-.015,.015,20)
        o.tube('chrome',[(s*.22,-.36,.18),(s*.22,-.32,.48),(s*.24,.10,.50),(s*.24,.20,.92),(s*.24,.30,.96)],.012,8,smooth=2)
        o.tube('chrome',[(s*.22,-.32,.48),(s*.18,-.44,.12)],.01,8);o.box('black',s*.18-.07,s*.18+.07,-.50,-.40,.10,.115,.004)
        o.box('black',s*.24-.025,s*.24+.025,-.25,.12,.68,.70,.008);o.tube('chrome',[(s*.24,-.22,.50),(s*.24,-.22,.68)],.008,6);o.tube('chrome',[(s*.24,.10,.50),(s*.24,.10,.68)],.008,6)
    o.box('black',-.22,.22,-.28,.14,.49,.51,.006);o.box('black',-.22,.22,.15,.17,.55,.92,.006)
    o.tube('chrome',[(-.22,-.10,.46),(.22,.08,.46)],.008,6);o.tube('chrome',[(.22,-.10,.46),(-.22,.08,.46)],.008,6)
def stroller(o):
    """Cochecito con capota y canasto."""
    for x in(-.24,.24):
        for y in(-.36,.30):
            with o.at(x,y,.10,ry=90):o.ring('black',(0,0,0),.09 if y<0 else .11,.016,'z',28,6);o.cyl('grey',0,0,.025,-.012,.012,12)
    for s in(-1,1):o.tube('chrome',[(s*.24,-.36,.10),(s*.22,-.05,.40),(s*.22,.30,.10)],.011,8);o.tube('chrome',[(s*.22,-.05,.40),(s*.22,.40,1.00)],.011,8)
    o.tube('black',[(-.22,.40,1.0),(.22,.40,1.0)],.018,8)
    o.box('linen',-.21,.21,-.25,.25,.42,.68,.06,3);o.box('blue',-.20,.20,-.22,.22,.66,.70,.04,2)
    # capota: media cúpula plegada en cinco gajos
    n=14;P=[(.22*math.cos(t),.22-.22*math.sin(t)*math.sin(math.radians(k*18)),.68+.22*math.sin(t)*math.cos(math.radians(k*18))) for k in range(6) for t in np.linspace(0,math.pi,n)];T=[]
    for k in range(5):
        for i in range(n-1):a=k*n+i;T+=[(a,a+1,a+n+1),(a,a+n+1,a+n)]
    m=len(P);P+=[(x*.97,y,z-.01) for x,y,z in P];T+=[(c+m,b+m,a+m) for a,b,c in T]
    for k in range(5):a=k*n;T+=[(a,a+n,a+n+m),(a,a+n+m,a+m)];a=k*n+n-1;T+=[(a,a+m,a+n+m),(a,a+n+m,a+n)]
    for i in range(n-1):T+=[(i,i+m,i+1+m),(i,i+1+m,i+1)];a=5*n+i;T+=[(a,a+1,a+1+m),(a,a+1+m,a+m)]
    o.add('blue',P,T)
    for k in range(1,5):
        with o.at(0,.22,.68,rx=-(k*18)):o.tube('blue',[(.222*math.cos(t),0,.222*math.sin(t)) for t in np.linspace(0,math.pi,n)],.008,5)
    o.box('grey',-.18,.18,-.20,.20,.14,.20,.02)
SET=[('inodoro-suspendido','Wall-hung toilet','Inodoro suspendido','bath',wall_toilet),('lavatorio-pie','Pedestal basin with mirror','Lavatorio de pie con espejo','bath',pedestal_basin),('vanitory-doble','Double vanity','Vanitory doble','bath',double_vanity),
('banera-empotrada','Built-in bathtub with screen','Bañera empotrada con mampara','bath',built_tub),('ducha-abierta','Walk-in shower','Ducha abierta con vidrio fijo','bath',walkin_shower),('hidromasaje','Corner spa bath','Hidromasaje esquinero','bath',spa),
('columna-bano','Tall bathroom cabinet','Columna de baño','bath',column_cabinet),('inodoro-accesible','Accessible toilet with grab bars','Inodoro accesible con barras','bath',accessible_wc),('mingitorio','Urinal','Mingitorio','bath',urinal),
('lavavajillas','Dishwasher','Lavavajillas','kitchen',dishwasher),('cocina-pie','Freestanding cooker','Cocina de pie con horno','kitchen',range_cooker),('columna-horno','Tall oven unit','Columna de horno y microondas','kitchen',tall_oven),('cocina-l','L-shaped kitchen','Cocina en L','kitchen',l_kitchen),
('carro-cocina','Kitchen trolley','Carro de cocina','kitchen',trolley),('tacho-pedal','Pedal bin','Tacho con pedal','kitchen',pedal_bin),
('secarropas','Tumble dryer','Secarropas','bath',dryer),('pileta-lavadero','Laundry sink with cabinet','Pileta de lavadero con bajo mesada','bath',laundry_sink),('termotanque','Water heater','Termotanque de pie','bath',water_heater),('tabla-planchar','Ironing board','Tabla de planchar','furniture',ironing),
('parrilla','Brick barbecue grill','Parrilla de ladrillo','land',parrilla),('mesa-jardin','Garden table with parasol','Mesa de jardín con sombrilla','land',garden_set),('reposera','Teak sun lounger','Reposera de teca','land',lounger),
('banco-jardin','Garden bench','Banco de jardín','land',garden_bench),('macetero-grande','Large planter with shrub','Macetero grande con arbusto','land',big_planter),('tanque-agua','Water tank, 1000 litres','Tanque de agua de 1000 litros','land',water_tank),('hamaca-paraguaya','Hammock on stand','Hamaca paraguaya con soporte','land',hammock),
('silla-ruedas','Wheelchair','Silla de ruedas','other',wheelchair),('cochecito','Baby stroller','Cochecito de bebé','other',stroller)]
