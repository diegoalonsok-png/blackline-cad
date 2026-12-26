"""Estar, biblioteca, cava, bicicletas y juguetes."""
import math,random
from casa3d_kit import *
from casa3d_1 import books,teddy,bottle,wineglass,mug,BK
def sofa(o,n=3,mat='blue',chaise=False):
    w=.68;W=n*w+.36;o.box(mat,-W/2+.02,W/2-.02,-.42,.43,.145,.32,.03,2)
    for s in(-1,1):o.box(mat,min(s*W/2,s*(W/2-.18)),max(s*W/2,s*(W/2-.18)),-.44,.44,.14,.62,.06,3)
    o.box(mat,-W/2+.10,W/2-.10,.22,.46,.14,.80,.07,3)
    for i in range(n):
        x=-W/2+.18+i*w
        deep=-.98 if chaise and i==n-1 else -.46
        if deep<-.5:o.box(mat,x,x+w,deep,-.40,.14,.32,.03,2)
        o.box(mat,x+.004,x+w-.004,deep,.24,.31,.475,.05,3)
        with o.at(x+w/2,.17,.655,rx=-12):o.soft(mat,-w/2+.004,w/2-.004,-.085,.09,-.20,.21,.32,22,8)
    for x,m,a in((-W/2+.36,'amber',14),(W/2-.38,'linen',-12)):
        with o.at(x,-.0,.62,rz=a,rx=-22):o.soft(m,-.21,.21,-.06,.06,-.20,.20,.45,20,7)
    o.legs('oak',-W/2+.10,W/2-.10,-.36,.36,.15,.022,.02,.014)
    if chaise:o.legs('oak',W/2-.18-w+.08,W/2-.26,-.90,-.88,.15,.022,.0,.014)
def armchair(o):
    for s in(-1,1):
        o.tube('oak',[(s*.34,-.34,0),(s*.34,-.30,.56),(s*.34,.10,.55),(s*.34,.34,.50),(s*.34,.40,0)],[.016,.02,.02,.018,.014],10);o.box('oak',s*.34-.03,s*.34+.03,-.34,.12,.55,.575,.01,2)
    o.box('oak',-.33,.33,-.26,-.22,.26,.32,.006);o.box('oak',-.33,.33,.24,.28,.22,.28,.006)
    with o.at(0,0,.36,rx=6):o.box('green',-.31,.31,-.33,.28,-.05,.09,.05,3)
    with o.at(0,.27,.62,rx=-18):o.box('green',-.31,.31,-.06,.07,-.24,.32,.055,3);o.soft('linen',-.22,.22,-.12,-.03,-.16,.02,.4,18,7)
def coffee(o):
    o.lathe('oak',[(.46,.37),(.47,.375),(.47,.395),(.46,.40)],n=48)
    for i in range(3):a=i*2.094+.5;o.tube('oak',[(.30*math.cos(a),.30*math.sin(a),.37),(.38*math.cos(a),.38*math.sin(a),0)],[.024,.015],10)
    books(o,-.30,-.05,-.12,.08,.40,flat=True);mug(o,.16,-.14,.40,'white');o.lathe('ceramic',[(.05,0),(.085,.04),(.07,.12),(.035,.17),(.04,.20),(.034,.20),(.03,.17)],(.14,.16,.40),28)
    for i in range(7):a=i*.9;r=.10+.03*(i%2);o.tube('green',[(.14,.16,.56),(.14+r*.4*math.cos(a),.16+r*.4*math.sin(a),.70),(.14+r*math.cos(a),.16+r*math.sin(a),.80)],[.003,.003,.002],5,smooth=3);o.ball(['red','amber','white'][i%3],(.14+r*math.cos(a),.16+r*math.sin(a),.805),.024,10,6,1,1,.7)
