"""Blackline · dibujante de ambientes (25 dic 2026): artefactos, muebles, muros, vanos y cotas en metros, con capas.
El mismo dibujo sale en DXF (cotas DIMENSION verdaderas) y en SVG para la miniatura."""
import math, ezdxf
from shapely.geometry import box, Polygon
from shapely.ops import unary_union
from ezdxf.enums import TextEntityAlignment
# Espesores (centésimas de mm) de la norma del estudio, docs/architecture-plan-drawing-standard.md: muros 0,40; sanitarios 0,15; cocina y muebles 0,13; puertas y ventanas 0,09; vidrio y cotas 0,00.
LAYERS={'MUROS':(7,40),'MUROS-RELLENO':(253,0),'PUERTAS':(30,9),'VENTANAS':(140,9),'VIDRIO':(150,0),'SANITARIOS':(4,15),'ARTEFACTOS':(4,13),'GRIFERIA':(8,15),'MESADAS':(7,13),'MOBILIARIO':(7,13),'ESCALERA':(6,13),'PLACARD':(8,13),'ALACENAS':(7,13),'PISO':(9,5),'TEXTOS':(7,9),'COTAS':(82,0)}
# Bloque → su propia capa (los mismos nombres que pone el capataz, axo/capas.mjs).
OWN={'Inodoro':'SANITARIOS-INODORO','Bide':'SANITARIOS-BIDE','Lavatorio':'SANITARIOS-LAVATORIO','Banera':'SANITARIOS-BANERA','Ducha':'SANITARIOS-DUCHA','Tablero':'MESADAS-VANITORY','Mesada':'MESADAS-COCINA','Pileta de':'SANITARIOS-PILETA-COCINA','Anafe':'ARTEFACTOS-ANAFE','Heladera':'ARTEFACTOS-HELADERA','Lavarropas':'ARTEFACTOS-LAVARROPAS','Cama':'MOBILIARIO-CAMA','Sofa':'MOBILIARIO-SOFA','Sillon':'MOBILIARIO-SILLON','Silla':'MOBILIARIO-SILLA','Banqueta':'MOBILIARIO-SILLA','Mesa de':'MOBILIARIO-MESA','Escritorio':'MOBILIARIO-ESCRITORIO','Maceta':'VEGETACION-MACETA'}
class Room:
    def __init__(s): s.p=[]; s.w=[]; s.c=[]; s.d=[]; s.T=(0,0,0,1)
    def at(s,x,y,r=0,m=1):
        s.T=(x,y,r,m)
        if getattr(s,'_open',None) and s._open[-1]['T'] is None: s._open[-1]['T']=(x,y,r)
        return s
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
        s.arc(l,0,0,w,0,sweep); s.at(hx,hy,close+sweep); s.rect(l,0,-e if k>0 else 0,w,0 if k>0 else e)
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
    def dish(s,x,y,r=0,w=.60,d=.58):
        """Lavavajillas bajo mesada: cuatro líneas de trazos, para que el lector 3D no lo tome por un mueble suelto."""
        s.at(x,y,r); a=w/2
        for p,q in (((-a,.02),(-a,d)),((a,.02),(a,d)),((-a,d-.02),(a,d-.02)),((-a,d-.12),(a,d-.12))): s.line('PISO',p,q,True)
    def fridge(s,x,y,r=0,w=.70,d=.65):
        s.at(x,y,r); s.rect('ARTEFACTOS',-w/2,.02,w/2,d-.05,.02); s.rect('ARTEFACTOS',-w/2,d-.05,w/2,d,.015); s.line('PISO',(-w/2,.02),(w/2,d-.05)); s.line('PISO',(w/2,.02),(-w/2,d-.05)); s.rect('GRIFERIA',w/2-.09,d,w/2-.06,d+.03)
    def tall(s,x0,y0,x1,y1): s.at(0,0); s.rect('MESADAS',x0,y0,x1,y1); s.line('PISO',(x0,y0),(x1,y1)); s.line('PISO',(x1,y0),(x0,y1))
    def upper(s,a,b): s.at(0,0); s.line('ALACENAS',a,b,True)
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
    def washer(s,x0,y0,w=.6): s.at(0,0); s.rect('MOBILIARIO',x0,y0,x0+w,y0+w); s.circ('MOBILIARIO',x0+w/2,y0+w/2,.22,True,True)
    def game(s,x0,y0,x1,y1): s.at(0,0); s.rect('MOBILIARIO',x0,y0,x1,y1,.05); s.rect('MOBILIARIO',x0+.1,y0+.1,x1-.1,y1-.1,.03)
    def pool(s,x0,y0,x1,y1): s.at(0,0); s.rect('PISO',x0,y0,x1,y1); s.rect('PISO',x0+.15,y0+.15,x1-.15,y1-.15)
    def plant(s,x,y,r=.25):
        s.at(x,y); 
        for i in range(9): a=2*math.pi*i/9; b=a+.32; s.poly('MOBILIARIO',[(0,0),(r*.6*math.cos(a-.25),r*.6*math.sin(a-.25)),(r*math.cos(a),r*math.sin(a)),(r*.6*math.cos(a+.25),r*.6*math.sin(a+.25))])
    def closet(s,x0,y0,x1,y1,mod=.6,bars=True):
        """Placard en planta: casco, divisiones de 18 mm, hojas al frente con su tirador y, adentro, barral con perchas o estantes.
        El frente es el lado que da al ambiente (el más lejos del muro)."""
        s.at(0,0); P='PLACARD'; x0,x1=min(x0,x1),max(x0,x1); y0,y1=min(y0,y1),max(y0,y1); h=x1-x0>=y1-y0; L=(x1-x0) if h else (y1-y0); D=(y1-y0) if h else (x1-x0)
        W,DD=getattr(s,'W',None),getattr(s,'D',None)
        if h: back_hi=DD is not None and (DD-y1)<y0-0   # el fondo contra el muro de arriba: el frente mira hacia abajo
        else: back_hi=W is not None and (W-x1)<x0-0
        if s.w:   # mejor: el fondo es el lado largo que toca un muro
            g=unary_union(s.w); lo=box(x0,y0-.04,x1,y0) if h else box(x0-.04,y0,x0,y1); hi=box(x0,y1,x1,y1+.04) if h else box(x1,y0,x1+.04,y1)
            a_lo,a_hi=g.intersection(lo).area,g.intersection(hi).area
            if abs(a_lo-a_hi)>1e-6: back_hi=a_hi>a_lo
        # coordenadas locales: u a lo largo, v desde el frente (0) hacia el fondo (D)
        if h: X=(lambda u,v:(x0+u,y0+v)) if back_hi else (lambda u,v:(x0+u,y1-v))
        else: X=(lambda u,v:(x0+v,y0+u)) if back_hi else (lambda u,v:(x1-v,y0+u))
        def R(u0,v0,u1,v1): s.poly(P,[X(u0,v0),X(u1,v0),X(u1,v1),X(u0,v1)],True,False)
        R(0,0,L,D); n=max(1,round(L/mod)); k=L/n; t=.018; e=.022
        for i in range(1,n): R(k*i-t/2,e,k*i+t/2,D)            # divisiones
        for i in range(n):                                        # hojas: dos por módulo ancho, una por módulo angosto
            a,b=k*i,k*(i+1); m=2 if k>=.8 else 1
            for j in range(m):
                u0,u1=a+(b-a)*j/m+.003,a+(b-a)*(j+1)/m-.003; R(u0,0,u1,e)
                q=u1-.05 if (j==0 and m==2) or (m==1 and i%2==0) else u0+.05; s.line(P,X(q,0),X(q,-.03))
        if bars:
            s.line(P,X(.03,D/2),X(L-.03,D/2),True); c=int((L-.08)/.11)
            for i in range(1,c): u=.04+(L-.08)*i/c; s.line(P,X(u,D*.2),X(u,D*.8))
        else:
            for f in (.38,.62): s.line(P,X(.03,D*f),X(L-.03,D*f),True)
    def ward(s,x0,y0,x1,y1,mods='r',doors='slide',front=None):
        """Placard por módulos (sector Placard + Vestidor): mods es una lista de (tipo, ancho) o una cadena de tipos de igual ancho.
        r barral con perchas, R doble barral, e estantes, c cajonera, z zapatero, v espejo o hueco. doors: slide, hinge, fold u open.
        front: N, S, E u W para el lado que da al ambiente; si no, el lado largo que no toca muro."""
        s.at(0,0); P='PLACARD'; x0,x1=min(x0,x1),max(x0,x1); y0,y1=min(y0,y1),max(y0,y1)
        if front: h=front in 'NS'; back_hi=front in 'SW'
        else:
            h=x1-x0>=y1-y0; back_hi=False
            if s.w:
                g=unary_union(s.w); lo=box(x0,y0-.04,x1,y0) if h else box(x0-.04,y0,x0,y1); hi=box(x0,y1,x1,y1+.04) if h else box(x1,y0,x1+.04,y1)
                back_hi=g.intersection(hi).area>g.intersection(lo).area
        L=(x1-x0) if h else (y1-y0); D=(y1-y0) if h else (x1-x0)
        if h: X=(lambda u,v:(x0+u,y0+v)) if back_hi else (lambda u,v:(x0+u,y1-v))
        else: X=(lambda u,v:(x0+v,y0+u)) if back_hi else (lambda u,v:(x1-v,y0+u))
        def R(u0,v0,u1,v1,dash=False): s.poly(P,[X(u0,v0),X(u1,v0),X(u1,v1),X(u0,v1)],True,False,dash)
        M=[(m,L/len(mods)) for m in mods] if isinstance(mods,str) else list(mods); k=L/sum(w for _,w in M); M=[(m,w*k) for m,w in M]
        t=.018; e=.022 if doors!='open' else 0; R(0,0,L,D); s.line(P,X(t,D-t),X(L-t,D-t))
        u=0
        for i,(m,w) in enumerate(M):
            a,b=u,u+w; u=b
            if i: R(a-t/2,e,a+t/2,D-t)
            if m=='r' or m=='R':
                c=D/2 if m=='r' else D*.42; s.line(P,X(a+.04,c),X(b-.04,c),True); n=int((w-.1)/.09)
                for j in range(1,n): q=a+.05+(w-.1)*j/n; s.line(P,X(q-.02,c-.2),X(q+.02,c+.2))
                if m=='R': s.line(P,X(a+.04,D*.62),X(b-.04,D*.62),True)
            elif m=='e': [s.line(P,X(a+.03,e+(D-e)*f),X(b-.03,e+(D-e)*f),True) for f in (.3,.55,.8)]
            elif m=='c': R(a+.03,e+.02,b-.03,D-.04); s.line(P,X(a+.03,e+.02),X(b-.03,D-.04),True); s.line(P,X(a+.03,D-.04),X(b-.03,e+.02),True)
            elif m=='z':
                n=max(2,int(w/.12))
                for j in range(n): q=a+.04+(w-.08)*j/n; s.line(P,X(q,e+.04),X(q+(w-.08)/n*.8,D-.06))
            elif m=='v': s.line(P,X(a+.02,D-.05),X(b-.02,D-.05))
        if doors=='slide':
            for i,(m,w) in enumerate(M):
                a=sum(q for _,q in M[:i]); b=a+w; c=(a+b)/2
                R(a+.004,0,c+.03,.022); R(c-.03,.03,b-.004,.052)
                s.line(P,X(a+.05,-.0),X(a+.05,-.03)); s.line(P,X(b-.05,.0),X(b-.05,-.03))
        elif doors=='hinge':
            for i,(m,w) in enumerate(M):
                a=sum(q for _,q in M[:i]); n=2 if w>.7 else 1; lw=w/n
                for j in range(n):
                    p0,p1=a+lw*j,a+lw*(j+1); R(p0+.003,0,p1-.003,.02); hinge_lo=(j==0) if n==2 else (i%2==0)
                    hx,ox=(p0,1) if hinge_lo else (p1,-1); A=[X(hx+ox*lw*math.cos(math.radians(d)),-lw*math.sin(math.radians(d))) for d in range(0,91,6)]; s.poly(P,A,False,False,True)
        elif doors=='fold':
            for i,(m,w) in enumerate(M):
                a=sum(q for _,q in M[:i]); n=4 if w>1.2 else 2; lw=w/n
                for j in range(n): p0,p1=a+lw*j,a+lw*(j+1); s.line(P,X(p0,0) if j%2==0 else X(p0,-.12),X(p1,-.12) if j%2==0 else X(p1,0))
                s.line(P,X(a,0),X(a+w,0),True)
    def island(s,x0,y0,x1,y1):
        """Isla de cajones del vestidor, con tapa y cajones a los dos lados."""
        s.at(0,0); s.rect('PLACARD',x0,y0,x1,y1,.02); s.rect('PLACARD',x0+.03,y0+.03,x1-.03,y1-.03,.02); h=x1-x0>=y1-y0
        if h: [s.line('PLACARD',(x0+(x1-x0)*i/4,y0+.03),(x0+(x1-x0)*i/4,y1-.03),True) for i in (1,2,3)]
        else: [s.line('PLACARD',(x0+.03,y0+(y1-y0)*i/4),(x1-.03,y0+(y1-y0)*i/4),True) for i in (1,2,3)]
    def vanity(s,x,y,r=0,w=1.0,d=.45):
        """Tocador: mesa con espejo contra el muro y banqueta."""
        s.at(x,y,r); s.rect('MOBILIARIO',-w/2,0,w/2,d,.02); s.rect('MOBILIARIO',-w*.36,0,w*.36,.03); s.circ('MOBILIARIO',0,d+.28,.2)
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
        def put(sp,q,f=lambda v:v):
            a={'layer':q[1]}
            if q[0]=='poly':
                if q[5]: a['linetype']='DASHED'; a['ltscale']=.12
                sp.add_lwpolyline([f(v) for v in q[2]],close=q[3],dxfattribs=a)
            elif q[0]=='circ': sp.add_circle(f(q[2]),q[3],dxfattribs=a)
            else: sp.add_text(q[3],height=q[4],dxfattribs={**a,'style':'OpenSans'}).set_placement(f(q[2]),align=TextEntityAlignment.MIDDLE_CENTER)
        live={id(q) for q in s.p}; own={}
        # Regla general (31 dic 2026): todo objeto es un bloque en su capa, también puertas, ventanas, mamparas, escaleras y tapas de vanitory.
        def _bb(g):
            V=[v for q in g['items'] if id(q) in live for v in (q[2] if q[0]=='poly' else [q[2]])]
            return (min(v[0] for v in V),min(v[1] for v in V),max(v[0] for v in V),max(v[1] for v in V)) if V else None
        for g in getattr(s,'_groups',[]):
            g['now']=[] if g.get('loose') else [q for q in g['items'] if id(q) in live and q[1]!='BANQUINA']
            for q in g['now']: own[id(q)]=g
        for q in s.p:
            if q[1]=='BANQUINA' or id(q) in own: continue
            put(m,q)
        # Cada artefacto, mueble, cama, silla y mesa es un bloque (INSERT) en la capa que le corresponde; adentro, cada trazo conserva su capa.
        made={}
        for g in getattr(s,'_groups',[]):
            Q=g['now']
            if not Q: continue
            x,y,r=g['T'] or (0,0,0)
            if abs(x)<1e-9 and abs(y)<1e-9 and not r:
                V=[v for q in Q for v in (q[2] if q[0]=='poly' else [q[2]])]; x,y=min(v[0] for v in V),min(v[1] for v in V)
            c,sn=math.cos(math.radians(r)),math.sin(math.radians(r))
            f=lambda v,x=x,y=y,c=c,sn=sn:(round((v[0]-x)*c+(v[1]-y)*sn,6),round(-(v[0]-x)*sn+(v[1]-y)*c,6))
            V=[f(v) for q in Q for v in (q[2] if q[0]=='poly' else [(q[2][0]-q[3],q[2][1]-q[3]),(q[2][0]+q[3],q[2][1]+q[3])] if q[0]=='circ' and not r else [q[2]])]
            key=repr([(q[0],q[1],[f(v) for v in q[2]] if q[0]=='poly' else f(q[2]),q[3:] if q[0]=='poly' else q[3:]) for q in Q])
            if key not in made:
                nm=g['name']
                if nm=='Mueble bajo de TV' and max(v[0] for v in V)-min(v[0] for v in V)>2.6: nm='Estante bajo'  # más largo que un rack: es un estante bajo
                if nm=='Placard' and min(max(v[0] for v in V)-min(v[0] for v in V),max(v[1] for v in V)-min(v[1] for v in V))<.35: nm='Estante'  # menos de 35 cm de fondo no es un placard
                if nm=='Mesa redonda' and Q and Q[0][0]=='circ' and Q[0][3]<=.45: nm='Mesa ratona'
                if nm=='Mesada':
                    bx=[min(v[0] for q in Q for v in (q[2] if q[0]=='poly' else [q[2]])),min(v[1] for q in Q for v in (q[2] if q[0]=='poly' else [q[2]])),max(v[0] for q in Q for v in (q[2] if q[0]=='poly' else [q[2]])),max(v[1] for q in Q for v in (q[2] if q[0]=='poly' else [q[2]]))]
                    nm='Tablero de bano' if any(h['name']=='Lavatorio' and h['T'] and bx[0]-.05<=h['T'][0]<=bx[2]+.05 and bx[1]-.05<=h['T'][1]<=bx[3]+.05 for h in s._groups) else 'Mesada de cocina'
                if nm=='Puerta': nm='Puerta vidriada' if any(q[1]=='VIDRIO' for q in Q) else 'Puerta'
                base=nm+' %dx%d'%(round((max(v[0] for v in V)-min(v[0] for v in V))*100),round((max(v[1] for v in V)-min(v[1] for v in V))*100)); n=base; k=2
                while n in d.blocks: n=base+' (%d)'%k; k+=1
                b=d.blocks.new(n)
                for q in Q: put(b,q,f)
                made[key]=n
            lay=[q[1] for q in Q if q[1] not in ('GRIFERIA','PISO')] or [Q[0][1]]
            # Una capa por objeto: bidé y inodoro, placard y mesada no se confunden al pasar a 3D. El nombre empieza con la capa general, así se prenden y apagan juntas.
            own=max(sorted(set(lay)),key=lay.count); kind=made[key].split(' ')[0]+(' '+made[key].split(' ')[1] if made[key].startswith(('Mesa','Tablero','Pileta','Sillon')) and len(made[key].split(' '))>1 else ''); ln=(own if 'natacion' in made[key] else OWN.get(kind)) or OWN.get(kind.split(' ')[0]) or own
            if ln not in d.layers: base_=LAYERS.get(own,(7,13)); d.layers.add(ln,color=base_[0],lineweight=base_[1])
            m.add_blockref(made[key],(x,y),dxfattribs={'layer':ln,'rotation':r})
        for ax,pos,a,b in s.d:
            P=((a,pos),(b,pos)) if ax=='h' else ((pos,a),(pos,b)); m.add_linear_dim(base=P[0],p1=P[0],p2=P[1],angle=0 if ax=='h' else 90,dimstyle='BL',dxfattribs={'layer':'COTAS'}).render()
        d.saveas(path)
    def svg(s,path,th):
        s._review(); X,Y=[],[]
        for g in s.walls(): b=g.bounds; X+=[b[0],b[2]]; Y+=[b[1],b[3]]
        for ax,pos,a,b in s.d: (X if ax=='v' else Y).append(pos)
        for q in s.p:
            for v in (q[2] if q[0]=='poly' else [(q[2][0]-q[3],q[2][1]-q[3]),(q[2][0]+q[3],q[2][1]+q[3])] if q[0]=='circ' else []): X.append(v[0]); Y.append(v[1])
        for q in s.p:   # el título y el nivel también entran en la vista
            if q[0]=='text': X+=[q[2][0]-q[4]*len(q[3])*.3,q[2][0]+q[4]*len(q[3])*.3]; Y+=[q[2][1]-q[4],q[2][1]+q[4]]
        g=max(th*1.9,max(max(X)-min(X),max(Y)-min(Y))*.03); x0,x1,y0,y1=min(X)-g,max(X)+g,min(Y)-g,max(Y)+g; W,H=x1-x0,y1-y0; k=640/max(W,H); f=lambda v:('%.1f'%v).rstrip('0').rstrip('.'); P=lambda q:f((q[0]-x0)*k)+' '+f((y1-q[1])*k)
        sw={'MUROS':2.2,'PISO':.5,'GRIFERIA':.7,'PLACARD':.7,'ALACENAS':.7,'VENTANAS':.9}; o=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s" width="%d" height="%d"><rect width="100%%" height="100%%" fill="#fff"/><g stroke="#14181c" fill="none" stroke-linejoin="round" stroke-linecap="round">'%(f(W*k),f(H*k),W*k,H*k)]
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
for _n in ('door','slide','glass','wc','bidet','basin','top','tub','shower','towel','sink','hob','fridge','tall','flue','stool','dining','sofa','lsofa','cushion','box','fire','lounger','folds','stairs','bed','night','rug','bench','armchair','chair','table','desk','tv','plant','closet','ward','island','vanity','text'):
    setattr(Room,_n,_keep(_n,getattr(Room,_n)))


