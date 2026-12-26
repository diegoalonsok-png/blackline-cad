"""Dormitorio, baño y cocina con vajilla."""
import math,random
from casa3d_kit import *
def pillow(o,x,y,z,w=.62,d=.40,h=.15,mat='white',rx=0):
    with o.at(x,y,z,rx=rx):o.soft(mat,-w/2,w/2,-d/2,d/2,-h/2,h/2,.42,20,7)
def bed(o,W=1.6,L=2.0,twin=True,frame='oak',throw='blue'):
    f=W/2+.05;o.box(frame,-f,f,-L/2-.05,L/2+.02,.12,.30,.02,2)
    for x in(-f+.12,f-.12):
        for y in(-L/2+.10,L/2-.12):o.box(frame,x-.035,x+.035,y-.035,y+.035,0,.13,.008)
    o.box('linen',-W/2,W/2,-L/2,L/2,.29,.53,.05,3)
    o.box(frame,-f-.03,f+.03,L/2+.02,L/2+.09,.12,1.10,.025,2)
    n=6 if twin else 3
    for i in range(n):w=(2*f-.06)/n;o.soft('linen',-f+.03+i*w,-f+.03+(i+1)*w,L/2-.05,L/2+.06,.56,1.05,.3,18,7)
    # acolchado: cae a los costados, con doblez de sábana
    q=W/2+.025;o.box('white',-q,q,-L/2-.03,L/2-.62,.36,.60,.06,3);o.box('linen',-q-.004,q+.004,L/2-.86,L/2-.60,.40,.612,.05,3)
    o.box(throw,-q-.012,q+.012,-L/2+.10,-L/2+.62,.34,.615,.055,3)
    for x in((-W/4,W/4) if twin else (0,)):
        pillow(o,x,L/2-.20,.68,min(.70,W/2-.06 if twin else .68),.42,.16,'white',58);pillow(o,x,L/2-.34,.65,min(.62,W/2-.10 if twin else .6),.36,.14,'linen',50)
    pillow(o,0,L/2-.47,.665,.48,.28,.13,throw,55)
def bunk(o):
    for z in(.34,1.38):
        for x in(-.48,.44):o.box('oak',x,x+.04,-1.0,1.0,z-.10,z+.04,.01)
        o.box('linen',-.44,.44,-.97,.97,z-.02,z+.13,.04,2);o.box('toyblue' if z<1 else 'amber',-.455,.455,-.975,.45,z+.05,z+.165,.045,2);pillow(o,0,.74,z+.19,.56,.34,.12,'white',12)
        for y in(-1.0,.96):o.box('oak',-.48,.48,y,y+.04,z-.10,z+.04,.01);o.box('oak',-.44,.44,y+.005,y+.035,z+.22,z+.30,.008)
    for x in(-.50,.44):
        for y in(-1.02,.96):o.box('oak',x,x+.06,y,y+.06,0,1.78,.012)
    for z in(1.60,1.72):o.box('oak',.455,.485,-.42,.96,z-.03,z+.03,.008);o.box('oak',-.485,-.455,-.96,.96,z-.03,z+.03,.008)
    o.box('oak',.455,.485,-.46,-.40,1.34,1.78,.008)
    for y in(-.92,-.56):o.box('oak',.50,.535,y-.02,y+.02,0,1.50,.008)
    for i in range(5):o.box('oak',.50,.545,-.94,-.54,.24+i*.26,.275+i*.26,.008)
def crib(o):
    for y in(-.33,.33):
        o.box('white',-.65,.65,y-.018,y+.018,.86,.91,.012,2);o.box('white',-.65,.65,y-.015,y+.015,.24,.29,.01)
        for i in range(12):o.cyl('white',-.56+i*.102,y,.009,.28,.87,8)
    for x in(-.66,.66):
        o.box('oak',x-.02,x+.02,-.36,.36,.24,.98,.015,2)
        for y in(-.32,.32):o.tube('oak',[(x,y,.26),(x*1.02,y,0)],[.022,.016],10)
    o.box('linen',-.63,.63,-.31,.31,.36,.48,.03,2);o.box('toyblue',-.635,.2,-.315,.315,.40,.51,.035,2);pillow(o,.46,0,.53,.30,.40,.09)
    with o.at(.30,.05,.49,k=.62):teddy(o)
def teddy(o,fur='amber'):
    o.ball(fur,(0,0,.15),.115,18,9,1,.92,1.12);o.ball('linen',(0,-.045,.15),.078,14,8,1,.9,1.1);o.ball(fur,(0,-.01,.335),.095,18,9,1.04,.95,.95);o.ball('linen',(0,-.088,.315),.04,12,7,1,.7,.8);o.ball('black',(0,-.118,.328),.013,8,5)
    for s in(-1,1):
        o.ball(fur,(s*.078,0,.415),.036,12,7,1,.6,1);o.ball('linen',(s*.078,-.015,.415),.02,10,5,1,.5,1);o.ball('black',(s*.036,-.093,.355),.010,8,5)
        o.tube(fur,[(s*.085,-.01,.235),(s*.15,-.05,.17),(s*.165,-.075,.12)],[.04,.038,.036],10,smooth=2);o.ball(fur,(s*.167,-.08,.11),.037,10,6)
        o.tube(fur,[(s*.06,-.03,.075),(s*.09,-.13,.055),(s*.10,-.18,.055)],[.05,.047,.045],10,smooth=2);o.ball(fur,(s*.102,-.19,.06),.048,12,7,.95,.7,1.1);o.ball('linen',(s*.102,-.218,.06),.028,10,5,.95,.4,1.1)
    o.box('red',-.05,.05,-.10,-.075,.245,.275,.01)
