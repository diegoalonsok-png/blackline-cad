"""Autos propios de Blackline para Axo y Blocks (25 dic 2026). Dibujo propio, en metros: trompa hacia -y, apoyado en z = 0.
   python3 scripts/axo-autos.py <salida.json>   después: node scripts/axo-autos.mjs <salida.json>
   Cada auto se arma con dos cartas: el costado (s, z) y la tira central (recorrido del perfil, ancho). Las dos se parten en
   una sola red de líneas, así las zonas pegadas comparten vértices y las juntas quedan cerradas."""
import sys,json,math
import numpy as np, mapbox_earcut as ear
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union,polygonize
from shapely import set_precision,prepare
WHITE,AMBER,BLUE,RED,PALE,BLACK,GLASS,GREEN=range(8)
def smooth(P,n=10,sharp=()):
    """Curva suave por los puntos (Catmull-Rom centrípeta simplificada); en `sharp` conserva la esquina."""
    out=[];P=[np.array(p,float) for p in P];m=len(P)
    for i in range(m-1):
        a,b=P[i],P[i+1];L=np.linalg.norm(b-a)
        def tan(j):
            if j in sharp or j in(0,m-1):return None
            u,v=P[j]-P[j-1],P[j+1]-P[j];lu,lv=np.linalg.norm(u),np.linalg.norm(v);t=u/lu*lv+v/lv*lu;return t/np.linalg.norm(t)
        ta,tb=tan(i),tan(i+1);ta=(b-a)/L if ta is None else ta;tb=(b-a)/L if tb is None else tb
        k=max(2,int(n*min(1,L/.7)+1))
        for q in range(k):
            t=q/k;h=[2*t**3-3*t*t+1,t**3-2*t*t+t,-2*t**3+3*t*t,t**3-t*t];out.append(h[0]*a+h[1]*L*ta+h[2]*b+h[3]*L*tb)
    out.append(P[-1]);return [tuple(p) for p in out]
def rounded(P,r):
    g=Polygon(P);return g.buffer(-r,join_style=1,quad_segs=4).buffer(r,join_style=1,quad_segs=4)
