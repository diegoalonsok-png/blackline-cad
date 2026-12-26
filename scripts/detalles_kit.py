"""Blackline · dibujante de detalles constructivos (26 dic 2026).
Cortes de detalle en metros, a tamaño real: cada material es un polígono con su sombreado y su capa,
las referencias van numeradas con su línea de llamada y la leyenda al costado, como en una lámina de detalle.
El mismo dibujo sale en DXF (HATCH con patrón, TEXT, capas con espesor) y en SVG para la miniatura."""
import math, ezdxf
from shapely.geometry import Polygon
from shapely.ops import unary_union

# material: capa, color ACI, espesor de línea (centésimas de mm), relleno SVG, patrón SVG, patrón DXF (nombre, escala, ángulo)
MAT={
 'horm':   ('DET-HORMIGON',8,35,'#c3c7cb','conc',('AR-CONC',.006,0)),
 'hpre':   ('DET-HORMIGON',8,35,'#d4d7da','conc',('AR-CONC',.005,0)),
 'lcom':   ('DET-MAMPOSTERIA',7,35,'#ffffff','brick',('ANSI31',.05,0)),
 'lhue':   ('DET-MAMPOSTERIA',7,35,'#ffffff','hollow',('ANSI37',.08,0)),
 'lvis':   ('DET-MAMPOSTERIA',7,35,'#ffffff','brick',('ANSI31',.05,0)),
 'hcel':   ('DET-MAMPOSTERIA',7,35,'#f6f6f6','cell',('DOTS',.02,0)),
 'rev':    ('DET-REVOQUES',9,18,'#f3f3f3','sand',('AR-SAND',.002,0)),
 'yeso':   ('DET-REVOQUES',9,18,'#f7f7f7','sand',('AR-SAND',.0015,0)),
 'cpiso':  ('DET-CONTRAPISOS',8,25,'#e4e5e7','rubble',('AR-CONC',.004,0)),
 'aliv':   ('DET-CONTRAPISOS',8,25,'#ececec','clay',('DOTS',.03,0)),
 'carp':   ('DET-CONTRAPISOS',8,18,'#ededed','sand',('AR-SAND',.0015,0)),
 'eps':    ('DET-AISLACION',150,18,'#ffffff','eps',('DOTS1',.015,0)),
 'xps':    ('DET-AISLACION',150,18,'#eef1f3','xps',('ANSI34',.04,0)),
 'lana':   ('DET-AISLACION',150,18,'#ffffff',None,None),
 'memb':   ('DET-IMPERMEABLE',250,35,'#1c1f22',None,('SOLID',1,0)),
 'film':   ('DET-IMPERMEABLE',250,13,None,None,None),
 'tierra': ('DET-TERRENO',32,18,'#ffffff','earth',('EARTH',.02,45)),
 'tosca':  ('DET-TERRENO',32,18,'#f1f1f1','sand',('AR-SAND',.003,0)),
 'grava':  ('DET-TERRENO',32,18,'#ffffff','gravel',('GRAVEL',.03,0)),
 'sust':   ('DET-VERDE',94,18,'#f4f4f2','soil',('AR-SAND',.004,0)),
 'mad':    ('DET-MADERA',42,25,'#f4efe4','wood',('ANSI36',.04,0)),
 'osb':    ('DET-MADERA',42,18,'#f2ecdf','osb',('ANSI33',.03,0)),
 'metal':  ('DET-METAL',5,25,'#868c92',None,('SOLID',1,0)),
 'chapa':  ('DET-METAL',5,25,'#5c6268',None,('SOLID',1,0)),
 'vidrio': ('DET-VIDRIO',150,13,'#eef5f8',None,None),
 'piso':   ('DET-SOLADOS',7,18,'#ffffff','tile',None),
 'piedra': ('DET-SOLADOS',7,18,'#dcdcdc','stone',('AR-SAND',.0025,0)),
 'plaq':   ('DET-MAMPOSTERIA',7,25,'#ffffff','brick',('ANSI31',.035,0)),
 'sell':   ('DET-IMPERMEABLE',250,13,'#3a3f44',None,('SOLID',1,0)),
}
LINE={'DET-LINEAS':(7,18),'DET-OCULTAS':(8,13),'DET-REFERENCIAS':(7,13),'DET-TEXTOS':(7,18),'DET-TITULO':(7,35),'DET-CORTE':(8,13),'DET-COTAS':(82,13)}