def drawers(o,W=1.2,D=.45,H=.80,cols=2,rows=3,mat='oak',leg=.14,deco=True):
    o.box(mat,-W/2,W/2,-D/2,D/2,leg,H,.008);w=(W-.03)/cols;h=(H-leg-.03)/rows
    for c in range(cols):
        for r in range(rows):x=-W/2+.015+c*w;z=leg+.015+r*h;o.box(mat,x+.004,x+w-.004,-D/2-.018,-D/2+.002,z+.004,z+h-.004,.005);o.handle(x+w/2-.06,x+w/2+.06,-D/2-.018,z+h*.72)
    o.legs('black',-W/2+.10,W/2-.10,-D/2+.07,D/2-.07,leg,.017,.02)
    if deco:
        o.lathe('ceramic',[(.03,0),(.055,.02),(.06,.09),(.03,.15),(.024,.19),(.03,.20)],(-W/2+.2,0,H),20)
        for i in range(5):a=i*1.26;o.tube('green',[(-W/2+.2,0,H+.18),(-W/2+.2+.05*math.cos(a),.05*math.sin(a),H+.34),(-W/2+.2+.13*math.cos(a),.12*math.sin(a),H+.42)],[.003,.003,.002],5,smooth=3);o.ball('green',(-W/2+.2+.13*math.cos(a),.12*math.sin(a),H+.42),.04,10,6,1,.6,.45)
        books(o,W/2-.42,W/2-.12,-.09,.09,H,flat=True)
BK=['red','blue','amber','green','linen','black','walnut','grey']
def books(o,x0,x1,y0,y1,z,h=.24,seed=1,flat=False,fill=1):
    R=random.Random(seed)
    if flat:
        q=z
        for i in range(3):t=R.uniform(.022,.034);e=i*.012;o.box(BK[(i*3+seed)%8],x0+e,x1-e,y0+e,y1-e,q,q+t,.003);o.box('white',x0+e+.006,x1-e+.0015,y0+e-.0015,y1-e-.006,q+.004,q+t-.004,.001);q+=t
        return
    x=x0;end=x0+(x1-x0)*fill
    while x<end-.018:
        t=R.uniform(.018,.044);H=h*R.uniform(.74,.98);d=(y1-y0)*R.uniform(.74,.95);m=R.choice(BK)
        if x+t>end:break
        if R.random()<.07 and x+t+.05<end:
            with o.at(x+.012,0,z,ry=11):o.box(m,0,t,y0,y0+d,0,H*.95,.003)
            x+=t+.055;continue
        o.box(m,x,x+t-.002,y0,y0+d,z,z+H,.003);o.box('white',x+.003,x+t-.005,y0+.006,y0+d+.0015,z+.004,z+H+.0012,.0008)
        if R.random()<.45:o.box('linen' if m!='linen' else 'red',x+.001,x+t-.003,y0-.0012,y0+.004,z+H*.72,z+H*.80,.0006)
        x+=t
def nightstand(o):
    drawers(o,.5,.42,.54,1,2,'oak',.16,False);o.lathe('black',[(.075,0),(.075,.012),(.012,.02),(.010,.24),(.014,.25)],(-.08,.04,.54),20);o.lathe('linen',[(.13,.23),(.10,.42),(.094,.42),(.124,.23)],(-.08,.04,.54),28);books(o,.02,.20,-.14,.0,.54,flat=True)
def wardrobe(o):
    W,D,H=2.4,.6,2.3;o.box('oak',-W/2,W/2,-D/2+.02,D/2,.0,H,.006)
    # módulo abierto al centro, puertas a los costados
    for s in(-1,1):
        for i in(0,1):x=s*(.41+.2+i*.40);o.box('white',x-.197,x+.197,-D/2,-D/2+.022,.08,H-.02,.004);o.pull(x+(.16 if (i==0)==(s>0) else -.16)*-1,-D/2,1.0,1.28)
    o.box('walnut',-.40,.40,-D/2+.012,-D/2+.021,.08,H-.02,.002)
    o.tube('chrome',[(-.39,-D/2-.02,2.0),(.39,-D/2-.02,2.0)],.012,10)
    R=random.Random(4)
    for i in range(11):
        x=-.34+i*.068;m=['blue','white','red','grey','linen','black','green'][R.randrange(7)];o.tube('steel',[(x,-D/2-.02,2.0),(x,-D/2-.02,1.955)],.003,5);L=R.uniform(.62,.98)
        with o.at(x,-D/2-.02,1.95):o.prism(m,[(-.15,-.05),(-.03,0),(.03,0),(.15,-.05),(.14,-L),(-.14,-L)],-.017,.017,'x')
    for i in range(3):o.box('oak',-.395,.395,-D/2-.06,-D/2+.02,.10+i*.23,.30+i*.23,.006);o.handle(-.09,.09,-D/2-.06,.24+i*.23)
    o.box('oak',-.40,.40,-D/2-.05,-D/2+.02,.80,.82,.004)