class Mesh:
    def __init__(s):s.by={}
    def tri(s,ink,a,b,c):s.by.setdefault(ink,[]).append([[round(float(q),5) for q in v] for v in (a,b,c)])
    def quad(s,ink,a,b,c,d):s.tri(ink,a,b,c);s.tri(ink,a,c,d)
    def chart(s,region,zones,lines,place,base,flip=False,holes=()):
        """Parte `region` con las líneas y las zonas, y lleva cada cara al espacio con place(u,v)."""
        net=[region.boundary]+[z.boundary for _,z in zones]+[l for l in lines]
        net=[l.intersection(region.buffer(1e-6)) for l in net];net=set_precision(unary_union(net),1e-5);zs=[(k,z) for k,z in zones];[prepare(z) for _,z in zs];rr=region.buffer(1e-5);prepare(rr)
        for f in polygonize(net):
            c=f.representative_point()
            if f.area<1e-7 or not rr.contains(c):continue
            ink=base
            for k,z in zs:
                if z.contains(c):ink=k
            if ink is None:continue
            V=np.array(f.exterior.coords[:-1]);rings=[len(V)]
            for h in f.interiors:H=np.array(h.coords[:-1]);V=np.vstack([V,H]);rings.append(len(V))
            T=ear.triangulate_float64(V,np.array(rings,dtype=np.uint32)).reshape(-1,3);Q=[place(*v) for v in V]
            for t in T:
                a,b,c2=(V[i] for i in t)
                if abs((b[0]-a[0])*(c2[1]-a[1])-(b[1]-a[1])*(c2[0]-a[0]))<1e-9:continue
                ccw=(b[0]-a[0])*(c2[1]-a[1])-(b[1]-a[1])*(c2[0]-a[0])>0
                i,j,k=t if ccw!=flip else (t[0],t[2],t[1]);s.tri(ink,Q[i],Q[j],Q[k])
    def lathe(s,ink,prof,c,side,n=28):
        """Perfil (radio, x hacia afuera) girado sobre el eje de la rueda."""
        P=[[ (c[0]+side*x,c[1]+r*math.cos(2*math.pi*i/n),c[2]+r*math.sin(2*math.pi*i/n)) for i in range(n)] for r,x in prof]
        for a,b in zip(P,P[1:]):
            for i in range(n):
                j=(i+1)%n;q=(a[i],a[j],b[j],b[i]) if side<0 else (a[i],b[i],b[j],a[j])
                for t in ((q[0],q[1],q[2]),(q[0],q[2],q[3])):
                    if np.linalg.norm(np.cross(np.subtract(t[1],t[0]),np.subtract(t[2],t[0])))>1e-8:s.tri(ink,*t)
    def ball(s,ink,c,r,m=6,n=10):
        """Volumen redondeado (superelipse) para espejos y manijas."""
        e=lambda v,p:math.copysign(abs(v)**p,v);P=[[(c[0]+r[0]*e(math.cos(a),.6)*e(math.cos(b),.6),c[1]+r[1]*e(math.cos(a),.6)*e(math.sin(b),.6),c[2]+r[2]*e(math.sin(a),.6)) for b in np.linspace(0,2*math.pi,n,endpoint=False)] for a in np.linspace(-math.pi/2,math.pi/2,m)]
        for a,b in zip(P,P[1:]):
            for i in range(n):
                j=(i+1)%n
                for t in ((a[i],a[j],b[j]),(a[i],b[j],b[i])):
                    if np.linalg.norm(np.cross(np.subtract(t[1],t[0]),np.subtract(t[2],t[0])))>1e-9:s.tri(ink,*t)
    def slab(s,ink,x0,x1,y0,y1,z0,z1):
        p=[(x,y,z) for z in(z0,z1) for x,y in((x0,y0),(x1,y0),(x1,y1),(x0,y1))]
        for q in((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):s.quad(ink,*[p[i] for i in q])
def car(o):
    """o: medidas del auto. `top` es el perfil, de la trompa a la cola, por arriba."""
    M=Mesh();L,W=o['L'],o['W']/2;R=o.get('R',.33);wy=o['axles'];belt=o['belt'];roofz=max(z for _,z in o['top']);sill=o.get('sill',.2);body=o['ink'];arch=R+.055
    top=smooth(o['top'],9,o.get('sharp',()))
    outline=Polygon([(top[0][0],sill+.05),(top[0][0]+.05,sill)]+[(top[-1][0]-.05,sill),(top[-1][0],sill+.05)]+top[::-1]);assert outline.is_valid
    low=lambda p,q:[(p[0]*(1-t)+q[0]*t,p[1]*(1-t)+q[1]*t) for t in(0,.34,.67)];foot=(top[0][0],sill+.05),(top[-1][0],sill+.05);top=low(foot[0],top[0])+top[:-1]+[(top[-1][0]*(1-t)+foot[1][0]*t,top[-1][1]*(1-t)+foot[1][1]*t) for t in(0,.33,.66,1)]
    outline=Polygon([(top[0][0]+.05,sill),(top[-1][0]-.05,sill)]+top[::-1]);assert outline.is_valid
    edge=LineString(top);r=o.get('round',.075)
    def width(y,z):
        """Media manga de la carrocería: panza, hombro, vidrios caídos hacia adentro y puntas más angostas."""
        if z<=belt:
            t=(z-sill)/(belt-sill);w=W-.05*max(0,1-t*2.4)**2-.045*max(0,(t-.62)/.38)**2
            w-=.012*math.exp(-((t-.50)/.05)**2)
        else:t=(z-belt)/max(.1,roofz-belt);w=W-.045-.03*min(1,(z-belt)/.03)-o.get('lean',.17)*t**1.25
        for e,k in((-L/2,o.get('nose',.17)),(L/2,o.get('tail',.10))):
            q=max(0,1-abs(y-e)/.95);w-=k*q**2.4
        for a in wy:
            q=math.hypot(y-a,z-R)-arch
            if -.01<q<.07:w+=.014*(1-max(0,q)/.07)
        d=edge.distance(Point(y,z))
        if d<r:w-=r*.8-math.sqrt(max(0,r*r-(r-d)**2))*.8
        return w
    arches=unary_union([Point(a,R).buffer(arch,quad_segs=9) for a in wy]);skirt=box(-9,-1,9,sill)
    side=outline.difference(arches)
    zones=[];z=lambda k,g:zones.append((k,g))
    z(BLACK if o.get('trim',True) else PALE,box(-9,sill-1,9,sill+.07));
    if o.get('clad'):z(BLACK,unary_union([Point(a,R).buffer(arch+.05,quad_segs=9) for a in wy]))
    if o.get('roof') is not None:z(o['roof'],Polygon([(o['cab'][0],belt),(o['cab'][3],belt),(9,9),(-9,9)]).intersection(outline))
    if o.get('front'):z(*o['front'])
    # vidrios: el contorno de la cabina corrido hacia adentro, con los parantes
    ca=o['cab'];cabin=Polygon([(ca[0],belt+.02),(ca[1],roofz),(ca[2],roofz),(ca[3],belt+.02)]).intersection(outline.buffer(-.075));glass=rounded(cabin.buffer(-.012).exterior.coords,.03) if cabin.geom_type=='Polygon' else cabin
    frame=glass.buffer(.018,join_style=1);z(BLACK,frame);panes=glass
    for a,b,w in o['posts']:panes=panes.difference(LineString([(a,belt-.1),(b,roofz+.1)]).buffer(w/2,cap_style=2))
    z(GLASS,panes)
    # juntas de puertas y manijas
    seam=[LineString(d).buffer(.006,cap_style=2,join_style=1) for d in o['doors']]
    z(BLACK,unary_union(seam).difference(frame))
    for k,g in o.get('side',[]):z(k,g)
    grid=[LineString([(y,-1),(y,3)]) for y in np.arange(-L/2,L/2+.01,.16)]+[LineString([(-4,h),(4,h)]) for h in(sill+.07,sill+.16,sill+(belt-sill)*.44,sill+(belt-sill)*.5,sill+(belt-sill)*.56,sill+(belt-sill)*.75,sill+(belt-sill)*.9,belt,belt+.03,belt+.16,belt+.3)]
    rings=[outline.buffer(-q).boundary for q in(r*.3,r)]+[unary_union([Point(a,R).buffer(arch+.07,quad_segs=9).boundary for a in wy])]
    for sg in(1,-1):M.chart(side,zones,grid+rings,lambda y,h,sg=sg:(sg*width(y,h),y,h),body,flip=sg<0)
    # tira central: recorre el perfil; u en [-1,1] va de lado a lado
    pts=np.array(top);pts=np.vstack([(top[0][0]+.05,sill),pts,(top[-1][0]-.05,sill)]);acc=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]);T=acc[-1]
    half=[width(*p) for p in pts]
    def at(t):
        i=min(len(acc)-2,max(0,int(np.searchsorted(acc,t,'right')-1)));q=(t-acc[i])/max(1e-9,acc[i+1]-acc[i]);return pts[i]*(1-q)+pts[i+1]*q,half[i]*(1-q)+half[i+1]*q
    nrm=[]
    for i in range(len(pts)):
        d=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)];d=d/np.linalg.norm(d);nrm.append((-d[1],d[0]))
    nrm=np.array(nrm)
    def crown(y,h):return .055 if h>belt+.05 else .05 if h>belt-.35 and abs(y)<L/2-.25 else .03
    cr=np.array([crown(*p) for p in pts])
    def place(t,u):
        i=min(len(acc)-2,max(0,int(np.searchsorted(acc,t,'right')-1)));q=(t-acc[i])/max(1e-9,acc[i+1]-acc[i]);p=pts[i]*(1-q)+pts[i+1]*q;w=half[i]*(1-q)+half[i+1]*q;n=nrm[i]*(1-q)+nrm[i+1]*q;c=(cr[i]*(1-q)+cr[i+1]*q)*(1-abs(u)**2.6)
        pull=.10*abs(u)**3*max(0,1-abs(abs(p[0])-L/2)/.25) if abs(p[0])>L/2-.25 else 0
        return (u*w,p[0]+n[0]*c-0*pull,max(sill-.0,p[1]+n[1]*c))
    def along(y=None,h=None,near=None,first=True):
        """Lugar del recorrido donde el perfil pasa por esa y o esa altura."""
        R_=range(len(pts)-1) if first else range(len(pts)-2,-1,-1);k=0 if y is not None else 1;v=y if y is not None else h
        for i in R_:
            a,b=pts[i][k],pts[i+1][k]
            if (a-v)*(b-v)<=0 and a!=b and pts[i][1]>sill+.02:return acc[i]+(acc[i+1]-acc[i])*(v-a)/(b-a)
        raise ValueError((y,h))
    band=lambda t0,t1,u0,u1,rr=0:(lambda b:b if not rr else b.buffer(-rr).buffer(rr,quad_segs=4))(box(min(t0,t1),u0,max(t0,t1),u1));C=[];c=lambda k,g:C.append((k,g));mir=lambda k,t0,t1,u0,u1,rr=0:(c(k,band(t0,t1,u0,u1,rr)),c(k,band(t0,t1,-u1,-u0,rr)))
    f=lambda h:along(h=h);b=lambda h:along(h=h,first=False)
    c(BLACK,band(0,f(sill+.07),-1,1));c(BLACK,band(b(sill+.07),T,-1,1))
    if o.get('roof') is not None:c(o['roof'],band(along(y=ca[1]),along(y=ca[2]),-1,1))
    w0,w1=along(y=ca[0]+.03),along(y=ca[1]-.02);c(BLACK,band(w0,w1,-.93,.93,.02));c(GLASS,band(w0+.05,w1-.03,-.89,.89,.02))
    if o.get('back',True):
        w2,w3=along(y=ca[2]+.05,first=False),along(y=ca[3]-.03,first=False);c(BLACK,band(w2,w3,-.90,.90,.02));c(GLASS,band(w2+.03,w3-.04,-.85,.85,.02))
    h0=along(y=o['hood']);c(BLACK,band(h0,h0+.012,-.86,.86));c(BLACK,unary_union([LineString([(h0,q*.86),(w0,q*.80)]).buffer(.006) for q in(-1,1)]))
    if o.get('trunk') is not None:
        t0=along(y=o['trunk'],first=False);t1=b(o['bumper']);c(BLACK,band(t1-.006,t1+.006,-1,1));c(BLACK,unary_union([LineString([(t0,q*.82),(t1,q*.82)]).buffer(.006) for q in(-1,1)]))
        if o.get('trunkline',True):c(BLACK,band(t0-.006,t0+.006,-.82,.82))
    if o.get('cover'):c(BLACK,band(along(y=o['cover'][0],first=False),along(y=o['cover'][1],first=False),-.80,.80))
    for k,h_0,h_1,u0,u1,rr in o['face']:
        (c(k,band(f(h_0),f(h_1),-u1,u1,rr)) if u0==0 else mir(k,f(h_0),f(h_1),u0,u1,rr))
    for k,h_0,h_1,u0,u1,rr in o['rear']:
        (c(k,band(b(h_0),b(h_1),-u1,u1,rr)) if u0==0 else mir(k,b(h_0),b(h_1),u0,u1,rr))
    lines=[LineString([(t,-2),(t,2)]) for t in acc[1:-1]]+[LineString([(-1,u),(T+1,u)]) for u in(-.95,-.8,-.55,-.28,0,.28,.55,.8,.95)]
    M.chart(box(0,-1,T,1),C,lines,place,body,flip=True)
    # piso, pasarruedas y ruedas
    yy=[(top[0][0]+.05,top[-1][0]-.05)]
    fw=lambda y:width(y,sill)-.0
    seg=np.linspace(yy[0][0],yy[0][1],14)
    for a,bb in zip(seg,seg[1:]):M.quad(BLACK,(-fw(a),a,sill),(-fw(bb),bb,sill),(fw(bb),bb,sill),(fw(a),a,sill))
    for a in wy:
        for sg in(1,-1):
            A=[t for t in np.linspace(0,math.pi*2,36) if R+arch*math.sin(t)>=sill-.03];A=np.linspace(math.asin(max(-1,(sill-R)/arch)),math.pi-math.asin(max(-1,(sill-R)/arch)),18)
            P=[(a+arch*math.cos(t),R+arch*math.sin(t)) for t in A];xi=W-.30
            for p,q in zip(P,P[1:]):
                M.quad(BLACK,*((sg*width(*p),*p),(sg*width(*q),*q),(sg*xi,*q),(sg*xi,*p))[::1 if sg>0 else -1]);M.tri(BLACK,(sg*xi,a,R),(sg*xi,*p),(sg*xi,*q))
            tw=o.get('tyre',.21);x=W-.035-tw/2;ctr=(sg*x,a,R);h=tw/2;rim=R*.70
            M.lathe(BLACK,[(rim*.6,-h),(R-.02,-h),(R,-h+.03),(R,h-.03),(R-.02,h),(rim+.012,h),(rim+.012,h-.02)],ctr,sg)
            M.lathe(PALE,[(rim+.012,h-.02),(rim-.012,h-.012),(rim-.03,h-.05)],ctr,sg);M.lathe(BLACK,[(rim-.03,h-.05),(.0001,h-.05)],ctr,sg)
            n=o.get('spokes',5)
            for i in range(n):
                t=2*math.pi*i/n+math.pi/2;w0_,w1_=.055,.032 if n>6 else .045
                P=[(rad*math.cos(t+s_*w_/max(rad,.05)/1),rad*math.sin(t+s_*w_/max(rad,.05)/1)) for rad,w_,s_ in((.05,w1_*.75,-1),(rim-.02,w0_/ (1.6 if n>6 else 1),-1),(rim-.02,w0_/(1.6 if n>6 else 1),1),(.05,w1_*.75,1))]
                Z=[(sg*(x+h-.012),a+p[0],R+p[1]) for p in P];Y=[(sg*(x+h-.05),a+p[0],R+p[1]) for p in P];q=1 if sg>0 else -1
                M.quad(PALE,*Z[::q])
                for u in(0,2):M.quad(PALE,*[Z[u],Y[u],Y[u+1],Z[u+1]][::q])
            M.lathe(PALE,[(.07,h-.045),(.07,h-.004),(.0001,h-.001)],ctr,sg,14)
    # espejos y manijas
    ym=o.get('mirror',ca[0]+.33);zm=belt+.09
    for sg in(1,-1):
        xw=width(ym,belt);M.ball(body if o.get('mirrorink') is None else o['mirrorink'],(sg*(xw+.10),ym,zm),(.095,.055,.065));M.slab(BLACK,*sorted((sg*(xw-.03),sg*(xw+.05))),ym-.02,ym+.02,belt+.02,belt+.05)
        for yh in o['handles']:xh=width(yh,belt-.1);M.ball(BLACK if o.get('darkhandles') else PALE,(sg*(xh+.012),yh,belt-.10),(.016,.085,.014),5,8)
    for part in o.get('extra',[]):part(M,width,place,along)
    return M