def tvunit(o):
    o.box('oak',-1.0,1.0,-.20,.20,.16,.52,.008);o.legs('black',-.85,.85,-.13,.13,.16,.015,.03)
    for s in(-1,1):
        o.box('oak',min(s*.36,s*.99),max(s*.36,s*.99),-.216,-.198,.17,.51,.004)
        for i in range(12):x=s*(.40+i*.05);o.box('walnut',x-.006,x+.006,-.222,-.214,.18,.50,.002)
    o.box('black',-.345,.345,-.204,-.198,.18,.50,.002);o.box('oak',-.345,.345,-.206,.0,.33,.345,.002);o.box('black',-.20,.20,-.23,-.08,.348,.40,.008);books(o,-.30,-.04,-.215,-.06,.182,.13,5);o.box('grey',.05,.30,-.22,-.06,.182,.225,.006)
    o.box('black',-.72,.72,-.02,.02,.60,1.42,.008);o.box('screen',-.71,.71,-.0225,-.018,.612,1.41,.004);o.box('black',-.22,.22,-.12,.12,.52,.532,.004);o.box('black',-.03,.03,.0,.03,.53,.65,.004)
    for s in(-1,1):o.box('black',s*.86-.05,s*.86+.05,-.10,.06,.52,.72,.01,2)
    for s in(-1,1):
        with o.at(s*.86,-.102,.59,rx=90):o.lathe('grey',[(.036,0),(.036,.004),(.01,.001)],n=20)
def floorlamp(o):
    o.cyl('black',0,0,.15,0,.02,32,.005);o.tube('black',[(0,0,.02),(0,0,1.45),(.06,0,1.70),(.30,0,1.80),(.52,0,1.70),(.56,0,1.60)],.010,10,smooth=4);o.lathe('amber',[(.02,.13),(.05,.125),(.15,.02),(.16,0),(.152,0),(.045,.118)],(.56,0,1.46),32);o.ball('white',(.56,0,1.50),.035,14,8)
def plantpot(o):
    o.lathe('stone',[(.13,0),(.14,.01),(.19,.32),(.185,.34),(.165,.34),(.155,.28)],n=32);o.cyl('walnut',0,0,.156,.26,.285,24)
    R=random.Random(7)
    for i in range(11):
        a=i*2.4;L=.42+.32*R.random();r=.18+.22*R.random();P=[(0,0,.28),(r*.3*math.cos(a),r*.3*math.sin(a),.28+L*.6),(r*math.cos(a),r*math.sin(a),.28+L)];o.tube('green',P,[.007,.005,.004],6,smooth=3)
        with o.at(*P[-1],rz=math.degrees(a),ry=28):
            # hoja: dos caras dobladas en el nervio
            e=[(0,0),(.05,.055),(.13,.085),(.21,.065),(.29,0)];o.add('green',[(x,s*y,.02*abs(y)/.08*3) for x,y in e for s in(-1,1)]+[(x,s*y,.02*abs(y)/.08*3-.004) for x,y in e for s in(-1,1)],[t for k in range(4) for t in((k*2,k*2+2,k*2+3),(k*2,k*2+3,k*2+1),(k*2+10,k*2+13,k*2+12),(k*2+10,k*2+11,k*2+13),(k*2,k*2+10,k*2+12),(k*2,k*2+12,k*2+2),(k*2+1,k*2+3,k*2+13),(k*2+1,k*2+13,k*2+11))])