# —— baño
def toilet(o):
    squircle(o,'ceramic',[(.13,.20,0),(.13,.21,.02),(.12,.20,.16),(.17,.255,.34),(.185,.275,.385),(.185,.275,.40),(.15,.235,.40),(.12,.19,.33),(.06,.09,.24),(.05,.08,.24)],(0,-.10,0),40,.82)
    o.prism('ceramic',[(-.17,0),(.17,0),(.17,.40),(-.17,.40)],.06,.33);o.box('ceramic',-.19,.19,.16,.34,.38,.78,.025,3);o.box('ceramic',-.20,.20,.15,.35,.775,.815,.014,2);o.cyl('chrome',0,.25,.022,.815,.822,16)
    with o.at(0,.115,.41,rx=82):squircle(o,'white',[(.178,.225,-.012),(.186,.232,0),(.186,.232,.014),(.17,.215,.022)],(0,.225,0),36,.82)
    P=[];n=36
    e=lambda v:math.copysign(abs(v)**.82,v);ring=lambda a,b,z:np.array([(a*e(math.cos(2*math.pi*i/n)),-.11+b*e(math.sin(2*math.pi*i/n)),z) for i in range(n)])
    o.rings('white',[ring(.186,.265,.402),ring(.188,.268,.415),ring(.178,.255,.424),ring(.13,.195,.424),ring(.12,.185,.412),ring(.12,.185,.402),ring(.186,.265,.402)],False);o.cyl('water',0,-.10,.062,.24,.262,20)
def bidet(o):
    squircle(o,'ceramic',[(.12,.19,0),(.12,.20,.02),(.115,.19,.16),(.17,.255,.34),(.182,.27,.385),(.182,.27,.40),(.150,.225,.40),(.13,.20,.35),(.07,.11,.29),(.03,.03,.285)],(0,-.04,0),40,.82);o.box('ceramic',-.17,.17,.12,.26,0,.40,.03,2);o.tap(0,.17,.40,.11,.12);o.cyl('chrome',0,-.04,.02,.285,.29,14)
def vanity(o):
    W=1.0;o.box('oak',-W/2,W/2,-.24,.24,.30,.78,.006)
    for s in(-1,1):
        for i in(0,1):x0=s*W/4;o.box('oak',x0-W/4+.006,x0+W/4-.006,-.258,-.238,.31+i*.235,.535+i*.235,.004);o.handle(x0-.07,x0+.07,-.258,.50+i*.235)
    o.box('stone',-W/2-.01,W/2+.01,-.26,.25,.78,.81,.004);squircle(o,'ceramic',[(.12,.09,0),(.20,.155,.03),(.235,.185,.11),(.235,.185,.125),(.22,.17,.125),(.19,.145,.06),(.05,.04,.03),(.03,.03,.03)],(-.05,-.03,.81),40,.75);o.cyl('chrome',-.05,-.03,.018,.84,.846,14);o.tap(-.05,.19,.81,.26,.15)
    # espejo con luz
    o.box('white',-.42,.42,.225,.245,1.12,1.92,.05,3);o.box('glass',-.405,.405,.215,.227,1.135,1.905,.04,3);o.lathe('amber',[(.034,0),(.036,.005),(.036,.13),(.014,.14),(.012,.165),(.03,.168),(.03,.178)],(.32,.06,.81),18);o.lathe('white',[(.036,0),(.04,.09),(.034,.09),(.032,.01)],(.41,.05,.81),16)
    for a,m in((14,'toyblue'),(-12,'red')):
        with o.at(.41,.05,.83,ry=a):o.box(m,-.005,.005,-.004,.004,0,.15,.002);o.box('white',-.006,.006,-.012,.004,.12,.15,.002)
    o.legs('black',-W/2+.05,W/2-.05,-.19,.20,.30,.015)
def tub(o):
    squircle(o,'ceramic',[(.62,.27,0),(.66,.30,.02),(.74,.34,.28),(.84,.39,.57),(.85,.395,.585),(.84,.39,.60),(.81,.365,.60),(.76,.33,.50),(.66,.26,.17),(.55,.18,.13),(.3,.05,.13)],(0,0,0),56,.62);squircle(o,'water',[(.70,.29,.36),(.715,.30,.40)],(0,0,0),56,.62)
    o.cyl('chrome',.10,-.45,.03,0,.012,16);o.tube('chrome',[(.10,-.45,0),(.10,-.45,.86),(.10,-.40,.96),(.10,-.27,.96),(.10,-.24,.86)],.014,10,smooth=4);o.tube('chrome',[(.10,-.45,.72),(.17,-.45,.72)],.009,8);o.tube('chrome',[(.10,-.47,.60),(.02,-.50,.50),(-.02,-.47,.62),(-.03,-.45,.80)],.006,6,smooth=5);o.cyl('chrome',-.03,-.45,.012,.78,.92,10)
    o.box('oak',-.36,-.20,-.42,.42,.60,.622,.006);o.lathe('linen',[(.03,0),(.032,.06),(.028,.06),(.026,.01)],(-.28,.12,.622),16);books(o,-.35,-.21,-.16,-.02,.622,flat=True)
