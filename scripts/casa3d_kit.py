"""Piezas para dibujar muebles y objetos propios en 3D (25 dic 2026). Metros, apoyado en z = 0, frente hacia -y.
   Cada pieza lleva un material de MAT: (tinta de Axo, color, transparencia, metal, rugosidad)."""
import math,numpy as np,mapbox_earcut as ear
MAT={'white':(0,'#f5f4f0',1,0,.35),'ceramic':(0,'#fbfbf9',1,0,.12),'linen':(0,'#ece7dc',1,0,.95),'oak':(1,'#cfa873',1,0,.6),'walnut':(1,'#8a5f3e',1,0,.55),'amber':(1,'#e3a83a',1,0,.6),'blue':(2,'#3f6390',1,0,.85),'toyblue':(2,'#2f72d6',1,0,.45),'red':(3,'#c9483a',1,0,.6),'wine':(3,'#5e1a2b',1,0,.25),'steel':(4,'#b9c0c5',1,.85,.32),'chrome':(4,'#dfe3e6',1,1,.12),'grey':(4,'#9aa1a6',1,0,.9),'stone':(4,'#c9c6bf',1,0,.4),'black':(5,'#24282c',1,0,.5),'rubber':(5,'#1b1d1f',1,0,.95),'glass':(6,'#c3dce8',.34,0,.05),'screen':(5,'#14181c',1,0,.08),'green':(7,'#5d8a62',1,0,.85),'bottle':(7,'#2f5a3a',1,0,.15),'water':(6,'#a9d3e2',.6,0,.05)}
V=lambda *a:np.array(a,float)
class Obj:
    def __init__(s):s.m={};s.f=lambda p:p;s.stack=[]
    # colocación: con o.at(x,y,z,rz=…,rx=…): …
    def at(s,x=0,y=0,z=0,rz=0,rx=0,ry=0,k=1,mx=False):
        def R(a,i):
            c,q=math.cos(math.radians(a)),math.sin(math.radians(a));M=np.eye(3);j,l=[(1,2),(2,0),(0,1)][i];M[j,j]=c;M[j,l]=-q;M[l,j]=q;M[l,l]=c;return M
        A=R(rz,2)@R(ry,1)@R(rx,0)*k
        if mx:A=np.diag([-1,1,1])@A
        t=V(x,y,z);old=s.f;return _Ctx(s,lambda P:old(P@A.T+t))
    def add(s,mat,P,T):
        """Triángulos cerrados: se orientan hacia afuera por el signo del volumen."""
        P=np.asarray(P,float);T=np.asarray(T,int);P=s.f(P);a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]];o=P.mean(0);v=np.einsum('ij,ij->i',a-o,np.cross(b-o,c-o)).sum()
        if v<0:T=T[:,::-1]
        a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]];ok=np.linalg.norm(np.cross(b-a,c-a),axis=1)>1e-9;s.m.setdefault(mat,[]).extend(np.round(np.stack([a,b,c],1)[ok],5).tolist())
    def rings(s,mat,R,cap=True):
        """Une anillos con igual cantidad de puntos."""
        n=len(R[0]);P=np.vstack(R);T=[]
        for i in range(len(R)-1):
            for j in range(n):
                k=(j+1)%n;a,b,c,d=i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j;T+=[(a,b,c),(a,c,d)]
        if cap:
            for i in(0,len(R)-1):
                P=np.vstack([P,np.mean(R[i],0)]);c=len(P)-1
                for j in range(n):t=(i*n+j,i*n+(j+1)%n,c);T.append(t if i else t[::-1])
        s.add(mat,P,T)
    def box(s,mat,x0,x1,y0,y1,z0,z1,r=.008,seg=1,top=None):
        """Caja con cantos redondeados. top: achique del remate superior (conicidad)."""
        r=min(r,(x1-x0)/2.001,(y1-y0)/2.001,(z1-z0)/2.001);cx,cy=(x0+x1)/2,(y0+y1)/2
        def ring(z,q,k=1):
            out=[]
            for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
                X,Y=(x1-r if sx>0 else x0+r),(y1-r if sy>0 else y0+r)
                for i in range(seg+1):a=math.radians(a0+90*i/seg);out.append((cx+(X+q*math.cos(a)-cx)*k,cy+(Y+q*math.sin(a)-cy)*k,z))
            return np.array(out)
        k=top or 1;R=[ring(z0+r-r*math.cos(math.pi/2*i/seg),r*math.sin(math.pi/2*i/seg)) for i in range(seg+1)]+[ring(z1-r+r*math.sin(math.pi/2*i/seg),r*math.cos(math.pi/2*i/seg),k) for i in range(seg+1)];s.rings(mat,R)
    def soft(s,mat,x0,x1,y0,y1,z0,z1,p=.35,n=20,m=9):
        """Almohadón: superelipsoide."""
        c=V((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);h=V((x1-x0)/2,(y1-y0)/2,(z1-z0)/2);e=lambda v,q:math.copysign(abs(v)**q,v)
        s.rings(mat,[np.array([c+h*V(e(math.cos(a),p*1.6)*e(math.cos(b),p),e(math.cos(a),p*1.6)*e(math.sin(b),p),e(math.sin(a),.8)) for b in np.linspace(0,2*math.pi,n,endpoint=False)]) for a in np.linspace(-math.pi/2*.98,math.pi/2*.98,m)])
    def lathe(s,mat,prof,c=(0,0,0),n=24,sx=1,sy=1,cap=True):
        s.rings(mat,[np.array([(c[0]+max(r,1e-4)*sx*math.cos(2*math.pi*i/n),c[1]+max(r,1e-4)*sy*math.sin(2*math.pi*i/n),c[2]+z) for i in range(n)]) for r,z in prof],cap)
    def cyl(s,mat,x,y,r,z0,z1,n=16,b=0):s.lathe(mat,[(r-b,z0),(r,z0+b),(r,z1-b),(r-b,z1)] if b else [(r,z0),(r,z1)],(x,y,0),n)
    def tube(s,mat,pts,r,n=8,closed=False,smooth=0):
        P=[V(*p) for p in pts]
        if smooth:
            Q=P[:];out=[]
            for i in range(len(Q)-1):
                a,b,c,d=Q[max(i-1,0)],Q[i],Q[i+1],Q[min(i+2,len(Q)-1)]
                for k in range(smooth):t=k/smooth;out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
            P=out+[Q[-1]]
        R=[];up=None;m=len(P)
        for i in range(m):
            d=(P[(i+1)%m]-P[i-1]) if closed else P[min(i+1,m-1)]-P[max(i-1,0)];d/=np.linalg.norm(d)
            if up is None:up=V(0,0,1) if abs(d[2])<.9 else V(1,0,0)
            u=up-d*(up@d);u/=np.linalg.norm(u);up=u;w=np.cross(d,u);rr=float(np.interp(i/(m-1),np.linspace(0,1,len(r)),r)) if isinstance(r,(list,tuple)) else r;R.append(np.array([P[i]+rr*(u*math.cos(2*math.pi*k/n)+w*math.sin(2*math.pi*k/n)) for k in range(n)]))
        if closed:R.append(R[0]);s.rings(mat,R,False)
        else:s.rings(mat,R)
    def ring(s,mat,c,R,r,axis='z',n=28,k=8):
        A={'z':(0,1),'y':(0,2),'x':(1,2)}[axis];p=[]
        for i in range(n):q=[*c];q[A[0]]+=R*math.cos(2*math.pi*i/n);q[A[1]]+=R*math.sin(2*math.pi*i/n);p.append(q)
        s.tube(mat,p,r,k,True)
    def ball(s,mat,c,r,n=16,m=9,sx=1,sy=1,sz=1):s.lathe(mat,[(r*math.cos(a),r*sz*math.sin(a)) for a in np.linspace(-math.pi/2*.97,math.pi/2*.97,m)],c,n,sx,sy)
    def prism(s,mat,poly,y0,y1,axis='y',holes=()):
        """Contorno (x,z) extruido en y; con axis='z', contorno (x,y) extruido en z; con 'x', (y,z) en x."""
        rings=[poly,*holes];pts=np.array([p for r in rings for p in r],float);ends=np.cumsum([len(r) for r in rings]).astype(np.uint32);T=ear.triangulate_float64(pts,ends).reshape(-1,3);n=len(pts)
        put={'y':lambda p,h:(p[0],h,p[1]),'z':lambda p,h:(p[0],p[1],h),'x':lambda p,h:(h,p[0],p[1])}[axis];P=[put(p,y0) for p in pts]+[put(p,y1) for p in pts];F=[]
        ar=lambda r:sum(r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1] for i in range(len(r)));tri=lambda t:(pts[t[1]][0]-pts[t[0]][0])*(pts[t[2]][1]-pts[t[0]][1])-(pts[t[1]][1]-pts[t[0]][1])*(pts[t[2]][0]-pts[t[0]][0])
        for t in T:
            t=tuple(int(q) for q in t);t=t if tri(t)>0 else t[::-1];F+=[t[::-1],tuple(q+n for q in t)]
        a=0
        for q,r in enumerate(rings):
            m=len(r);ccw=(ar(r)>0)==(q==0)
            for i in range(m):
                j=(i+1)%m;A,B=a+i,a+j
                if not ccw:A,B=B,A
                F+=[(A,B,B+n),(A,B+n,A+n)]
            a+=m
        s.add(mat,P,F)
    # detalles que se repiten
    def legs(s,mat,x0,x1,y0,y1,h,r=.02,sp=0,r2=None):
        for x,a in((x0,-1),(x1,1)):
            for y,b in((y0,-1),(y1,1)):s.tube(mat,[(x,y,h),(x+a*sp,y+b*sp,0)],[r,r2 or r*.7],10)
    def handle(s,x0,x1,y,z,mat='black',r=.006):
        s.tube(mat,[(x0,y,z),(x0,y-.028,z),(x1,y-.028,z),(x1,y,z)],r,6)
    def pull(s,x,y,z0,z1,mat='black',r=.006):s.tube(mat,[(x,y,z0),(x,y-.028,z0),(x,y-.028,z1),(x,y,z1)],r,6)
    def tap(s,x,y,z,h=.2,out=.14,mat='chrome'):
        """Canilla: sale hacia -y."""
        s.cyl(mat,x,y,.024,z,z+.012,14);s.tube(mat,[(x,y,z),(x,y,z+h*.72),(x,y-out*.25,z+h),(x,y-out*.8,z+h*.96),(x,y-out,z+h*.72)],.011,10,smooth=4);s.tube(mat,[(x+.012,y,z+.06),(x+.062,y,z+.085)],.006,8)
class _Ctx:
    def __init__(s,o,f):s.o,s.n=o,f
    def __enter__(s):s.old=s.o.f;s.o.f=s.n;return s.o
    def __exit__(s,*_):s.o.f=s.old
def shell(o,mat,ro,ri,base,c=(0,0,0),n=36,sx=1,sy=1):
    """Recipiente: perfil de afuera (de abajo a arriba) y de adentro (de arriba a abajo)."""
    o.lathe(mat,ro+ri,c,n,sx,sy)
def squircle(o,mat,prof,c=(0,0,0),n=36,p=.55):
    """Cuba de planta redondeada-rectangular: perfil (semiancho, semifondo, z)."""
    e=lambda v:math.copysign(abs(v)**p,v);o.rings(mat,[np.array([(c[0]+a*e(math.cos(2*math.pi*i/n)),c[1]+b*e(math.sin(2*math.pi*i/n)),c[2]+z) for i in range(n)]) for a,b,z in prof])