def bookcase(o,W=1.8,H=2.2,D=.32,cols=3,rows=6,seed=2):
    o.box('oak',-W/2,W/2,D/2-.012,D/2,0,H,.002);w=(W-.03)/cols;h=(H-.11)/rows
    for i in range(cols+1):x=-W/2+i*w;o.box('oak',x,x+.03,-D/2,D/2-.01,0,H,.004)
    for r in range(rows+1):z=.08+r*h;o.box('oak',-W/2+.005,W/2-.005,-D/2+.004,D/2-.01,z,z+.026,.003)
    o.box('walnut',-W/2+.03,W/2-.03,-D/2+.03,-D/2+.045,0,.08,.002);k=seed
    for r in range(rows):
        for c in range(cols):
            x=-W/2+.034+c*w;z=.106+r*h;k+=1;m=(r*3+c*2+seed)%7;e=x+w-.038
            if m==3:o.lathe('ceramic',[(.05,0),(.075,.05),(.06,.15),(.03,.20),(.034,.22)],(x+w*.28,0,z),24);books(o,x+w*.5,e,-.10,.08,z,.26,k)
            elif m==5:books(o,x+.02,x+.26,-.10,.07,z,flat=True,seed=k);o.ball('amber',(x+.42,-.02,z+.065),.065,18,10);o.cyl('black',x+.42,-.02,.035,z,z+.008,16)
            elif r==0:
                for q in(0,1):a=x+.01+q*(w-.05)/2;o.box('linen',a,a+(w-.08)/2,-D/2+.02,D/2-.03,z,z+.24,.012,2);o.box('walnut',a+(w-.08)/4-.04,a+(w-.08)/4+.04,-D/2+.015,-D/2+.022,z+.14,z+.17,.003)
            else:books(o,x,e,-.11,.08,z,.27,k,fill=1 if m%2 else .72)
def lowcase(o):
    bookcase(o,1.4,.86,.32,3,2,6);o.ball('toyblue',(-.45,0,1.02),.12,24,14);o.ring('chrome',(-.45,0,1.02),.135,.005,'y',28,6);o.cyl('walnut',-.45,0,.07,.86,.885,24,.004);books(o,.10,.60,-.10,.08,.86,.24,11)
def winerack(o):
    """Cava abierta: rombos de madera con botellas acostadas y mesada para servir."""
    W,D,H=1.5,.36,2.1;o.box('walnut',-W/2,W/2,D/2-.012,D/2,0,H,.002)
    for x in(-W/2,-.015,W/2-.03):o.box('walnut',x,x+.03,-D/2,D/2-.01,0,H,.004)
    for z in(0,.80,.98,H-.03):o.box('walnut',-W/2+.004,W/2-.004,-D/2+.004,D/2-.01,z,z+.03,.003)
    lab=['linen','red','amber','white'];k=0
    # nichos horizontales
    for z0,z1,nr in((1.01,2.07,8),):
        h=(z1-z0)/nr
        for r in range(nr):
            z=z0+r*h
            if r:o.box('walnut',-W/2+.03,W/2-.03,-D/2+.03,D/2-.02,z-.006,z+.004,.002)
            for c in range(12):
                x=-W/2+.03+.06+c*.1195+(.0 if c<6 else .012);k+=1
                if (k*7)%11 in(3,):continue
                bottle(o,x,D/2-.03,z+.043,'bottle' if k%4 else 'black',rx=90,lab=lab[k%4],n=12)
    # cajones abajo y repisa con copas
    for s in(-1,1):
        x0,x1=(-W/2+.03,-.015) if s<0 else (.015,W/2-.03)
        for i in range(2):o.box('oak',x0+.004,x1-.004,-D/2-.012,-D/2+.01,.035+i*.385,.41+i*.385,.004);o.handle((x0+x1)/2-.08,(x0+x1)/2+.08,-D/2-.012,.34+i*.385)
    for i in range(6):
        if i%3<2:wineglass(o,-.62+i*.095+(.25 if i>2 else 0),0,.83,i<2) if False else None
    o.box('stone',-W/2+.03,W/2-.03,-D/2+.0,D/2-.02,.828,.836,.002)
def winecooler(o):
    W,D,H=.60,.62,1.75;o.box('black',-W/2,W/2,-D/2+.06,D/2,0,H,.008);o.box('steel',-W/2,-W/2+.035,-D/2,-D/2+.05,.10,H,.004);o.box('steel',W/2-.035,W/2,-D/2,-D/2+.05,.10,H,.004)
    for z in(.10,H-.05):o.box('steel',-W/2+.03,W/2-.03,-D/2,-D/2+.05,z,z+.05,.004)
    o.box('screen',-W/2+.03,W/2-.03,-D/2+.050,-D/2+.058,.15,H-.05,.001);o.pull(W/2-.02,-D/2,.75,1.25,'chrome',.010);k=0
    for r in range(9):
        z=.20+r*.165;o.box('oak',-W/2+.04,W/2-.04,-D/2+.04,-D/2+.06,z-.02,z+.012,.003)
        for c in range(5):
            k+=1
            with o.at(-.21+c*.105,-D/2+.062,z+.052,rx=90):o.lathe('bottle' if k%3 else 'wine',[(.036,-.001),(.037,.004),(.030,.010),(.016,.013),(.016,.024),(.013,.025)],n=16)