def shower(o):
    W,D=1.2,.9;o.box('stone',-W/2,W/2,-D/2,D/2,0,.05,.012,2);o.box('chrome',-.35,.35,D/2-.14,D/2-.08,.05,.053,.001);o.box('glass',-W/2+.01,.08,-D/2+.02,-D/2+.03,.05,2.0,.002);o.box('glass',.03,W/2-.01,-D/2+.045,-D/2+.055,.05,2.0,.002);o.tube('black',[(-W/2,-D/2+.036,2.02),(W/2,-D/2+.036,2.02)],.012,8);o.box('glass',W/2-.018,W/2-.008,-D/2+.04,D/2-.01,.05,2.0,.002)
    for x in(-W/2+.006,W/2-.006):o.box('black',x-.008,x+.008,-D/2+.018,-D/2+.055,.05,2.02,.002)
    o.pull(.12,-D/2+.044,.92,1.24)
    o.tube('chrome',[(-.2,D/2-.03,1.05),(-.2,D/2-.03,2.14),(-.2,D/2-.12,2.20),(-.2,D/2-.36,2.20)],.011,10,smooth=3);o.cyl('chrome',-.2,D/2-.36,.125,2.165,2.182,32,.004);o.box('chrome',-.31,-.09,D/2-.07,D/2-.02,1.05,1.10,.015,2)
    o.tube('chrome',[(-.12,D/2-.06,1.05),(-.05,D/2-.10,.72),(.05,D/2-.08,1.0),(.06,D/2-.06,1.55)],.007,8,smooth=6);o.tube('chrome',[(.06,D/2-.05,1.55),(.06,D/2-.12,1.66)],.012,10);o.box('oak',.25,.52,D/2-.12,D/2-.01,1.25,1.27,.004)
    for i,m in enumerate(('white','amber','toyblue')):o.lathe(m,[(.028,0),(.03,.004),(.03,.14),(.012,.155),(.012,.18)],(.30+i*.08,D/2-.065,1.27),16)
def washer(o):
    o.box('white',-.30,.30,-.28,.30,.02,.85,.015,2);o.box('white',-.295,.295,-.30,-.27,.70,.845,.01);o.cyl('steel',-.02,0,0.0001,0,.0002,4);o.box('screen',.04,.24,-.304,-.298,.745,.80,.004)
    with o.at(0,-.28,.40,rx=90):o.lathe('chrome',[(.205,0),(.21,.02),(.20,.045),(.165,.05),(.155,.03),(.155,0)],n=40);o.lathe('glass',[(.155,.012),(.13,.045),(.06,.06),(.001,.063)],n=36);o.lathe('black',[(.156,-.002),(.156,.008)],n=36)
    with o.at(-.05,-.30,.772,rx=90):o.lathe('chrome',[(.036,0),(.036,.018),(.03,.024)],n=24)
    o.box('grey',-.26,-.13,-.304,-.298,.735,.81,.004)
    for x in(-.25,.25):
        for y in(-.22,.25):o.cyl('black',x,y,.02,0,.022,12)
# —— cocina
def plate(o,x=0,y=0,z=0,r=.135,mat='ceramic'):o.lathe(mat,[(r*.55,0),(r*.6,.004),(r*.97,.018),(r,.022),(r*.98,.024),(r*.66,.010),(r*.62,.008)],(x,y,z),32)
def bowl(o,x,y,z,r=.075,mat='ceramic'):o.lathe(mat,[(r*.45,0),(r*.5,.006),(r*.85,.03),(r,.06),(r*.96,.062),(r*.8,.034),(r*.4,.012)],(x,y,z),28)
def wineglass(o,x,y,z,fill=True):
    o.lathe('glass',[(.034,0),(.034,.002),(.005,.006),(.004,.09),(.014,.10),(.036,.13),(.040,.16),(.033,.205),(.031,.205),(.038,.16),(.033,.132),(.012,.104)],(x,y,z),24)
    if fill:o.lathe('wine',[(.011,.105),(.031,.132),(.036,.150)],(x,y,z),20)
def cutlery(o,x,y,z,k):
    if k=='fork':
        o.box('chrome',x-.004,x+.004,y-.10,y+.03,z,z+.003,.001);o.box('chrome',x-.011,x+.011,y+.03,y+.052,z,z+.003,.001)
        for i in range(4):o.box('chrome',x-.011+i*.0065,x-.0085+i*.0065,y+.05,y+.095,z,z+.003,.0008)
    elif k=='knife':o.box('chrome',x-.005,x+.005,y-.11,y-.01,z,z+.004,.0015);o.box('chrome',x-.007,x+.005,y-.01,y+.11,z,z+.002,.0008)
    else:o.box('chrome',x-.004,x+.004,y-.10,y+.05,z,z+.003,.001);o.ball('chrome',(x,y+.072,z+.004),.02,12,6,.72,1.25,.2)