box_=lambda y0,z0,y1,z1,r=.0:box(y0,z0,y1,z1) if not r else box(y0,z0,y1,z1).buffer(-r).buffer(r,quad_segs=4)
lamp=lambda P:rounded(P,.012)
def hatch():
    L=4.1;n=-L/2;return dict(L=L,W=1.78,ink=GREEN,belt=.92,axles=(-1.27,1.30),R=.32,sill=.19,
     top=[(n,.42),(n+.02,.60),(n+.14,.76),(n+.60,.90),(n+1.02,.99),(-.20,1.42),(.30,1.475),(1.05,1.45),(1.66,1.34),(1.88,.98),(2.02,.80),(2.05,.45)],sharp=(4,8),
     cab=(-1.12,-.22,1.52,1.98),posts=[(.42,.36,.10),(1.34,1.18,.12)],hood=n+.20,trunk=1.63,bumper=.62,trunkline=False,
     doors=[[(-.86,.92),(-.92,.70),(-.80,.29),(.42,.29),(.42,.94)],[(.42,.29),(.92,.29),(1.02,.55),(1.32,.78),(1.36,.94)]],handles=(.27,1.12),
     side=[(WHITE,lamp([(n-.1,.66),(n+.46,.78),(n+.40,.70),(n+.10,.60),(n-.1,.58)])),(RED,lamp([(1.72,.95),(2.2,.95),(2.2,.76),(1.84,.78)]))],
     face=[(BLACK,.30,.46,0,.62,.02),(PALE,.40,.50,0,.22,.0),(BLACK,.56,.64,0,.52,.015),(WHITE,.575,.72,.60,1,.015),(WHITE,.33,.39,.72,.86,.01)],rear=[(RED,.76,.95,.70,1,.012),(PALE,.64,.74,0,.24,0),(BLACK,.27,.40,0,.7,.02)])