def bike(o,k=1,frame='red',kids=False):
    """Rueda delantera hacia -y. k escala; el rodado chico lleva rueditas."""
    with o.at(k=k):
        r=.34;f,b=-.54,.50;hub=lambda y:(0,y,r)
        for y in(f,b):
            o.ring('rubber',hub(y),r-.018,.019,'x',44,8);o.ring('chrome',hub(y),r-.042,.010,'x',40,6);o.tube('chrome',[(-.05,y,r),(.05,y,r)],.014,10)
            for i in range(20):a=2*math.pi*i/20;q=(-1)**i*.022;o.tube('steel',[(q,y+.018*math.cos(a+.5),r+.018*math.sin(a+.5)),(0,y+(r-.045)*math.cos(a),r+(r-.045)*math.sin(a))],.0016,4)
        bb,st,ht,hb,sc=(0,.06,.30),(0,.20,.78),(0,-.36,.80),(0,-.395,.68),(0,.185,.72)
        if kids:sc=st=(0,.18,.62)
        T=lambda a,b,q=.016,m=frame:o.tube(m,[a,b],q,10)
        T(bb,st);T(sc,ht) if not kids else T((0,.13,.50),(0,-.39,.70));T(bb,hb,.019);T(ht,hb,.020)
        for s in(-1,1):T((s*.02,.06,.30),(s*.05,b,r),.010);T((s*.014,sc[1],sc[2]-.02),(s*.05,b,r),.009);o.tube(frame,[(s*.012,-.40,.665),(s*.045,-.42,.60),(s*.048,-.47,.48),(s*.048,f,r)],[.014,.013,.011,.009],8,smooth=2)
        hz=.93 if not kids else .95;o.tube('chrome',[ht,(0,-.345,hz-.02),(0,-.385,hz)],.013,10);o.tube('black',[(-.29,-.29,hz+.02),(-.16,-.36,hz+.03),(0,-.39,hz),(.16,-.36,hz+.03),(.29,-.29,hz+.02)],.011,10,smooth=3)
        for s in(-1,1):o.tube('walnut',[(s*.20,-.335,hz+.028),(s*.30,-.283,hz+.018)],.017,10);o.tube('black',[(s*.17,-.375,hz+.01),(s*.25,-.36,hz-.01)],.005,6)
        z=st[2]+(.10 if not kids else .06);T(st,(0,st[1]+.02,z),.012,'chrome');o.soft('walnut',-.07,.07,st[1]-.02,st[1]+.17,z,z+.055,.7,18,7);o.soft('walnut',-.026,.026,st[1]-.15,st[1]+.05,z+.005,z+.05,.7,16,6)
        with o.at(.055,0,0):o.ring('steel',(0,.06,.30),.085,.006,'x',28,6);o.ring('steel',(0,b,r),.035,.006,'x',18,6);o.tube('black',[(0,.06,.386),(0,b,r+.037)],.004,5);o.tube('black',[(0,.06,.214),(0,b,r-.037)],.004,5)
        for i in range(5):a=i*1.2566;o.tube('steel',[(.055,.06,.30),(.055,.06+.083*math.cos(a),.30+.083*math.sin(a))],.004,5)
        for s in(-1,1):o.tube('chrome',[(s*.07,.06,.30),(s*.085,.06+s*.12,.30-s*.11)],.008,8);y,zz=.06+s*.12,.30-s*.11;o.box('black',min(s*.09,s*.17),max(s*.09,s*.17),y-.04,y+.04,zz-.011,zz+.011,.006)
        for y,a0,a1 in((f,-10,120),(b,40,185)):o.tube('black' if not kids else 'amber',[(0,y+(r+.028)*math.cos(math.radians(a0+(a1-a0)*i/10)),r+(r+.028)*math.sin(math.radians(a0+(a1-a0)*i/10))) for i in range(11)],.012,6)
        if kids:
            for s in(-1,1):o.tube('steel',[(s*.05,b,r),(s*.20,b,.20),(s*.21,b,.11)],.009,8);o.ring('rubber',(s*.235,b,.085),.065,.020,'x',20,8);o.ball('white',(s*.235,b,.085),.045,12,7,.5,1,1)
            basket(o,0,-.60,.70,'amber')
        else:
            basket(o,0,-.60,.72,'oak');o.ball('chrome',(0,-.44,.70),.045,14,8,1,.9,1)
            for s in(-1,1):o.tube('black',[(s*.05,.22,.70),(s*.055,.62,.70)],.006,6);o.tube('black',[(s*.05,b,r+.01),(s*.055,.52,.70)],.005,6)
            for i in range(5):o.tube('black',[(-.055,.28+i*.08,.70),(.055,.28+i*.08,.70)],.005,5)