def place(o,x,y,z,rz):
    with o.at(x,y,z,rz=rz):
        o.box('linen',-.21,.21,-.15,.15,0,.003,.001);plate(o,0,0,.003,.135);plate(o,0,0,.013,.10,'stone');cutlery(o,-.17,0,.003,'fork');cutlery(o,.165,0,.003,'knife');cutlery(o,.19,-.005,.003,'spoon');wineglass(o,.15,.19,0);o.lathe('glass',[(.028,0),(.034,.09),(.032,.09),(.026,.005)],(.07,.21,0),18)
def dining(o):
    W,D=1.9,.95;o.box('oak',-W/2,W/2,-D/2,D/2,.715,.75,.012,2)
    for s in(-1,1):
        for y in(-1,1):o.tube('oak',[(s*(W/2-.16),y*(D/2-.12),.72),(s*(W/2-.08),y*(D/2-.06),0)],[.036,.02],12)
        o.box('oak',s*(W/2-.15)-.015,s*(W/2-.15)+.015,-D/2+.10,D/2-.10,.63,.715,.006)
    for x in(-.52,.52):
        for s in(-1,1):place(o,x,s*.29,.75,0 if s<0 else 180);chair(o,x,s*.68,0 if s<0 else 180)
    bowl(o,0,0,.75,.13,'blue')
    for a,b,m in((-.04,.02,'red'),(.045,.03,'amber'),(.0,-.045,'green'),(.01,.03,'red')):o.ball(m,(a,b,.815+(.02 if a==.01 else 0)),.036,14,8,1,1,.92);o.tube('walnut',[(a,b,.845+(.02 if a==.01 else 0)),(a+.004,b,.862+(.02 if a==.01 else 0))],.002,5)
    bottle(o,.0,.24,.75);bread(o,-.02,-.27,.75)
def table(o,n=6,bare=False):
    """Mesa con n lugares, sillas incluidas."""
    m=n//2;W=m*.62+.36;D=.95;o.box('oak',-W/2,W/2,-D/2,D/2,.715,.75,.012,2)
    for s in(-1,1):
        for y in(-1,1):o.tube('oak',[(s*(W/2-.16),y*(D/2-.12),.72),(s*(W/2-.08),y*(D/2-.06),0)],[.036,.02],10)
    if bare:return
    for i in range(m):
        x=(i-(m-1)/2)*.62
        for s in(-1,1):plate(o,x,s*.30,.75,.125);wineglass(o,x+.16,s*.13,.75,False) if i%2==0 else None;chair(o,x,s*.68,0 if s<0 else 180)
    bowl(o,0,0,.75,.13,'blue')
    for a,b,q in((-.04,.02,'red'),(.045,.03,'amber'),(.0,-.045,'green')):o.ball(q,(a,b,.815),.036,12,7,1,1,.92)
def kitchensmall(o):
    """Cocina de 1,80: pileta, anafe y alacena."""
    W=1.8;D=.62;y=-D/2+.02;counter(o,W);front(o,-.9,-.5,y,.10,.87,h='v',s=1);front(o,-.5,-.1,y,.10,.87,h='v',s=-1);o.box('steel',-.82,-.18,-.20,.20,.897,.906,.004);o.box('black',-.79,-.21,-.17,.17,.9035,.907,.03,3);o.box('steel',-.775,-.225,-.155,.155,.9045,.9078,.03,3);o.tap(-.5,.24,.90,.34,.20)
    o.box('steel',.1,.7,y-.022,y,.12,.86,.006);o.box('screen',.15,.65,y-.028,y-.02,.22,.60,.01);o.handle(.15,.65,y-.022,.67,'chrome',.010);front(o,-.1,.1,y,.10,.87,h='v',s=1);front(o,.7,.9,y,.10,.87,h='v',s=-1);burners(o,.40,0,.90);pot(o,.55,.12,.934,.09,.11)
    for a in(-.9,-.45,.0,.45):front(o,a,a+.45,D/2-.34,1.48,2.16,'oak','v',1 if a in(-.9,.0) else -1)
    o.box('oak',-.9,.9,D/2-.34,D/2,1.48,2.16,.004)
def kitchenbay(o):
    """Módulo de 0,60 para alargar una cocina."""
    D=.62;y=-D/2+.02;o.box('black',-.3,.3,-D/2+.07,D/2,0,.10,.003);o.box('white',-.3,.3,-D/2+.02,D/2,.10,.87,.002);o.box('stone',-.301,.301,-D/2-.015,D/2+.005,.87,.90,.002);front(o,-.3,.3,y,.10,.60,h='h');front(o,-.3,.3,y,.60,.87,h='h');o.box('oak',-.3,.3,D/2-.34,D/2,1.48,2.20,.002);front(o,-.3,.3,D/2-.34,1.48,2.20,'oak','v')
def bread(o,x,y,z):
    o.box('walnut',x-.17,x+.17,y-.07,y+.07,z,z+.016,.006)
    o.soft('amber',x-.15,x+.13,y-.038,y+.038,z+.014,z+.075,.8,18,7)
    for i in range(4):
        with o.at(x-.09+i*.055,y,z+.073,rz=35):o.box('linen',-.004,.004,-.026,.026,0,.004,.001)