class Det:
    def __init__(s,code,es,en,scale=10):
        s.code,s.es,s.en,s.scale=code,es,en,scale; s.e=[]; s.calls=[]; s.T=(0,0,0)
        s.th=.0025*scale   # texto de 2,5 mm en el papel
    # -------- transformación local (para cubiertas inclinadas)
    def at(s,x=0,y=0,r=0): s.T=(x,y,r); return s
    def P(s,x,y):
        ox,oy,r=s.T; a=math.radians(r); return (ox+x*math.cos(a)-y*math.sin(a),oy+x*math.sin(a)+y*math.cos(a))
    # -------- primitivas
    def poly(s,m,pts): s.e.append(('mat',m,[s.P(*q) for q in pts])); return s
    def rect(s,m,x0,y0,x1,y1): return s.poly(m,[(x0,y0),(x1,y0),(x1,y1),(x0,y1)])
    def under(s,m,pts):
        """Terreno y rellenos: se dibujan alrededor de lo demás, sin pisarlo (en el DXF los sombreados no se superponen)."""
        s.e.append(('under',m,[s.P(*q) for q in pts])); return s
    def band(s,m,x0,x1,yl,t,yr=None):
        """Capa de espesor t apoyada en la recta (x0,yl)–(x1,yr): contrapisos con pendiente, carpetas, membranas."""
        yr=yl if yr is None else yr; s.poly(m,[(x0,yl),(x1,yr),(x1,yr+t),(x0,yl+t)]); return yl+t,yr+t
    def line(s,pts,layer='DET-LINEAS',dash=False,w=None): s.e.append(('line',layer,[s.P(*q) for q in pts],dash,w)); return s
    def circle(s,x,y,r,layer='DET-LINEAS',fill=None): s.e.append(('circ',layer,s.P(x,y),r,fill)); return s
    def text(s,t,x,y,h=None,layer='DET-TEXTOS',align='L',rot=0): s.e.append(('text',layer,s.P(x,y),t,h or s.th,align,rot+s.T[2])); return s
    def film(s,pts,layer='DET-IMPERMEABLE'): return s.line(pts,layer,dash=True)
    def batt(s,x0,y0,x1,y1,vertical=False):
        """Lana mineral: contorno y zigzag de la trama de aislación."""
        s.rect('lana',x0,y0,x1,y1)
        if not vertical:
            h=y1-y0; n=max(2,int(round((x1-x0)/(h*.55)))); st=(x1-x0)/n; pts=[]
            for i in range(n+1): pts.append((x0+i*st,y0 if i%2==0 else y1))
        else:
            w=x1-x0; n=max(2,int(round((y1-y0)/(w*.55)))); st=(y1-y0)/n; pts=[]
            for i in range(n+1): pts.append((x0 if i%2==0 else x1,y0+i*st))
        return s.line(pts,'DET-AISLACION')
    def joists(s,x0,x1,y0,h,w,step):
        """Piezas de madera cortadas: rectángulo con su cruz."""
        x=x0
        while x+w<=x1+1e-6:
            s.rect('mad',x,y0,x+w,y0+h); s.line([(x,y0),(x+w,y0+h)],'DET-MADERA'); s.line([(x+w,y0),(x,y0+h)],'DET-MADERA'); x+=step
        return s
    def timber(s,x0,y0,x1,y1):
        s.rect('mad',x0,y0,x1,y1); s.line([(x0,y0),(x1,y1)],'DET-MADERA'); return s.line([(x1,y0),(x0,y1)],'DET-MADERA')
    def tiles(s,x0,x1,y0,y1,step=.30,m='piso'):
        s.rect(m,x0,y0,x1,y1); x=x0+step
        while x<x1-.01: s.line([(x,y0),(x,y1)],'DET-SOLADOS'); x+=step
        return s
    def glass(s,x,y0,y1,t=(.004,.012,.004)):
        """DVH en corte vertical: dos hojas de vidrio y la cámara."""
        a=x; s.rect('vidrio',a,y0,a+t[0],y1); b=a+t[0]+t[1]; s.rect('vidrio',b,y0,b+t[2],y1)
        s.rect('metal',a,y0,b+t[2],y0+.012); s.rect('metal',a,y1-.012,b+t[2],y1); return s
    def brk(s,a,b,layer='DET-CORTE'):
        """Línea de corte con su quiebre en el medio."""
        (x0,y0),(x1,y1)=a,b; dx,dy=x1-x0,y1-y0; L=math.hypot(dx,dy); ux,uy=dx/L,dy/L; nx,ny=-uy,ux; k=.018*s.scale/10
        m=(x0+dx/2,y0+dy/2); pts=[(x0-ux*.02,y0-uy*.02),(m[0]-ux*k,m[1]-uy*k),(m[0]-ux*k*.35+nx*k*1.4,m[1]-uy*k*.35+ny*k*1.4),(m[0]+ux*k*.35-nx*k*1.4,m[1]+uy*k*.35-ny*k*1.4),(m[0]+ux*k,m[1]+uy*k),(x1+ux*.02,y1+uy*.02)]
        return s.line(pts,layer)
    def level(s,x,y,label,left=False):
        """Cota de nivel: triángulo apoyado en la línea y su valor."""
        k=s.th*.9; d=-1 if left else 1
        s.line([(x,y),(x-k*.6,y+k),(x+k*.6,y+k),(x,y)],'DET-COTAS'); s.line([(x-k*d,y),(x+k*4.5*d,y)],'DET-COTAS')
        return s.text(label,x+k*d*.9,y+k*1.25,s.th*.9,'DET-COTAS','R' if left else 'L')
    def call(s,x,y,es,en):
        """Referencia: un punto sobre el material, numerado en orden."""
        s.calls.append((s.P(x,y),es,en)); return s
    def dim_v(s,x,y0,y1,label=None):
        """Cota vertical con trazos a 45°."""
        k=s.th*.45; s.line([(x,y0),(x,y1)],'DET-COTAS')
        for y in (y0,y1): s.line([(x-k,y-k),(x+k,y+k)],'DET-COTAS'); s.line([(x-k*2,y),(x+k*2,y)],'DET-COTAS')
        t=label or ('%d'%round((y1-y0)*100))
        return s.text(t,x-s.th*.5,(y0+y1)/2,s.th*.85,'DET-COTAS','C',90)

    # -------- armado de la lámina: referencias, leyenda y título
    def bounds(s):
        X=[];Y=[]
        for e in s.e:
            if e[0] in('mat','line','under'):
                for p in e[2]: X.append(p[0]); Y.append(p[1])
            elif e[0]=='circ': X+= [e[2][0]-e[3],e[2][0]+e[3]]; Y+=[e[2][1]-e[3],e[2][1]+e[3]]
        return min(X),min(Y),max(X),max(Y)
    def finish(s,lang='es'):
        x0,y0,x1,y1=s.bounds(); s.box=(x0,y0,x1,y1)
        solid=unary_union([Polygon(e[2]).buffer(0) for e in s.e if e[0]=='mat' and e[1]!='film'])
        out=[]
        for e in s.e:
            if e[0]=='mat': out.append(('mat',e[1],[e[2]]))
            elif e[0]=='under':
                g=Polygon(e[2]).buffer(0).difference(solid.buffer(-1e-5))
                for q in getattr(g,'geoms',[g]):
                    if q.is_empty or q.area<1e-6: continue
                    out.append(('mat',e[1],[list(q.exterior.coords)[:-1]]+[list(i.coords)[:-1] for i in q.interiors]))
            else: out.append(e)
        th=s.th; r=th*.95; gap=max(th*2.25,r*2.3)
        xr=x1+th*6; calls=sorted(enumerate(s.calls),key=lambda q:-q[1][0][1])
        # Los números se reparten de arriba hacia abajo cerca de la altura de su punto, sin pisarse.
        Y=[]; top=y1
        for _,(p,_a,_b) in calls: Y.append(p[1])
        n=len(Y); ys=[0]*n
        for i in range(n): ys[i]=min(Y[i],(ys[i-1]-gap) if i else top)
        low=y0+th
        if n and ys[-1]<low:
            sh=low-ys[-1]
            for i in range(n-1,-1,-1):
                ys[i]+=sh
                if i and ys[i-1]-ys[i]>=gap: break
            for i in range(n-2,-1,-1): ys[i]=max(ys[i],ys[i+1]+gap)
        legend=[]
        for k,(i,(p,es,en)) in enumerate(calls):
            num=k+1; yy=ys[k]; knee=x1+th*1.2
            out.append(('circ','DET-REFERENCIAS',p,th*.22,'#111'))
            out.append(('line','DET-REFERENCIAS',[p,(knee,p[1]),(xr-r*1.9,yy),(xr-r,yy)] if abs(p[1]-yy)>1e-6 else [p,(xr-r,yy)],False,None))
            out.append(('circ','DET-REFERENCIAS',(xr,yy),r,None))
            out.append(('text','DET-REFERENCIAS',(xr,yy),str(num),th*.95,'M',0))
            out.append(('text','DET-TEXTOS',(xr+r+th*.8,yy),es if lang=='es' else en,th,'ML',0)); legend.append((num,es,en))
        s.legend=legend
        # Título y escala gráfica debajo del dibujo
        ty=y0-th*3.2
        title=s.es if lang=='es' else s.en
        out.append(('text','DET-TITULO',(x0,ty),s.code+'  '+title,th*1.5,'L',0))
        out.append(('line','DET-TITULO',[(x0,ty-th*.7),(x0+len(s.code+'  '+title)*th*1.5*.56,ty-th*.7)],False,.5))
        out.append(('text','DET-TEXTOS',(x0,ty-th*2.3),('Esc. 1:%d · medidas en m · Biblioteca Blackline' if lang=='es' else 'Scale 1:%d · dimensions in m · Blackline Library')%s.scale,th*.85,'L',0))
        sub=('Esc. 1:%d · medidas en m · Biblioteca Blackline' if lang=='es' else 'Scale 1:%d · dimensions in m · Blackline Library')%s.scale
        bx=x0+len(sub)*th*.85*.5+th*3; by=ty-th*2.3; seg=.05 if s.scale<=10 else .1
        for i in range(5):
            out.append(('mat','memb' if i%2==0 else 'film',[[(bx+i*seg,by),(bx+(i+1)*seg,by),(bx+(i+1)*seg,by+th*.35),(bx+i*seg,by+th*.35)]]))
        out.append(('line','DET-COTAS',[(bx,by),(bx+5*seg,by),(bx+5*seg,by+th*.35),(bx,by+th*.35),(bx,by)],False,None))
        out.append(('text','DET-COTAS',(bx,by-th*1.3),'0',th*.75,'C',0)); out.append(('text','DET-COTAS',(bx+5*seg,by-th*1.3),'%d cm'%round(5*seg*100),th*.75,'C',0))
        s.out=out; return out

    # -------- salida
    def dxf(s,path,lang='es'):
        out=s.finish(lang); d=ezdxf.new('R2010',setup=True); d.header['$INSUNITS']=6; d.header['$MEASUREMENT']=1; d.header['$LWDISPLAY']=1
        m=d.modelspace()
        if 'DASHED' not in d.linetypes: d.linetypes.add('DASHED',[.5,.25,-.25])
        for l,(c,w) in LINE.items(): d.layers.add(l,color=c,lineweight=w)
        for k,(l,c,w,*_) in MAT.items():
            if l not in d.layers: d.layers.add(l,color=c,lineweight=w)
        for e in out:
            if e[0]=='mat':
                l,c,w,fill,pat,dp=MAT[e[1]]; rings=e[2]
                if dp:
                    h=m.add_hatch(color=c,dxfattribs={'layer':l})
                    if dp[0]=='SOLID': h.set_solid_fill(color=c)
                    else: h.set_pattern_fill(dp[0],color=c,scale=dp[1],angle=dp[2])
                    for i,q in enumerate(rings): h.paths.add_polyline_path(q,is_closed=True,flags=1 if i==0 else 16)
                for q in rings: m.add_lwpolyline(q,close=True,dxfattribs={'layer':l})
            elif e[0]=='line':
                a={'layer':e[1]}
                if e[3]: a['linetype']='DASHED'; a['ltscale']=.06
                if e[4]: a['lineweight']=int(e[4]*100)
                m.add_lwpolyline(e[2],dxfattribs=a)
            elif e[0]=='circ':
                m.add_circle(e[2],e[3],dxfattribs={'layer':e[1]})
                if e[4]:
                    h=m.add_hatch(dxfattribs={'layer':e[1]}); h.set_solid_fill(color=7); h.paths.add_edge_path().add_arc(e[2],e[3],0,360)
            elif e[0]=='text':
                _,l,p,t,h,al,rot=e; al={'L':'LEFT','R':'RIGHT','C':'CENTER','M':'MIDDLE_CENTER','ML':'MIDDLE_LEFT'}[al]
                q=m.add_text(t,height=h,rotation=rot,dxfattribs={'layer':l,'style':'OpenSans'})
                from ezdxf.enums import TextEntityAlignment as A
                q.set_placement(p,align=getattr(A,al))
        d.saveas(path)
    def svg(s,path,lang='es',k=None):
        out=s.finish(lang); X=[];Y=[]
        for e in out:
            if e[0] in('mat','line'):
                for p in (e[2][0] if e[0]=='mat' else e[2]): X.append(p[0]); Y.append(p[1])
            elif e[0]=='circ': X+=[e[2][0]-e[3],e[2][0]+e[3]]; Y+=[e[2][1]-e[3],e[2][1]+e[3]]
            elif e[0]=='text':
                w=len(e[3])*e[4]*.52 if e[5] in('L','ML') else 0; X+=[e[2][0],e[2][0]+w]; Y+=[e[2][1]-e[4],e[2][1]+e[4]]
        mx=.02; x0,y0,x1,y1=min(X)-mx,min(Y)-mx,max(X)+mx,max(Y)+mx; W,H=x1-x0,y1-y0; k=k or 900/max(W,H)
        f=lambda v:('%.2f'%v).rstrip('0').rstrip('.'); px=lambda p:(f((p[0]-x0)*k),f((y1-p[1])*k)); sw=lambda w:f(max(.3,w/100/1000*s.scale*k*.75))
        P=k*.01  # 1 cm en px
        defs=('<defs>'
          f'<pattern id="conc" width="{f(P*6)}" height="{f(P*6)}" patternUnits="userSpaceOnUse"><g fill="#4e5358">'+''.join(f'<circle cx="{f(a*P*6)}" cy="{f(b*P*6)}" r="{f(r*P*6)}"/>' for a,b,r in ((.12,.2,.03),(.5,.1,.02),(.82,.35,.035),(.3,.58,.025),(.66,.74,.03),(.9,.9,.02),(.07,.86,.025)))+'</g><g fill="none" stroke="#4e5358" stroke-width=".5">'+''.join(f'<path d="M{f(a*P*6)} {f((b-r)*P*6)}l{f(r*.95*P*6)} {f(r*1.6*P*6)}h{f(-r*1.85*P*6)}Z"/>' for a,b,r in ((.34,.3,.07),(.74,.55,.06),(.18,.72,.05)))+'</g></pattern>'
          f'<pattern id="brick" width="{f(P*1.2)}" height="{f(P*1.2)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V{f(P*1.2)}" stroke="#222" stroke-width=".55"/></pattern>'
          f'<pattern id="hollow" width="{f(P*2)}" height="{f(P*2)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V{f(P*2)}M0 0H{f(P*2)}" stroke="#444" stroke-width=".45"/></pattern>'
          f'<pattern id="cell" width="{f(P*1.6)}" height="{f(P*1.6)}" patternUnits="userSpaceOnUse"><circle cx="{f(P*.8)}" cy="{f(P*.8)}" r="{f(P*.28)}" fill="none" stroke="#777" stroke-width=".4"/></pattern>'
          f'<pattern id="sand" width="{f(P*1.1)}" height="{f(P*1.1)}" patternUnits="userSpaceOnUse"><g fill="#666"><circle cx="{f(P*.2)}" cy="{f(P*.3)}" r=".45"/><circle cx="{f(P*.75)}" cy="{f(P*.15)}" r=".35"/><circle cx="{f(P*.55)}" cy="{f(P*.8)}" r=".4"/></g></pattern>'
          f'<pattern id="rubble" width="{f(P*4)}" height="{f(P*4)}" patternUnits="userSpaceOnUse"><g fill="none" stroke="#5a5f64" stroke-width=".5"><path d="M{f(P*.6)} {f(P*.8)}l{f(P*.9)} {f(P*.3)}l{f(-P*.4)} {f(P*.7)}Z"/><path d="M{f(P*2.5)} {f(P*2.2)}l{f(P*.8)} {f(-P*.5)}l{f(P*.3)} {f(P*.9)}l{f(-P*.8)} {f(P*.2)}Z"/><circle cx="{f(P*1.2)}" cy="{f(P*3.2)}" r="{f(P*.35)}"/></g><g fill="#5a5f64"><circle cx="{f(P*3.3)}" cy="{f(P*.7)}" r=".6"/><circle cx="{f(P*2)}" cy="{f(P*1.3)}" r=".5"/></g></pattern>'
          f'<pattern id="clay" width="{f(P*2.2)}" height="{f(P*2.2)}" patternUnits="userSpaceOnUse"><g fill="none" stroke="#777" stroke-width=".45"><circle cx="{f(P*.6)}" cy="{f(P*.6)}" r="{f(P*.4)}"/><circle cx="{f(P*1.7)}" cy="{f(P*1.5)}" r="{f(P*.33)}"/></g></pattern>'
          f'<pattern id="eps" width="{f(P*1.5)}" height="{f(P*1.5)}" patternUnits="userSpaceOnUse"><circle cx="{f(P*.75)}" cy="{f(P*.75)}" r="{f(P*.5)}" fill="none" stroke="#9aa3aa" stroke-width=".4"/></pattern>'
          f'<pattern id="xps" width="{f(P*1)}" height="{f(P*1)}" patternUnits="userSpaceOnUse"><path d="M0 0H{f(P)}" stroke="#8d969d" stroke-width=".35"/></pattern>'
          f'<pattern id="earth" width="{f(P*5)}" height="{f(P*5)}" patternUnits="userSpaceOnUse"><g stroke="#333" stroke-width=".5"><path d="M{f(P*.5)} {f(P*2)}l{f(P*1.6)} {f(-P*1.6)}M{f(P*1)} {f(P*2.4)}l{f(P*1.6)} {f(-P*1.6)}M{f(P*1.5)} {f(P*2.8)}l{f(P*1.6)} {f(-P*1.6)}"/><path d="M{f(P*2.8)} {f(P*4.6)}h{f(P*2)}M{f(P*3)} {f(P*4.2)}h{f(P*1.6)}"/></g></pattern>'
          f'<pattern id="gravel" width="{f(P*3)}" height="{f(P*3)}" patternUnits="userSpaceOnUse"><g fill="none" stroke="#555" stroke-width=".5"><ellipse cx="{f(P*.8)}" cy="{f(P*.8)}" rx="{f(P*.6)}" ry="{f(P*.45)}"/><ellipse cx="{f(P*2.2)}" cy="{f(P*1.9)}" rx="{f(P*.55)}" ry="{f(P*.5)}"/><ellipse cx="{f(P*.9)}" cy="{f(P*2.4)}" rx="{f(P*.4)}" ry="{f(P*.3)}"/></g></pattern>'
          f'<pattern id="soil" width="{f(P*2.4)}" height="{f(P*2.4)}" patternUnits="userSpaceOnUse"><g fill="#6d6d66"><circle cx="{f(P*.3)}" cy="{f(P*.5)}" r=".6"/><circle cx="{f(P*1.4)}" cy="{f(P*.3)}" r=".45"/><circle cx="{f(P*.9)}" cy="{f(P*1.5)}" r=".7"/><circle cx="{f(P*2)}" cy="{f(P*1.9)}" r=".5"/></g></pattern>'
          f'<pattern id="wood" width="{f(P*1.6)}" height="{f(P*1.6)}" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><path d="M0 {f(P*.8)}q{f(P*.4)} {f(-P*.25)} {f(P*.8)} 0t{f(P*.8)} 0" fill="none" stroke="#9a8a6a" stroke-width=".4"/></pattern>'
          f'<pattern id="osb" width="{f(P*1.4)}" height="{f(P*1.4)}" patternUnits="userSpaceOnUse"><path d="M{f(P*.1)} {f(P*.3)}h{f(P*.6)}M{f(P*.7)} {f(P*.9)}h{f(P*.5)}" stroke="#9a8a6a" stroke-width=".45"/></pattern>'
          f'<pattern id="stone" width="{f(P*1.5)}" height="{f(P*1.5)}" patternUnits="userSpaceOnUse"><g fill="#777"><circle cx="{f(P*.3)}" cy="{f(P*.4)}" r=".5"/><circle cx="{f(P*1.1)}" cy="{f(P*1)}" r=".6"/></g></pattern>'
          f'<pattern id="tile" width="{f(P*3)}" height="{f(P*3)}" patternUnits="userSpaceOnUse"><path d="M0 0" stroke="none"/></pattern>'
          '</defs>')
        o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(W*k)} {f(H*k)}" width="{round(W*k)}" height="{round(H*k)}" font-family="Arial,Helvetica,sans-serif">',defs,'<rect width="100%" height="100%" fill="#fff"/><g stroke-linejoin="round" stroke-linecap="round">']
        for e in out:
            if e[0]=='mat':
                l,c,w,fill,pat,dp=MAT[e[1]]; d=''.join('M'+'L'.join(' '.join(px(p)) for p in q)+'Z' for q in e[2])
                if e[1]=='film': o.append(f'<path d="{d}" fill="#fff" stroke="#111" stroke-width=".6"/>'); continue
                o.append(f'<path d="{d}" fill="{fill or "none"}" fill-rule="evenodd" stroke="none"/>')
                if pat: o.append(f'<path d="{d}" fill="url(#{pat})" fill-rule="evenodd" stroke="none"/>')
                o.append(f'<path d="{d}" fill="none" stroke="#111" stroke-width="{sw(w)}"/>')
            elif e[0]=='line':
                st='#111' if e[1]!='DET-OCULTAS' else '#666'; w=e[4]*100 if e[4] else LINE.get(e[1],(0,18))[1]
                da=f' stroke-dasharray="{f(P*1.2)} {f(P*.6)}"' if e[3] else ''
                o.append(f'<path d="M{"L".join(" ".join(px(p)) for p in e[2])}" fill="none" stroke="{st}" stroke-width="{sw(w)}"{da}/>')
            elif e[0]=='circ':
                c=px(e[2]); o.append(f'<circle cx="{c[0]}" cy="{c[1]}" r="{f(e[3]*k)}" fill="{e[4] or "#fff"}" stroke="#111" stroke-width="{sw(13)}"/>')
            elif e[0]=='text':
                _,l,p,t,h,al,rot=e; c=px(p); anc={'L':'start','R':'end','C':'middle','M':'middle','ML':'start'}[al]; base=' dominant-baseline="central"' if al in('M','ML') else ''
                tr=f' transform="rotate({f(-rot)} {c[0]} {c[1]})"' if rot else ''; wt=' font-weight="700"' if l=='DET-TITULO' else ''
                t=t.replace('&','&amp;').replace('<','&lt;')
                o.append(f'<text x="{c[0]}" y="{c[1]}" font-size="{f(h*k*1.05)}" text-anchor="{anc}"{base}{tr}{wt} fill="#111">{t}</text>')
        open(path,'w').write(''.join(o)+'</g></svg>')