def basket(o,x,y,z,mat):
    o.box(mat,x-.13,x+.13,y-.09,y+.09,z,z+.008,.003)
    for i in range(4):
        q=i*.012;h=z+.02+i*.045;P=[(x-.13-q,y-.09-q,h),(x+.13+q,y-.09-q,h),(x+.13+q,y+.09+q,h),(x-.13-q,y+.09+q,h)];o.tube(mat,P,.007,6,True)
    for sx in(-1,1):
        for sy in(-1,1):o.tube(mat,[(x+sx*.13,y+sy*.09,z),(x+sx*.17,y+sy*.13,z+.165)],.007,6)
    for i in range(1,5):
        for sy in(-1,1):o.tube(mat,[(x-.13+i*.052,y+sy*.09,z),(x-.17+i*.068,y+sy*.13,z+.155)],.004,5)
def scooter(o):
    o.box('toyblue',-.07,.07,-.22,.30,.085,.105,.012,2);o.box('black',-.055,.055,-.18,.20,.105,.108,.001)
    for y in(-.33,.35):o.ring('rubber',(0,y,.07),.055,.016,'x',24,8);o.ball('white',(0,y,.07),.042,12,7,.6,1,1)
    o.tube('toyblue',[(0,-.20,.095),(0,-.28,.15),(0,-.30,.20)],.018,10,smooth=2)
    for s in(-1,1):o.tube('steel',[(s*.024,-.30,.17),(s*.024,-.33,.07)],.008,8)
    o.tube('steel',[(0,-.30,.16),(0,-.25,.82)],.015,12);o.tube('black',[(-.20,-.25,.83),(.20,-.25,.83)],.011,10)
    for s in(-1,1):o.tube('red',[(s*.09,-.25,.83),(s*.21,-.25,.83)],.017,10)
    o.box('black',-.03,.03,.28,.40,.135,.148,.005)