def bottle(o,x,y,z,mat='bottle',rx=0,ry=0,lab='linen',n=20):
    with o.at(x,y,z,rx=rx,ry=ry):o.lathe(mat,[(.034,0),(.037,.006),(.037,.19),(.030,.215),(.0145,.235),(.0135,.285),(.015,.288),(.015,.296)],n=n);o.lathe('wine',[(.0155,.262),(.0155,.301),(.013,.303)],n=12);o.lathe(lab,[(.0375,.07),(.0375,.155)],n=n)
def chair(o,x=0,y=0,rz=0,seat='linen'):
    """Silla de comedor: respaldo hacia -y."""
    with o.at(x,y,0,rz=rz):
        o.legs('oak',-.18,.18,-.17,.17,.43,.018,.03,.012);o.box('oak',-.21,.21,-.20,.20,.42,.445,.01);o.soft(seat,-.215,.215,-.205,.21,.435,.495,.3,22,7)
        for s in(-1,1):o.tube('oak',[(s*.18,-.18,.43),(s*.185,-.215,.65),(s*.18,-.25,.82)],[.016,.015,.013],10,smooth=2)
        o.tube(seat,[(-.19,-.235,.735),(-.10,-.262,.74),(0,-.27,.742),(.10,-.262,.74),(.19,-.235,.735)],.0,4) if False else None
        for i in range(8):
            a=-1+i*2/8;b=-1+(i+1)*2/8;f=lambda t:(-.27+.035*t*t);o.prism(seat,[(a*.20,f(a)),(b*.20,f(b)),(b*.20,f(b)+.028),(a*.20,f(a)+.028)],.62,.84,'z')
def counter(o,W,D=.62,x=0,doors=None,top='stone'):
    o.box('black',x-W/2+.02,x+W/2-.02,-D/2+.07,D/2,0,.10,.003);o.box('white',x-W/2,x+W/2,-D/2+.02,D/2,.10,.87,.004);o.box(top,x-W/2-.01,x+W/2+.01,-D/2-.015,D/2+.005,.87,.90,.005)
def front(o,x0,x1,y,z0,z1,mat='white',h='h',s=1):
    o.box(mat,x0+.003,x1-.003,y-.02,y,z0+.003,z1-.003,.004)
    if h=='h':o.handle((x0+x1)/2-.09,(x0+x1)/2+.09,y-.02,z1-.05)
    elif h=='v':x=x1-.05 if s>0 else x0+.05;o.pull(x,y-.02,(z0+z1)/2-.09,(z0+z1)/2+.09)
def burners(o,x,y,z):
    o.box('screen',x-.29,x+.29,y-.25,y+.25,z,z+.008,.004)
    for a,b,r in((-.15,.12,.085),(.15,.12,.07),(-.15,-.12,.07),(.15,-.12,.095)):
        o.cyl('black',x+a,y+b,r*.45,z+.008,z+.024,18,.003);o.ring('steel',(x+a,y+b,z+.010),r*.55,.004,'z',20,6)
        for q in range(4):t=q*math.pi/2+math.pi/4;c,s=math.cos(t),math.sin(t);o.tube('black',[(x+a+c*r*1.1,y+b+s*r*1.1,z+.008),(x+a+c*r*1.05,y+b+s*r*1.05,z+.034),(x+a+c*r*.35,y+b+s*r*.35,z+.034)],.005,6)
    for i in range(4):o.cyl('chrome',x-.09+i*.06,y-.225,.014,z+.008,z+.026,14,.003)
def pot(o,x,y,z,r=.10,h=.12,mat='steel',lid=True):
    o.lathe(mat,[(r*.96,0),(r,.006),(r,h),(r*1.03,h+.004),(r*.97,h+.004),(r*.97,.01)],(x,y,z),32)
    for s in(-1,1):o.tube('black',[(x+s*r,y-.03,z+h*.8),(x+s*(r+.035),y-.025,z+h*.82),(x+s*(r+.035),y+.025,z+h*.82),(x+s*r,y+.03,z+h*.8)],.007,8,smooth=3)
    if lid:o.lathe(mat,[(r*1.02,h+.004),(r*.9,h+.018),(r*.3,h+.028),(.001,h+.03)],(x,y,z),32);o.lathe('black',[(.008,h+.028),(.02,h+.045),(.016,h+.055)],(x,y,z),14)