# Piezas que van como bloque en el DXF: artefactos de baño y cocina, muebles, camas, sillas y mesas.
PIECES={'wc':'Inodoro','bidet':'Bide','basin':'Lavatorio','top':'Mesada','tub':'Banera','shower':'Ducha','towel':'Toallero','sink':'Pileta de cocina','hob':'Anafe','fridge':'Heladera',
 'tall':'Columna de cocina','flue':'Campana','stool':'Banqueta','dining':'Mesa de comedor','sofa':'Sofa','lsofa':'Sofa en L','fire':'Hogar','lounger':'Reposera','bed':'Cama',
 'night':'Velador','bench':'Banco','armchair':'Sillon individual','chair':'Silla','table':'Mesa redonda','desk':'Escritorio','tv':'Mueble bajo de TV','plant':'Maceta','closet':'Placard','ward':'Placard','island':'Isla cajonera','vanity':'Tocador','door':'Puerta','win':'Ventana','glass':'Mampara','stairs':'Escalera','washer':'Lavarropas','game':'Mesa de juegos','pool':'Pileta de natacion'}
def _piece(fn,name):
    def run(s,*a,**k):
        if not hasattr(s,'_groups'): s._groups=[]; s._open=[]; s._taken=set()
        g={'name':name,'T':None,'items':[]}; s._open.append(g); i=len(s.p)
        try: return fn(s,*a,**k)
        finally:
            s._open.pop()
            # Cada trazo es de la pieza más chica que lo dibujó: las sillas de una mesa son bloques aparte.
            g['items']=[q for q in s.p[i:] if id(q) not in s._taken and q[0]!='gone']; s._taken.update(id(q) for q in g['items']); s._groups.append(g)
            if name=='Sofa en L' and g['T'] and g['items']:
                # El sofá en L son dos sofás que se tocan en la esquina: un bloque por brazo, así cada uno tiene su medida.
                x,y,r=g['T']; c,sn=math.cos(math.radians(r)),math.sin(math.radians(r)); arm=[[],[]]
                for q in g['items']:
                    V=q[2] if q[0]=='poly' else [q[2]]; u=sum(((v[0]-x)*c+(v[1]-y)*sn) for v in V)/len(V); w=sum((-(v[0]-x)*sn+(v[1]-y)*c) for v in V)/len(V)
                    arm[0 if abs(u)>=abs(w) else 1].append(q)
                s._groups.pop()
                for k,Q in enumerate(arm):
                    if Q: s._groups.append({'name':'Sofa','T':(x,y,r),'items':Q})
    run.__name__=fn.__name__; run.__doc__=fn.__doc__; return run
for _n,_k in PIECES.items(): setattr(Room,_n,_piece(getattr(Room,_n),_k))