def sedan(ink=RED,taxi=False,ev=False):
    L=4.62;n=-L/2;o=dict(L=L,W=1.82,ink=ink,belt=.91,axles=(-1.40,1.38),R=.325,sill=.18,
     top=[(n,.42),(n+.02,.58),(n+.15,.73),(n+.70,.87),(n+1.25,.96),(-.22,1.375),(.25,1.43),(.75,1.41),(1.42,1.12),(1.66,1.01),(2.10,.98),(2.27,.90),(2.31,.72),(2.31,.44)],sharp=(4,),
     cab=(-1.03,-.24,.86,1.66),posts=[(.40,.34,.09),(1.10,.92,.09)],hood=n+.20,trunk=1.72,bumper=.60,trunkline=True,
     doors=[[(-.80,.92),(-.86,.70),(-.74,.28),(.40,.28),(.40,.93)],[(.40,.28),(.96,.28),(1.06,.52),(1.26,.74),(1.24,.93)]],handles=(.25,1.05),
     side=[(WHITE,lamp([(n-.1,.63),(n+.56,.74),(n+.46,.665),(n+.10,.57),(n-.1,.555)])),(RED if ink!=RED else BLACK,lamp([(1.90,.86),(2.5,.86),(2.5,.72),(2.06,.73)]))],
     face=[(BLACK,.27,.40,0,.66,.02),(BLACK,.46,.63,0,.40,.02),(PALE,.36,.45,0,.21,0),(WHITE,.555,.685,.58,1,.012)],rear=[(RED if ink!=RED else BLACK,.72,.86,.55,1,.012),(PALE,.60,.70,0,.23,0),(BLACK,.25,.36,0,.74,.02)])
    if ink==RED:o['rear'][0]=(AMBER,.72,.86,.55,1,.012);o['side'][1]=(AMBER,o['side'][1][1])
    if taxi:
        chk=[(BLACK if (i+j)%2 else WHITE,box(-1.0+i*.12,.56+j*.075,-1.0+i*.12+.12,.56+j*.075+.075)) for i in range(17) for j in range(2)];o['side']=chk+o['side']
        def sign(M,*_):M.slab(BLACK,-.30,.30,.10,.30,1.45,1.50);M.slab(WHITE,-.27,.27,.13,.27,1.50,1.64)
        o['extra']=[sign]
    if ev:
        o.update(roof=BLACK,ink=WHITE,spokes=9,darkhandles=True);o['face']=[(BLACK,.27,.37,0,.80,.02),(BLACK,.52,.64,0,.56,.02),(GLASS,.555,.685,.58,1,.012),(PALE,.40,.48,0,.21,0)];o['side'][0]=(GLASS,o['side'][0][1]);o['rear'][0]=(RED,.76,.82,0,1,.008);o['side'][1]=(RED,lamp([(1.98,.83),(2.5,.83),(2.5,.76),(2.05,.765)]))
    return o