def train(o):
    """Locomotora de madera con dos vagones."""
    def wheels(ys,r=.045):
        for y in ys:
            for s in(-1,1):
                with o.at(s*.075,y,r,ry=90):o.cyl('red',0,0,r,-.012,.012,22,.004);o.cyl('oak',0,0,r*.35,-.016,.016,12)
    o.box('oak',-.06,.06,-.42,-.10,.05,.08,.008,2);wheels((-.36,-.26,-.16))
    with o.at(0,-.29,.135,rx=90):o.lathe('toyblue',[(.052,-.11),(.056,-.10),(.056,.12),(.050,.13)],n=26);o.lathe('amber',[(.05,.125),(.045,.14),(.001,.145)],n=24)
    o.box('red',-.062,.062,-.19,-.10,.08,.235,.008,2);o.box('black',-.040,.040,-.193,-.097,.165,.215,.004);o.box('black',-.0635,.0635,-.17,-.12,.165,.215,.004);o.box('amber',-.075,.075,-.205,-.085,.235,.253,.008,2);o.lathe('amber',[(.018,0),(.018,.05),(.028,.075),(.024,.075)],(0,-.36,.185),18);o.ball('amber',(0,-.28,.195),.02,12,7)
    for y,m in((.05,'green'),(.30,'amber')):
        o.box('oak',-.06,.06,y-.10,y+.10,.05,.08,.008,2);wheels((y-.06,y+.06));o.tube('steel',[(0,y-.16,.065),(0,y-.10,.065)],.006,6)
        if m=='green':
            for s in(-1,1):o.box(m,min(s*.05,s*.062),max(s*.05,s*.062),y-.10,y+.10,.08,.15,.004)
            for q in(-.10,.088):o.box(m,-.06,.06,y+q,y+q+.012,.08,.15,.004)
            for i in range(7):o.ball(['red','amber','toyblue','white'][i%4],(-.03+(i%3)*.03,y-.055+(i//3)*.05,.115+(i%2)*.018),.022,12,7)
        else:
            for i in range(3):
                with o.at(-.032+i*.032 if i<2 else -.016-.0,y-.09,.10+(.028 if i==2 else 0),rx=-90):o.cyl('walnut',0,0,.016,0,.18,14)
def blocks(o):
    R=random.Random(3);c=['red','toyblue','amber','green','oak'];s=.05
    P=[(-.11,0,0),(-.055,0,0),(0,0,0),(.055,0,0),(-.0825,0,1),(-.0275,0,1),(.0275,0,1),(-.055,0,2),(0,0,2)]
    for i,(x,y,z) in enumerate(P):
        with o.at(x,y,z*s,rz=R.uniform(-5,5)):o.box(c[(i*2+z)%5],-s/2,s/2,-s/2,s/2,0,s,.004)
    with o.at(-.0275,0,3*s):o.prism('red',[(-.05,0),(.05,0),(0,.055)],-.025,.025)
    for x,y,m,a in((.14,-.06,'green',20),(-.18,-.09,'amber',40)):
        with o.at(x,y,0,rz=a):o.box(m,-s/2,s/2,-s/2,s/2,0,s,.004)
    with o.at(.14,.08,0):o.cyl('toyblue',0,0,.026,0,.10,24,.003);o.lathe('red',[(.032,.10),(.001,.155)],n=24)
    with o.at(.0,-.14,0,rz=-20):o.prism('oak',[(-.07,0),(-.03,0)]+[(-.03*math.cos(a),.03*math.sin(a)) for a in [math.pi*i/10 for i in range(1,10)]]+[(.03,0),(.07,0),(.07,.055),(-.07,.055)],-.02,.02)
def tent(o):
    """Carpa de juego con almohadones."""
    H=1.55;b=.60;t=(0,0,1.40)
    for sx in(-1,1):
        for sy in(-1,1):o.tube('oak',[(sx*b,sy*b,0),(-sx*.07,-sy*.07,H+.07)],.013,8)
    q=lambda sx,sy,z:(sx*b*(1-z/1.46),sy*b*(1-z/1.46),z);e=.006
    def cloth(m,P):n=len(P);c=np.mean(P,0);d=c*V(1,1,0);d=d/(np.linalg.norm(d) or 1)*e;o.add(m,[*P,*[p-d for p in map(lambda p:V(*p),P)]],[(0,i,i+1) for i in range(1,n-1)]+[(n,n+i+1,n+i) for i in range(1,n-1)]+[t for i in range(n) for t in((i,(i+1)%n+n,(i+1)%n),(i,i+n,(i+1)%n+n))])
    for A,B in(((1,1),(-1,1)),((1,-1),(1,1)),((-1,1),(-1,-1))):
        for i in range(6):z0,z1=i*1.36/6+.02,(i+1)*1.36/6+.02;cloth('linen' if i%2 else 'red',[q(*A,z0),q(*B,z0),q(*B,z1),q(*A,z1)])
    for s in(-1,1):cloth('linen',[q(s,-1,.02),(s*.40,-.60,.02),(s*.30,-.36,.55),(0,-.12,1.16),q(s,-1,1.36)])
    o.cyl('grey',0,0,.52,0,.03,36,.01)
    for x,y,m,a in((-.18,.18,'amber',20),(.20,.14,'toyblue',-24)):
        with o.at(x,y,.14,rz=a,rx=-60):o.soft(m,-.17,.17,-.05,.05,-.17,.17,.45,18,7)
    with o.at(.05,-.10,.03,k=.7):teddy(o)
def toybox(o):
    o.box('white',-.42,.42,-.24,.24,.03,.40,.012,2)
    for x in(-.42,.36):
        for y in(-.24,.18):o.box('oak',x-.008,x+.068,y-.008,y+.068,0,.42,.01)
    o.box('oak',-.36,.36,-.20,.20,.33,.345,.002)
    for i,m in enumerate(('red','amber','toyblue')):
        with o.at(-.22+i*.22,-.243,.22,rx=90):o.prism(m,[(.07*math.cos(math.pi/2+k*math.pi/5)*(1 if k%2==0 else .42),.07*math.sin(math.pi/2+k*math.pi/5)*(1 if k%2==0 else .42)) for k in range(10)],0,.008,'z')
    o.ball('red',(-.22,.03,.46),.12,22,12);o.ring('white',(-.22,.03,.46),.119,.006,'z',28,6);o.ring('white',(-.22,.03,.46),.119,.006,'y',28,6)
    with o.at(.10,.02,.34,rz=-10,k=.95):teddy(o)
    with o.at(.31,-.03,.36,ry=24):o.box('toyblue',-.05,.05,-.05,.05,0,.10,.006)
def piano(o):
    o.box('black',-.75,.75,-.10,.28,0,1.18,.012,2);o.box('black',-.75,.75,-.36,-.08,.60,.66,.008);o.box('black',-.76,.76,-.12,.29,1.17,1.20,.008)
    for s in(-1,1):o.box('black',min(s*.75,s*.69),max(s*.75,s*.69),-.36,-.08,.60,.76,.012,2);o.tube('black',[(s*.70,-.32,.60),(s*.70,-.30,0)],[.028,.022],12)
    n=52;w=1.36/n
    for i in range(n):x=-.68+i*w;o.box('white',x+.0006,x+w-.0006,-.345,-.19,.66,.678,.0015)
    for i in range(n-1):
        if (i%7) in(0,2,3,5,6):x=-.68+(i+1)*w;o.box('black',x-.0065,x+.0065,-.285,-.19,.678,.690,.0015)
    o.box('black',-.70,.70,-.19,-.10,.66,.80,.006);o.box('walnut',-.30,.30,-.155,-.13,.86,1.06,.004)
    with o.at(0,-.163,.97,rx=-8):o.box('white',-.21,-.004,-.004,.0,-.12,.13,.001);o.box('white',.004,.21,-.004,.0,-.12,.13,.001)
    for i in range(2):o.box('amber',-.06+i*.09,-.03+i*.09,-.17,-.08,.05,.062,.004)
    o.legs('black',-.26,.26,-.82,-.62,.46,.018,.01);o.box('black',-.31,.31,-.88,-.56,.44,.48,.008);o.box('red',-.30,.30,-.87,-.57,.475,.54,.03,2)
def desk(o):
    o.box('oak',-.75,.75,-.35,.35,.72,.75,.008,2);o.legs('black',-.66,.66,-.28,.28,.72,.018,.04)
    o.box('white',.30,.72,-.30,.32,.42,.72,.006)
    for i in(0,1):o.box('white',.305,.715,-.318,-.298,.425+i*.147,.567+i*.147,.004);o.handle(.46,.56,-.318,.535+i*.147)
    o.box('black',-.32,.32,.10,.125,.90,1.28,.006);o.box('screen',-.31,.31,.0975,.103,.91,1.27,.003);o.box('steel',-.03,.03,.13,.15,.76,1.05,.004);o.box('steel',-.11,.11,.04,.22,.75,.758,.004);o.box('grey',-.22,.16,-.20,-.07,.75,.765,.005)
    for r in range(4):
        for c in range(12):o.box('white',-.212+c*.0302,-.186+c*.0302,-.190+r*.029,-.166+r*.029,.765,.769,.001)
    o.soft('black',.22,.28,-.19,-.09,.75,.78,.8,14,6);o.cyl('black',-.60,.18,.08,.75,.765,24,.004);o.tube('black',[(-.60,.18,.76),(-.66,.18,1.02),(-.46,.08,1.20)],.007,8)
    with o.at(-.44,.07,1.17,ry=-24):o.lathe('amber',[(.018,.05),(.03,.045),(.07,-.02),(.066,-.02),(.026,.036)],n=24)
    books(o,.36,.66,.10,.28,.75,flat=True)
    # sillón de trabajo
    with o.at(-.05,-.72,0,rz=180):
        for i in range(5):a=i*1.2566+.3;o.tube('black',[(0,0,.09),(.27*math.cos(a),.27*math.sin(a),.065)],[.022,.014],8);o.ball('black',(.28*math.cos(a),.28*math.sin(a),.03),.03,12,7)
        o.tube('steel',[(0,0,.08),(0,0,.43)],.024,12);o.box('blue',-.25,.25,-.24,.25,.43,.51,.04,3);o.tube('black',[(0,-.18,.44),(0,-.31,.50),(0,-.30,.70)],.02,10,smooth=3)
        with o.at(0,-.27,.82,rx=8):o.box('blue',-.23,.23,-.035,.03,-.24,.26,.035,3)
        for s in(-1,1):o.tube('black',[(s*.24,.02,.45),(s*.30,.02,.52),(s*.30,.02,.66)],.012,8);o.box('black',s*.30-.03,s*.30+.03,-.10,.14,.66,.685,.01,2)
SET=[('sofa-tres','Three-seat sofa','Sofá de tres cuerpos','living',lambda o:sofa(o)),('sofa-dos','Two-seat sofa','Sofá de dos cuerpos','living',lambda o:sofa(o,2)),('sofa-chaise','Sofa with chaise','Sofá con chaise longue','living',lambda o:sofa(o,3,'grey',True)),('sillon-madera','Wooden lounge chair','Sillón de madera','living',armchair),('mesa-ratona','Coffee table with flowers','Mesa ratona con flores','living',coffee),('mueble-tv','Media unit with television','Mueble con televisor','living',tvunit),('lampara-arco','Arc floor lamp','Lámpara de pie en arco','living',floorlamp),('planta-interior','Indoor plant','Planta de interior','living',plantpot),
('biblioteca','Bookcase with books','Biblioteca con libros','living',bookcase),('biblioteca-baja','Low bookcase with globe','Biblioteca baja con globo','living',lowcase),('cava-madera','Wooden wine rack','Cava de vinos de madera','kitchen',winerack),('cava-refrigerada','Wine cooler','Cava de vinos refrigerada','kitchen',winecooler),('escritorio','Desk with computer','Escritorio con computadora','living',desk),('piano','Upright piano','Piano vertical','living',piano),
('bicicleta','Bicycle with basket','Bicicleta con canasto','ride',lambda o:bike(o)),('bicicleta-chicos','Children\'s bicycle','Bicicleta infantil con rueditas','ride',lambda o:bike(o,.62,'toyblue',True)),('monopatin','Scooter','Monopatín','ride',scooter),
('tren-madera','Wooden train','Tren de madera','play',train),('oso','Teddy bear','Oso de peluche','play',teddy),('bloques-madera','Building blocks','Bloques de madera','play',blocks),('carpa-juego','Play tent','Carpa de juego','play',tent),('baul-juguetes','Toy box','Baúl de juguetes','play',toybox)]