def pan(o,x,y,z,r=.12):o.lathe('black',[(r*.82,0),(r,.045),(r*1.02,.047),(r*.97,.047),(r*.8,.006)],(x,y,z),32);o.tube('oak',[(x+r*.95,y,z+.04),(x+r+.19,y,z+.062)],[.010,.013],10)
def kitchenrun(o):
    """Cocina lineal: bajo mesada, pileta, anafe con horno, campana y alacenas."""
    W=3.0;D=.62;y=-D/2+.02;counter(o,W)
    for i in range(4):front(o,-1.5,-.9,y,.10+[0,.31,.51,.64][i],.10+[.31,.51,.64,.77][i])
    front(o,-.9,-.5,y,.10,.87,h='v',s=1);front(o,-.5,-.1,y,.10,.87,h='v',s=-1)
    # pileta y canilla
    for a,b in((-.82,-.18),):o.box('steel',a,b,-.20,.20,.897,.906,.004);o.box('black',a+.03,b-.03,-.17,.17,.9035,.907,.03,3);o.box('steel',a+.045,b-.045,-.155,.155,.9045,.9078,.03,3);o.cyl('black',-.5,0,.022,.907,.909,14)
    o.tap(-.5,.24,.90,.34,.20)
    # horno
    o.box('steel',.15,.75,y-.022,y,.12,.86,.006);o.box('screen',.20,.70,y-.028,y-.02,.22,.60,.01);o.handle(.20,.70,y-.022,.67,'chrome',.010)
    for i in range(5):o.cyl('black',0,0,.0001,0,.0002,4)
    for i in range(5):
        with o.at(.23+i*.11,y-.022,.775,rx=90):o.lathe('black',[(.020,0),(.018,.022),(.015,.024)],n=16)
    front(o,-.1,.15,y,.10,.87,h='v',s=1);front(o,.75,1.5,y,.10,.48);front(o,.75,1.5,y,.48,.87);burners(o,.45,0,.90);pot(o,.60,.12,.934,.09,.11);pan(o,.30,-.12,.934,.10)
    # salpicadero y alacenas
    o.box('ceramic',-1.5,1.5,D/2-.012,D/2+.002,.90,1.48,.002)
    for i in range(1,5):o.box('grey',-1.5,1.5,D/2-.0135,D/2-.011,.90+i*.116,.902+i*.116,.0006)
    U=lambda a,b:(o.box('oak',a,b,D/2-.34,D/2,1.48,2.20,.004),[front(o,a+(b-a)*i/2,a+(b-a)*(i+1)/2,D/2-.34,1.48,2.20,'oak','v',1 if i==0 else -1) for i in(0,1)])
    U(-1.5,-.7);U(.95,1.5)
    for z in(1.60,1.92):o.box('oak',-.68,.02,D/2-.24,D/2,z,z+.025,.004)
    for i in range(6):plate(o,-.52,D/2-.13,1.625+i*.012,.10)
    for i in range(3):bowl(o,-.27,D/2-.13,1.625+i*.026,.065,'blue')
    for i in range(3):mug(o,-.10+i*.0-.02,D/2-.13,1.625) if i==0 else None
    for i,m in enumerate(('amber','red','green','linen')):o.lathe('glass',[(.034,0),(.036,.004),(.036,.10),(.030,.11)],(-.60+i*.09,D/2-.12,1.945),18);o.lathe(m,[(.031,.004),(.031,.07)],(-.60+i*.09,D/2-.12,1.945),16);o.lathe('oak',[(.032,.11),(.032,.13)],(-.60+i*.09,D/2-.12,1.945),16)
    # campana
    o.prism('steel',[(.10,1.52),(.80,1.52),(.80,1.57),(.58,1.72),(.32,1.72),(.10,1.57)],D/2-.46,D/2);o.box('steel',.32,.58,D/2-.26,D/2,1.70,2.20,.004)
    # sobre la mesada
    o.box('walnut',.98,1.02,.10,.28,.90,1.20,.01,2);kettle(o,.95,-.05,.90);o.lathe('oak',[(.05,0),(.055,.14),(.05,.14),(.045,.01)],(1.32,.12,.90),20)
    for i,(a,m) in enumerate(((8,'oak'),(-10,'black'),(3,'steel'),(14,'oak'))):
        with o.at(1.32,.12,.92,ry=a,rx=-6+i*5):o.tube(m,[(0,0,0),(0,0,.24)],.005,6);o.ball(m,(0,0,.26),.022,10,6,.8,.35,1.3)
def mug(o,x,y,z,mat='red'):o.lathe(mat,[(.034,0),(.038,.004),(.038,.09),(.034,.09),(.033,.008)],(x,y,z),22);o.tube(mat,[(x+.036,y,z+.072),(x+.062,y,z+.068),(x+.064,y,z+.035),(x+.037,y,z+.022)],.006,8,smooth=3)
def kettle(o,x,y,z):
    o.lathe('red',[(.085,0),(.095,.01),(.092,.07),(.06,.13),(.045,.14)],(x,y,z),28);o.lathe('red',[(.044,.138),(.03,.15),(.001,.154)],(x,y,z),20);o.ball('black',(x,y,z+.165),.012,10,6);o.tube('red',[(x-.08,y,z+.06),(x-.12,y,z+.10),(x-.14,y,z+.135)],[.018,.013,.010],10);o.tube('black',[(x+.06,y,z+.12),(x+.05,y,z+.20),(x-.03,y,z+.215),(x-.06,y,z+.12)],.008,8,smooth=4)