def suv():
    L=4.66;n=-L/2;return dict(L=L,W=1.90,ink=AMBER,belt=1.07,axles=(-1.37,1.36),R=.37,sill=.25,clad=True,lean=.14,round=.08,
     top=[(n,.52),(n+.01,.78),(n+.10,.93),(n+.55,1.05),(n+1.02,1.11),(-.36,1.60),(.10,1.665),(1.10,1.655),(1.96,1.58),(2.18,1.14),(2.30,.98),(2.33,.56)],sharp=(4,8),
     cab=(-1.24,-.38,1.80,2.24),posts=[(.34,.28,.10),(1.26,1.18,.10)],hood=n+.16,trunk=1.93,bumper=.72,trunkline=False,
     doors=[[(-.94,1.08),(-.98,.85),(-.84,.38),(.34,.38),(.34,1.09)],[(.34,.38),(.88,.38),(.98,.66),(1.24,.90),(1.27,1.09)]],handles=(.18,1.05),
     side=[(WHITE,lamp([(n-.1,.90),(n+.42,.96),(n+.36,.86),(n+.08,.79),(n-.1,.79)])),(RED,lamp([(2.02,1.09),(2.6,1.09),(2.6,.86),(2.14,.88)]))],
     face=[(BLACK,.32,.52,0,.72,.02),(PALE,.36,.44,0,.45,.01),(BLACK,.62,.90,0,.46,.03),(PALE,.74,.78,0,.42,.0),(PALE,.54,.62,0,.2,0),(WHITE,.79,.90,.56,1,.012),(WHITE,.56,.62,.70,.86,.01)],rear=[(RED,.86,1.09,.74,1,.012),(PALE,.76,.86,0,.22,0),(BLACK,.33,.60,0,.80,.02),(PALE,.36,.42,0,.45,.01)],
     extra=[lambda M,*_:[M.slab(BLACK,*sorted((s*.60,s*.635)),-.20,1.55,1.69,1.72) or [M.slab(BLACK,*sorted((s*.60,s*.635)),y,y+.10,1.60,1.70) for y in(-.20,.65,1.45)] for s in(1,-1)]])
