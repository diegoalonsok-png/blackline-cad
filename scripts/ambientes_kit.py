"""Blackline · dibujante de ambientes (25 dic 2026): artefactos, muebles, muros, vanos y cotas en metros, con capas.
El mismo dibujo sale en DXF (cotas DIMENSION verdaderas) y en SVG para la miniatura."""
import math, ezdxf
from shapely.geometry import box, Polygon
from shapely.ops import unary_union
from ezdxf.enums import TextEntityAlignment
LAYERS={'MUROS':(7,50),'MUROS-RELLENO':(253,0),'PUERTAS':(30,25),'VENTANAS':(140,25),'VIDRIO':(150,18),'SANITARIOS':(4,25),'ARTEFACTOS':(4,25),'GRIFERIA':(8,13),'MESADAS':(7,25),'MOBILIARIO':(7,25),'ESCALERA':(6,18),'PLACARES':(8,18),'PISO':(9,9),'TEXTOS':(7,18),'COTAS':(82,13)}
class Room:
    def __init__(s): s.p=[]; s.w=[]; s.c=[]; s.d=[]; s.T=(0,0,0,1)
    def at(s,x,y,r=0,m=1): s.T=(x,y,r,m); return s
    def _t(s,q):
        x,y,r,m=s.T; a=math.radians(r); u,v=q[0]*m,q[1]; return (x+u*math.cos(a)-v*math.sin(a),y+u*math.sin(a)+v*math.cos(a))
    def poly(s,l,pts,close=True,fill=True,dash=False): s.p.append(('poly',l,[s._t(q) for q in pts],close,fill,dash))
    def line(s,l,a,b,dash=False): s.poly(l,[a,b],False,False,dash)
    def rect(s,l,x0,y0,x1,y1,r=0,fill=True,dash=False):
        if not r: return s.poly(l,[(x0,y0),(x1,y0),(x1,y1),(x0,y1)],True,fill,dash)
        P=[]
        for cx,cy,a in ((x1-r,y0+r,-90),(x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180)):
            for i in range(13): b=math.radians(a+7.5*i); P.append((cx+r*math.cos(b),cy+r*math.sin(b)))
        s.poly(l,P,True,fill,dash)
    def circ(s,l,x,y,r,fill=True,dash=False): s.p.append(('circ',l,s._t((x,y)),r,fill,dash))
    def ell(s,l,x,y,a,b,fill=True): s.poly(l,[(x+a*math.cos(i*math.pi/24),y+b*math.sin(i*math.pi/24)) for i in range(48)],True,fill)
    def arc(s,l,x,y,r,a0,a1,dash=False):
        n=max(6,int(abs(a1-a0)/6)); s.poly(l,[(x+r*math.cos(math.radians(a0+(a1-a0)*i/n)),y+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)],False,False,dash)
    def text(s,t,x,y,h): s.p.append(('text','TEXTOS',s._t((x,y)),t,h))
    # muros y vanos (coordenadas absolutas)
    def wall(s,x0,y0,x1,y1): s.w.append(box(min(x0,x1),min(y0,y1),max(x0,x1),max(y0,y1)))
    def shell(s,W,D,t=.15): s.W,s.D,s.t=W,D,t; s.w.append(box(-t,-t,W+t,D+t).difference(box(0,0,W,D)))
    def cut(s,x0,y0,x1,y1): s.c.append(box(min(x0,x1),min(y0,y1),max(x0,x1),max(y0,y1)))
    def side(s,k,a,b):
        t=s.t; return {'S':(a,-t,b,0),'N':(a,s.D,b,s.D+t),'W':(-t,a,0,b),'E':(s.W,a,s.W+t,b)}[k]
    def win(s,k,a,b,leaves=2):
        s.at(0,0); x0,y0,x1,y1=s.side(k,a,b) if isinstance(k,str) else k; s.cut(x0,y0,x1,y1); s.rect('VENTANAS',x0,y0,x1,y1)
        if x1-x0>y1-y0:
            m=(y0+y1)/2; s.line('VENTANAS',(x0,m-.02),(x1,m-.02)); s.line('VENTANAS',(x0,m+.02),(x1,m+.02))
            for i in range(leaves+1): x=x0+(x1-x0)*i/leaves; x=min(max(x,x0+.025),x1-.025); s.rect('VENTANAS',x-.025,m-.035,x+.025,m+.035)
        else:
            m=(x0+x1)/2; s.line('VENTANAS',(m-.02,y0),(m-.02,y1)); s.line('VENTANAS',(m+.02,y0),(m+.02,y1))
            for i in range(leaves+1): y=y0+(y1-y0)*i/leaves; y=min(max(y,y0+.025),y1-.025); s.rect('VENTANAS',m-.035,y-.025,m+.035,y+.025)
    def door(s,hx,hy,w,close,sweep=90,glass=False):
        """Bisagra (hx,hy), dirección de la hoja cerrada y giro de apertura."""
        s.at(hx,hy,close,1 ); k=1 if sweep>0 else -1; l='VIDRIO' if glass else 'PUERTAS'; e=.012 if glass else .04
        s.arc(l,0,0,w,0,sweep,dash=True); s.at(hx,hy,close+sweep); s.rect(l,0,-e if k>0 else 0,w,0 if k>0 else e)
    def slide(s,x0,y0,x1,y1): s.at(0,0); s.rect('PUERTAS',x0,y0,x1,y1)
    def glass(s,x0,y0,x1,y1): s.at(0,0); e=.008; s.rect('VIDRIO',min(x0,x1)-(e if x0==x1 else 0),min(y0,y1)-(e if y0==y1 else 0),max(x0,x1)+(e if x0==x1 else 0),max(y0,y1)+(e if y0==y1 else 0))
    # artefactos: origen en el medio del respaldo, mirando a +y
    def dshape(s,l,w,y0,d,fill=True): a=w/2; r=min(a,d*.62); s.poly(l,[(-a,y0),(a,y0)]+[(a*math.cos(i*math.pi/16),y0+d-r+r*math.sin(i*math.pi/16)) for i in range(17)],True,fill)
    def wc(s,x,y,r=0,tank=True):
        s.at(x,y,r); b=0
        if tank: s.rect('SANITARIOS',-.19,.01,.19,.18,.03); s.circ('GRIFERIA',0,.095,.022); b=.17
        s.dshape('SANITARIOS',.36,b,.50); s.dshape('SANITARIOS',.24,b+.11,.33)
        if not tank: s.line('GRIFERIA',(-.18,.07),(.18,.07))
    def bidet(s,x,y,r=0): s.at(x,y,r); s.dshape('SANITARIOS',.36,0,.53); s.dshape('SANITARIOS',.25,.13,.33); s.circ('GRIFERIA',0,.075,.024); s.rect('GRIFERIA',-.008,.075,.008,.19); s.circ('GRIFERIA',0,.29,.014)
    def basin(s,x,y,r=0,w=.5,d=.36,off=.07,kind='rect'):
        s.at(x,y,r); c=off+d/2
        if kind=='oval': s.ell('SANITARIOS',0,c,w/2,d/2); s.ell('SANITARIOS',0,c,w/2-.025,d/2-.025)
        else: s.rect('SANITARIOS',-w/2,off,w/2,off+d,.045); s.rect('SANITARIOS',-w/2+.03,off+.03,w/2-.03,off+d-.03,.035)
        s.circ('GRIFERIA',0,c,.018); s.circ('GRIFERIA',0,off-.02,.02); s.rect('GRIFERIA',-.009,off-.02,.009,off+.13)
    def top(s,x0,y0,x1,y1,r=0): s.at(0,0); s.rect('MESADAS',x0,y0,x1,y1,r)
    def tub(s,x,y,r=0,l=1.7,w=.75,kind='free'):
        s.at(x,y,r)
        if kind=='oval': s.ell('SANITARIOS',0,0,l/2,w/2); s.ell('SANITARIOS',0,0,l/2-.05,w/2-.05)
        elif kind=='in': s.rect('SANITARIOS',-l/2,-w/2,l/2,w/2); s.rect('SANITARIOS',-l/2+.07,-w/2+.07,l/2-.07,w/2-.07,w*.28)
        else: s.rect('SANITARIOS',-l/2,-w/2,l/2,w/2,w/2-.002); s.rect('SANITARIOS',-l/2+.035,-w/2+.035,l/2-.035,w/2-.035,w/2-.04)
        s.circ('GRIFERIA',0,0,.022); s.rect('GRIFERIA',l/2-.2,-.012,l/2+(.02 if kind!='in' else -.03),.012)
    def shower(s,x0,y0,x1,y1,wall='N',pan=True):
        s.at(0,0); cx,cy=(x0+x1)/2,(y0+y1)/2
        if pan: s.rect('SANITARIOS',x0,y0,x1,y1)
        for q in ((x0,y0),(x1,y0),(x1,y1),(x0,y1)): s.line('PISO',(cx,cy),q)
        s.rect('GRIFERIA',cx-.06,cy-.06,cx+.06,cy+.06)
        for i in range(1,4): s.line('GRIFERIA',(cx-.06,cy-.06+.03*i),(cx+.06,cy-.06+.03*i))
        r={'N':180,'S':0,'E':90,'W':-90}[wall]; p={'N':(cx,y1),'S':(cx,y0),'E':(x1,cy),'W':(x0,cy)}[wall]; s.at(*p,r); s.rect('GRIFERIA',-.012,0,.012,.24); s.circ('GRIFERIA',0,.30,.11); s.circ('GRIFERIA',0,.30,.02); s.rect('GRIFERIA',.16,0,.22,.05)
    def towel(s,x,y,r=0,w=.55): s.at(x,y,r); s.rect('GRIFERIA',-w/2,.05,w/2,.075); [s.rect('GRIFERIA',q-.012,0,q+.012,.05) for q in (-w/2+.04,w/2-.04)]
    # cocina: origen en el medio del respaldo, mirando a +y
    def sink(s,x,y,r=0,w=.75,d=.42,n=2,drain=False):
        s.at(x,y,r); y0=.10; s.rect('SANITARIOS',-w/2,y0,w/2,y0+d,.03); q=w-(.32 if drain else 0); x0=-w/2; k=q/n
        for i in range(n): a=x0+k*i+.03; b=x0+k*(i+1)-.03; s.rect('SANITARIOS',a,y0+.04,b,y0+d-.04,.05); s.circ('GRIFERIA',(a+b)/2,y0+d/2,.025)
        if drain: [s.line('GRIFERIA',(x0+q+.04+.055*i,y0+.05),(x0+q+.04+.055*i,y0+d-.05)) for i in range(5)]
        c=x0+q/2; s.circ('GRIFERIA',c,y0-.03,.022); s.rect('GRIFERIA',c-.01,y0-.03,c+.01,y0+.17)
    def hob(s,x,y,r=0,w=.60,d=.52,n=4):
        s.at(x,y,r); s.rect('ARTEFACTOS',-w/2,.04,w/2,.04+d,.02); P=[(-w*.25,.17),(w*.25,.17),(-w*.25,.40),(w*.25,.40)] if n==4 else [(-w*.25,.28),(w*.25,.28)]
        for px,py in P:
            R=.085 if n==4 else .12; s.circ('ARTEFACTOS',px,py,R); s.circ('GRIFERIA',px,py,R*.45)
            for u,v in ((1,0),(0,1)): s.line('GRIFERIA',(px-u*R*1.2,py-v*R*1.2),(px+u*R*1.2,py+v*R*1.2))
        [s.circ('GRIFERIA',-w*.25+w*.167*i,.04+d-.035,.014) for i in range(4)]
    def fridge(s,x,y,r=0,w=.70,d=.65):
        s.at(x,y,r); s.rect('ARTEFACTOS',-w/2,.02,w/2,d-.05,.02); s.rect('ARTEFACTOS',-w/2,d-.05,w/2,d,.015); s.line('PISO',(-w/2,.02),(w/2,d-.05)); s.line('PISO',(w/2,.02),(-w/2,d-.05)); s.rect('GRIFERIA',w/2-.09,d,w/2-.06,d+.03)
    def tall(s,x0,y0,x1,y1): s.at(0,0); s.rect('MESADAS',x0,y0,x1,y1); s.line('PISO',(x0,y0),(x1,y1)); s.line('PISO',(x1,y0),(x0,y1))
    def upper(s,a,b): s.at(0,0); s.line('PLACARES',a,b,True)
    def flue(s,x0,y0,x1,y1): s.at(0,0); s.rect('MESADAS',x0,y0,x1,y1); w,d=x1-x0,y1-y0; s.rect('MESADAS',x0+w*.18,y0+d*.18,x1-w*.18,y1-d*.18); s.line('MESADAS',(x0+w*.18,y0+d*.18),(x1-w*.18,y1-d*.18))
    def stool(s,x,y,r=0): s.at(x,y,r); s.circ('MOBILIARIO',0,0,.19); s.arc('MOBILIARIO',0,0,.225,200,340)
    def dining(s,x0,y0,x1,y1,n=3,ends=False,sides='NS'):
        """Mesa con sillas en los lados largos."""
        h=x1-x0>=y1-y0; L=(x1-x0) if h else (y1-y0)
        for i in range(n):
            q=L*(i+.5)/n
            if h: 
                if 'N' in sides: s.chair(x0+q,y1+.16,180)
                if 'S' in sides: s.chair(x0+q,y0-.16,0)
            else:
                if 'E' in sides or sides=='NS': s.chair(x1+.16,y0+q,90)
                if 'W' in sides or sides=='NS': s.chair(x0-.16,y0+q,-90)
        if ends:
            if h: s.chair(x0-.16,(y0+y1)/2,-90); s.chair(x1+.16,(y0+y1)/2,90)
            else: s.chair((x0+x1)/2,y0-.16,0); s.chair((x0+x1)/2,y1+.16,180)
        s.at(0,0); s.rect('MOBILIARIO',x0,y0,x1,y1,.03)
    def sofa(s,x,y,r=0,w=2.1,d=.88,n=3):
        s.at(x,y,r); s.rect('MOBILIARIO',-w/2,0,w/2,d,.08); s.rect('MOBILIARIO',-w/2,0,-w/2+.18,d,.06); s.rect('MOBILIARIO',w/2-.18,0,w/2,d,.06); k=(w-.36)/n
        for i in range(n): s.rect('MOBILIARIO',-w/2+.18+k*i,.24,-w/2+.18+k*(i+1),d,.05)
    def lsofa(s,x,y,r=0,w=2.1,l=1.8,d=.85,m=1):
        """Sofá en L: esquina en el origen, un brazo hacia +x y otro hacia +y."""
        s.at(x,y,r,m); s.rect('MOBILIARIO',0,0,w,d,.08); s.rect('MOBILIARIO',0,0,d,l,.08); s.rect('MOBILIARIO',.22,.22,d,d,.05); n=max(1,round((w-d)/.72)); k=(w-d-.16)/n
        for i in range(n): s.rect('MOBILIARIO',d+k*i,.22,d+k*(i+1),d,.05)
        n=max(1,round((l-d)/.72)); k=(l-d-.16)/n
        for i in range(n): s.rect('MOBILIARIO',.22,d+k*i,d,d+k*(i+1),.05)
    def cushion(s,x,y,r=0): s.at(x,y,r); s.rect('MOBILIARIO',-.19,-.19,.19,.19,.05)
    def box(s,l,x0,y0,x1,y1,r=0): s.at(0,0); s.rect(l,x0,y0,x1,y1,r)
    def fire(s,x,y,r=0,w=1.5,d=.55): s.at(x,y,r); s.rect('MESADAS',-w/2,0,w/2,d); s.poly('MESADAS',[(-w*.32,d),(-w*.24,.12),(w*.24,.12),(w*.32,d)],False,False); s.rect('PISO',-w/2-.1,d,w/2+.1,d+.35)
    def lounger(s,x,y,r=0): s.at(x,y,r); s.rect('MOBILIARIO',-.33,0,.33,1.9,.06); [s.line('PISO',(-.28,.62+.1*i),(.28,.62+.1*i)) for i in range(12)]; s.line('MOBILIARIO',(-.33,.55),(.33,.55))
    def folds(s,x0,y0,x1,y1,n=4,side=1):
        """Puerta plegable vidriada entre dos puntos: hojas a medio abrir."""
        L=math.hypot(x1-x0,y1-y0); a=math.degrees(math.atan2(y1-y0,x1-x0)); s.at(x0,y0,a); k=L/n; h=side*math.sqrt(max(0,(k*.62)**2-(k*.5)**2))+side*.12; s.line('VIDRIO',(0,0),(L,0),True); s.poly('VIDRIO',[(k*i,h if i%2 else 0) for i in range(n+1)],False,False)
    def stairs(s,x0,y0,x1,y1,n=9,v=True):
        s.at(0,0); s.rect('ESCALERA',x0,y0,x1,y1)
        for i in range(1,n): s.line('ESCALERA',(x0,y0+(y1-y0)*i/n) if v else (x0+(x1-x0)*i/n,y0),(x1,y0+(y1-y0)*i/n) if v else (x0+(x1-x0)*i/n,y1))
    # muebles
    def bed(s,x,y,r=0,w=1.8,l=2.05,head=True):
        s.at(x,y,r)
        if head: s.rect('MOBILIARIO',-w/2-.04,0,w/2+.04,.07)
        s.rect('MOBILIARIO',-w/2,.07,w/2,.07+l,.05); n=2 if w>1.2 else 1; k=w/n
        for i in range(n): c=-w/2+k*(i+.5); s.rect('MOBILIARIO',c-k/2+.06,.14,c+k/2-.06,.52,.07)
        s.line('MOBILIARIO',(-w/2,.78),(w/2,.78)); s.poly('MOBILIARIO',[(-w/2,.78),(w*.12,.78),(-w/2,1.38)],False,False); s.line('PISO',(-w/2,l-.35),(w/2,l-.35))
    def night(s,x,y,r=0,w=.5,d=.42): s.at(x,y,r); s.rect('MOBILIARIO',-w/2,0,w/2,d); s.circ('MOBILIARIO',0,d/2,.12); s.line('MOBILIARIO',(-.07,d/2),(.07,d/2)); s.line('MOBILIARIO',(0,d/2-.07),(0,d/2+.07))
    def rug(s,x0,y0,x1,y1): s.at(0,0); s.rect('PISO',x0,y0,x1,y1); s.rect('PISO',x0+.08,y0+.08,x1-.08,y1-.08)
    def bench(s,x,y,r=0,w=1.4,d=.45): s.at(x,y,r); s.rect('MOBILIARIO',-w/2,0,w/2,d,.05); [s.line('PISO',(-w/2+w*i/4,0),(-w/2+w*i/4,d)) for i in range(1,4)]
    def armchair(s,x,y,r=0): s.at(x,y,r); s.rect('MOBILIARIO',-.38,-.38,.38,.36,.12); s.rect('MOBILIARIO',-.26,-.22,.26,.36,.08)
    def chair(s,x,y,r=0): s.at(x,y,r); s.rect('MOBILIARIO',-.23,-.22,.23,.22,.07); s.rect('MOBILIARIO',-.23,-.25,.23,-.19,.02)
    def table(s,x,y,r): s.at(x,y); s.circ('MOBILIARIO',0,0,r); s.circ('PISO',0,0,r-.05)
    def desk(s,x0,y0,x1,y1): s.at(0,0); s.rect('MOBILIARIO',x0,y0,x1,y1)
    def tv(s,x,y,r=0,w=1.6): s.at(x,y,r); s.rect('MOBILIARIO',-w/2,0,w/2,.32); s.rect('MOBILIARIO',-w*.36,.1,w*.36,.15)
    def plant(s,x,y,r=.25):
        s.at(x,y); 
        for i in range(9): a=2*math.pi*i/9; b=a+.32; s.poly('MOBILIARIO',[(0,0),(r*.6*math.cos(a-.25),r*.6*math.sin(a-.25)),(r*math.cos(a),r*math.sin(a)),(r*.6*math.cos(a+.25),r*.6*math.sin(a+.25))])
    def closet(s,x0,y0,x1,y1,mod=.6,bars=True):
        s.at(0,0); s.rect('PLACARES',x0,y0,x1,y1); h=x1-x0>=y1-y0; L=(x1-x0) if h else (y1-y0); n=max(1,round(L/mod))
        if bars:
            m=(y0+y1)/2 if h else (x0+x1)/2; s.line('PLACARES',(x0,m) if h else (m,y0),(x1,m) if h else (m,y1)); k=int(L/.13); e=((y1-y0) if h else (x1-x0))*.38
            for i in range(1,k):
                q=L*i/k; g=.03*((i*7)%3-1); s.line('PLACARES',(x0+q+g,m-e) if h else (m-e,y0+q+g),(x0+q-g,m+e) if h else (m+e,y0+q-g))
        else:
            for i in range(n):
                a,b=L*i/n,L*(i+1)/n; R=(x0+a,y0,x0+b,y1) if h else (x0,y0+a,x1,y0+b); s.rect('PLACARES',*R); s.line('PLACARES',R[:2],R[2:]); s.line('PLACARES',(R[0],R[3]),(R[2],R[1]))
    def cota(s,ax,pos,st):
        for a,b in zip(st,st[1:]):
            if b-a>.03: s.d.append((ax,pos,a,b))
    def walls(s):
        g=unary_union(s.w); g=g.difference(unary_union(s.c)) if s.c else g; return [q for q in (g.geoms if hasattr(g,'geoms') else [g]) if q.area>1e-4]
    # salidas: antes de dibujar, el capataz revisa los baños (ambientes_capataz.py) una sola vez.
    def _review(s):
        if getattr(s,'_rev',None) is None:
            import ambientes_capataz; s._rev=ambientes_capataz.banos(s)
        return s._rev
    def dxf(s,path,th):
        s._review(); d=ezdxf.new('R2010',setup=True); d.header['$INSUNITS']=6; d.header['$MEASUREMENT']=1; m=d.modelspace()
        for n,(c,w) in LAYERS.items(): d.layers.add(n,color=c,lineweight=w)
        st=d.dimstyles.new('BL'); st.dxf.dimtxt=th; st.dxf.dimtsz=th*.5; st.dxf.dimexe=th*.5; st.dxf.dimexo=th*.6; st.dxf.dimdec=2; st.dxf.dimtad=1; st.dxf.dimgap=th*.35; st.dxf.dimscale=1; st.dxf.dimlfac=1; st.dxf.dimzin=0; st.dxf.dimdsep=ord(','); st.dxf.dimtxsty='OpenSans'; st.dxf.dimtih=0; st.dxf.dimtoh=0
        for g in s.walls():
            R=[g.exterior,*g.interiors]; h=m.add_hatch(color=253,dxfattribs={'layer':'MUROS-RELLENO'})
            for i,r in enumerate(R): P=list(r.coords)[:-1]; h.paths.add_polyline_path(P,is_closed=True,flags=1 if i==0 else 16); m.add_lwpolyline(P,close=True,dxfattribs={'layer':'MUROS'})
        for i,(x0,y0,x1,y1) in enumerate(getattr(s,'ledges',[])):
            n='BANQUINA' if i==0 else 'BANQUINA-%d'%(i+1); B=d.blocks.new(n); B.add_lwpolyline([(0,0),(x1-x0,0),(x1-x0,y1-y0),(0,y1-y0)],close=True,dxfattribs={'layer':'0'}); m.add_blockref(n,(x0,y0),dxfattribs={'layer':'MESADAS'})
        for q in s.p:
            if q[1]=='BANQUINA': continue
            a={'layer':q[1]}
            if q[0]=='poly':
                if q[5]: a['linetype']='DASHED'; a['ltscale']=.12
                m.add_lwpolyline(q[2],close=q[3],dxfattribs=a)
            elif q[0]=='circ': m.add_circle(q[2],q[3],dxfattribs=a)
            else: m.add_text(q[3],height=q[4],dxfattribs={**a,'style':'OpenSans'}).set_placement(q[2],align=TextEntityAlignment.MIDDLE_CENTER)
        for ax,pos,a,b in s.d:
            P=((a,pos),(b,pos)) if ax=='h' else ((pos,a),(pos,b)); m.add_linear_dim(base=P[0],p1=P[0],p2=P[1],angle=0 if ax=='h' else 90,dimstyle='BL',dxfattribs={'layer':'COTAS'}).render()
        d.saveas(path)
    def svg(s,path,th):
        s._review(); X,Y=[],[]
        for g in s.walls(): b=g.bounds; X+=[b[0],b[2]]; Y+=[b[1],b[3]]
        for ax,pos,a,b in s.d: (X if ax=='v' else Y).append(pos)
        for q in s.p:
            for v in (q[2] if q[0]=='poly' else [(q[2][0]-q[3],q[2][1]-q[3]),(q[2][0]+q[3],q[2][1]+q[3])] if q[0]=='circ' else []): X.append(v[0]); Y.append(v[1])
        g=max(th*1.9,max(max(X)-min(X),max(Y)-min(Y))*.03); x0,x1,y0,y1=min(X)-g,max(X)+g,min(Y)-g,max(Y)+g; W,H=x1-x0,y1-y0; k=640/max(W,H); f=lambda v:('%.1f'%v).rstrip('0').rstrip('.'); P=lambda q:f((q[0]-x0)*k)+' '+f((y1-q[1])*k)
        sw={'MUROS':2.2,'PISO':.5,'GRIFERIA':.7,'PLACARES':.7,'VENTANAS':.9}; o=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s" width="%d" height="%d"><rect width="100%%" height="100%%" fill="#fff"/><g stroke="#14181c" fill="none" stroke-linejoin="round" stroke-linecap="round">'%(f(W*k),f(H*k),W*k,H*k)]
        body=[]
        for q in s.p:
            w=sw.get(q[1],1.2); col='#8a9299' if q[1] in('PISO',) else '#14181c'; fl='#eef1f3' if q[1]=='PISO' else '#fff'
            if q[0]=='poly': body.append((q[1]=='PISO' and q[3],'<path d="M%s%s" stroke-width="%s"%s%s%s/>'%('L'.join(map(P,q[2])),'Z' if q[3] else '',w,' fill="%s"'%fl if q[4] and q[3] else '',' stroke="%s"'%col if col!='#14181c' else '',' stroke-dasharray="5 4"' if q[5] else '')))
            elif q[0]=='circ': c=P(q[2]).split(); body.append((False,'<circle cx="%s" cy="%s" r="%s" stroke-width="%s"%s/>'%(c[0],c[1],f(q[3]*k),w,' fill="#fff"' if q[4] else '')))
            else: c=P(q[2]).split(); body.append((False,'<text x="%s" y="%s" font-family="Helvetica,Arial,sans-serif" font-size="%s" text-anchor="middle" dominant-baseline="central" fill="#14181c" stroke="#fff" stroke-width="3" paint-order="stroke">%s</text>'%(c[0],c[1],f(q[4]*k*1.35),q[3])))
        o+=[b for a,b in body if a]; 
        for g_ in s.walls(): o.append('<path d="%s" fill="#b7bcc0" fill-rule="evenodd" stroke-width="2.2"/>'%''.join('M'+'L'.join(map(P,list(r.coords)[:-1]))+'Z' for r in [g_.exterior,*g_.interiors]))
        o+=[b for a,b in body if not a]
        fs=max(10.5,th*k*1.25)
        for ax,pos,a,b in s.d:
            A,B=((a,pos),(b,pos)) if ax=='h' else ((pos,a),(pos,b)); e=th*.45; t='%.2f'%(b-a); t=t.replace('.',','); M=((A[0]+B[0])/2,(A[1]+B[1])/2); c=P(M).split(); o.append('<path d="M%sL%s" stroke-width=".7"/>'%(P(A),P(B)))
            for q in (A,B): o.append('<path d="M%sL%s" stroke-width="1.3"/>'%(P((q[0]-e,q[1]-e)),P((q[0]+e,q[1]+e))))
            s_=fs if (b-a)*k>len(t)*fs*.6 else fs*.72; v=ax=='v'; o.append('<text x="%s" y="%s" font-family="Helvetica,Arial,sans-serif" font-size="%s" text-anchor="middle" fill="#14181c" stroke="none"%s>%s</text>'%(c[0],f(float(c[1])-4),f(s_),' transform="rotate(-90 %s %s)"'%(c[0],c[1]) if v else '',t))
        open(path,'w').write(''.join(o)+'</g></svg>')

# Cada pieza que se dibuja queda anotada (nombre, datos y trazos), para que el capataz de baños la pueda leer, mover o rehacer.
def _keep(n,f):
    def g(s,*a,**k):
        if not hasattr(s,'calls'): s.calls=[]
        d=getattr(s,'_deep',0); s._deep=d+1; i=len(s.p)
        try: return f(s,*a,**k)
        finally:
            s._deep=d
            if d==0: s.calls.append(dict(n=n,a=a,k=k,i=i,j=len(s.p),T=s.T))
    return g
for _n in ('door','slide','glass','wc','bidet','basin','top','tub','shower','towel','sink','hob','fridge','tall','flue','stool','dining','sofa','lsofa','cushion','box','fire','lounger','folds','stairs','bed','night','rug','bench','armchair','chair','table','desk','tv','plant','closet','text'):
    setattr(Room,_n,_keep(_n,getattr(Room,_n)))