def island(o):
    W,D=2.0,.95;o.box('black',-W/2+.05,W/2-.05,-D/2+.08,D/2-.32,0,.10,.003);o.box('oak',-W/2,W/2,-D/2+.02,D/2-.28,.10,.87,.005);o.box('stone',-W/2-.03,W/2+.03,-D/2-.01,D/2,.87,.91,.008,2);o.box('stone',-W/2-.03,-W/2+.01,-D/2-.01,D/2,0,.87,.006)
    for i in range(4):front(o,-W/2+.02+i*.49,-W/2+.51+i*.49,-D/2+.02,.10,.87,'oak','v',1 if i%2==0 else -1)
    for x in(-.55,.05,.65):stool(o,x,D/2+.12)
    bowl(o,-.62,-.05,.91,.14,'ceramic')
    for a,b,m in((-.045,.02,'amber'),(.045,.03,'red'),(0,-.05,'green')):o.ball(m,(-.62+a,-.05+b,.98),.04,14,8)
    o.box('walnut',.10,.52,-.22,.08,.91,.93,.012,2);cheese(o,.22,-.10,.93);wineglass(o,.62,.12,.91);wineglass(o,.74,.05,.91);bottle(o,.86,-.08,.91)
def cheese(o,x,y,z):o.prism('amber',[(x,y),(x+.11,y-.03),(x+.11,y+.045)],z,z+.05,'z');o.box('chrome',x+.15,x+.27,y-.012,y+.012,z,z+.003,.001)
def stool(o,x,y):
    o.cyl('oak',x,y,.175,.635,.665,28,.008);o.legs('black',x-.09,x+.09,y-.09,y+.09,.64,.012,.07,.011);o.ring('black',(x,y,.24),.175,.007,'z',24,6)
def fridge(o):
    o.box('steel',-.455,.455,-.30,.36,.03,1.80,.012,2);o.box('black',-.44,.44,-.28,.34,0,.035,.003)
    for s in(-1,1):o.box('steel',min(s*.004,s*.452),max(s*.004,s*.452),-.365,-.305,.72,1.795,.014,2);o.pull(s*.045,-.365,.86,1.50,'chrome',.011)
    for z0,z1 in((.05,.37),(.38,.71)):o.box('steel',-.452,.452,-.365,-.305,z0,z1,.014,2);o.handle(-.32,.32,-.365,z1-.06,'chrome',.011)
    o.box('screen',-.34,-.14,-.369,-.362,1.08,1.42,.008);o.box('black',-.32,-.16,-.372,-.366,1.10,1.24,.006)
    for x,z,m in((.18,1.62,'red'),(.27,1.55,'amber')):
        with o.at(x,-.365,z,rx=90):o.cyl(m,0,0,.018,0,.008,14)
    o.box('white',.13,.27,-.368,-.364,1.40,1.58,.0015)
def dishes(o):
    """Juego de vajilla apilado, tazas, copas y fuente."""
    for i in range(6):plate(o,-.22,0,i*.011,.135)
    for i in range(6):plate(o,.07,.10,i*.010,.10,'blue')
    for i in range(4):bowl(o,.07,-.12,i*.022,.075)
    for i in range(3):
        x=.26+i*.10;o.lathe('ceramic',[(.055,0),(.075,.012),(.073,.014),(.03,.006)],(x if i<2 else .31,-.12 if i<2 else -.02,0),24);mug(o,x if i<2 else .31,-.12 if i<2 else -.02,.008,['red','amber','toyblue'][i])
    for i in range(3):wineglass(o,.25+i*.09,.13,0,False)
    for i,k in enumerate(('fork','knife','spoon')):cutlery(o,-.42+i*.03,0,0,k)
SET=[('cama-doble','Double bed with quilt','Cama doble con acolchado','bed',lambda o:bed(o)),('cama-simple','Single bed','Cama de una plaza','bed',lambda o:bed(o,.9,1.9,False,'white','red')),('cama-cucheta','Bunk bed','Cama cucheta','bed',bunk),('cuna','Cot','Cuna','bed',crib),('mesa-luz','Bedside table with lamp','Mesa de luz con velador','bed',nightstand),('comoda','Chest of drawers','Cómoda','bed',drawers),('placard','Wardrobe with clothes','Placard con ropa','bed',wardrobe),
('inodoro','Toilet','Inodoro','bath',toilet),('bide','Bidet','Bidé','bath',bidet),('vanitory','Vanity with mirror','Vanitory con espejo','bath',vanity),('banera','Freestanding bathtub','Bañera exenta','bath',tub),('ducha','Shower with glass screen','Ducha con mampara','bath',shower),('lavarropas','Washing machine','Lavarropas','bath',washer),
('cocina-lineal','Fitted kitchen','Cocina completa','kitchen',kitchenrun),('isla-cocina','Kitchen island with stools','Isla de cocina con banquetas','kitchen',island),('heladera','Double-door fridge','Heladera de dos puertas','kitchen',fridge),('mesa-puesta','Table laid for four','Mesa puesta para cuatro','kitchen',dining),('mesa-seis','Table for six','Mesa para seis','kitchen',lambda o:table(o,6)),('mesa-ocho','Table for eight','Mesa para ocho','kitchen',lambda o:table(o,8)),('mesa','Wooden table','Mesa de madera','kitchen',lambda o:table(o,4,True)),('silla','Dining chair','Silla de comedor','kitchen',lambda o:chair(o)),('cocina-compacta','Compact kitchen','Cocina compacta','kitchen',kitchensmall),('cocina-modulo','Kitchen unit, 60 cm','Módulo de cocina de 60','kitchen',kitchenbay),('vajilla','Dinner service','Juego de vajilla','kitchen',dishes)]