def city():
    L=3.6;n=-L/2;return dict(L=L,W=1.64,ink=BLUE,roof=WHITE,belt=.92,axles=(-1.18,1.20),R=.29,sill=.18,lean=.13,spokes=8,round=.07,
     top=[(n,.42),(n+.02,.64),(n+.16,.83),(n+.52,.94),(n+.80,1.00),(-.42,1.45),(.05,1.51),(.95,1.49),(1.46,1.38),(1.66,1.0),(1.77,.80),(1.80,.44)],sharp=(4,8),
     cab=(-1.08,-.44,1.34,1.74),posts=[(.50,.46,.10)],hood=n+.17,trunk=1.44,bumper=.60,trunkline=False,
     doors=[[(-.78,.92),(-.84,.70),(-.76,.28),(.44,.28),(.50,.55),(.50,.94)]],handles=(.34,),
     side=[],
     face=[(BLACK,.28,.42,0,.58,.02),(BLACK,.62,.68,0,.40,.01),(PALE,.43,.52,0,.23,0),(WHITE,.60,.80,.52,.80,.045)],rear=[(RED,.74,.92,.70,.88,.03),(PALE,.60,.70,0,.25,0),(BLACK,.26,.38,0,.7,.02)])
def pickup():
    L=5.3;n=-L/2;bed=(.62,2.55)
    def tray(M,width,place,along):
        w=.70;z0,z1=.70,1.075;y0,y1=bed
        for s in(1,-1):M.slab(PALE,*sorted((s*.74,s*.70)),y0,y1,z1,z1+.05)
        M.slab(PALE,-.74,.74,y0-.0,y0+.05,z1,z1+.05)
        for s in(1,-1):M.slab(BLACK,*sorted((s*.66,s*.71)),y0+.02,y0+.09,z1+.05,1.62)
        M.slab(BLACK,-.71,.71,y0+.02,y0+.09,1.60,1.66)
    return dict(L=L,W=1.88,ink=BLUE,belt=1.07,cover=(.66,2.50),axles=(-1.62,1.62),R=.385,sill=.30,clad=True,lean=.14,round=.06,
     top=[(n,.56),(n+.01,.84),(n+.09,.98),(n+.55,1.07),(n+1.08,1.12),(-1.00,1.62),(-.55,1.72),(.20,1.71),(.42,1.64),(.55,1.10),(2.58,1.09),(2.65,1.05),(2.65,.60)],sharp=(4,8,9,10),
     cab=(-1.60,-1.02,.32,.58),posts=[(-.30,-.34,.10)],hood=n+.16,trunk=2.62,bumper=.72,trunkline=False,
     doors=[[(-1.24,1.08),(-1.28,.85),(-1.14,.42),(-.30,.42),(-.30,1.09)],[(-.30,.42),(.42,.42),(.44,1.09)],[(.60,.42),(.60,1.08)]],handles=(-.46,.28),
     side=[(WHITE,lamp([(n-.1,.95),(n+.36,1.0),(n+.31,.86),(n-.1,.83)])),(RED,box(2.56,.80,2.8,1.04))],
     face=[(BLACK,.38,.58,0,.76,.02),(BLACK,.66,.95,0,.50,.03),(PALE,.79,.83,0,.46,0),(PALE,.60,.68,0,.2,0),(WHITE,.83,.95,.60,1,.012)],rear=[(RED,.80,1.04,.86,1,.01),(PALE,.60,.68,0,.22,0),(BLACK,.38,.58,0,.95,.02),(BLACK,.93,.98,0,.12,.01)],extra=[tray])
CARS={'car':city,'sport-hatchback':hatch,'spoiler-sport-sedan':sedan,'luxury-suv':suv,'carro-eletrico':lambda:sedan(WHITE,ev=True),'taxi':lambda:sedan(AMBER,taxi=True),'flatbed-delivery-van':pickup}
if __name__=='__main__':
    out={}
    for k,f in CARS.items():
        m=car(f());out[k]=m.by;print(k,sum(map(len,m.by.values())),{a:len(b) for a,b in m.by.items()})
    json.dump(out,open(sys.argv[1],'w'))
