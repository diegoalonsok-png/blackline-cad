"""Original concept plans. Model coordinates and linear dimensions in metres."""
from math import pi, cos, sin, radians
from pathlib import Path
from collections import defaultdict
from functools import lru_cache
import json
import ezdxf
from ezdxf import bbox
from ezdxf.math import Matrix44
from ezdxf.enums import TextEntityAlignment
from collection import OUT
from blocks import rounded

ASSETS=OUT.parent
PENS={'MUROS':('FFFFFF',40), 'HATCH_MUROS':('000000',0), 'PUERTAS':('F2BC79',9),
      'PUERTAS_HOJA':('F2BC79',5),'VENTANAS':('82D5FF',9),'VENTANAS_VIDRIO':('82D5FF',0),
      'MOBILIARIO':('E1B5FF',13),'SANITARIOS':('8AE3DF',15),'COCINA':('FFD17D',13),
      'PLACARES':('C9E28C',13),'COTAS':('FFFFFF',0),'TEXTOS':('FFFFFF',9),
      'HATCH_PISOS':('879299',5),'HATCH_TERRAZAS':('969C91',5),'EXTERIOR':('B1CA98',13)}


def rect(x,y,w,d):
    return tuple(round(v,5) for v in (x,y,x+w,y+d))


def overlap(a,b):
    return min(a[2],b[2])-max(a[0],b[0])>1e-5 and min(a[3],b[3])-max(a[1],b[1])>1e-5


def span(boxes,cuts):
    """Slice orthogonal regions and subtract every opening or obstacle."""
    cuts=[b for b in cuts if any(overlap(a,b) for a in boxes)]
    xs,ys=[sorted({b[k] for b in boxes+cuts for k in (i,i+2)}) for i in (0,1)]
    def inside(x,y,regions):
        return any(a<x<c and b<y<d for a,b,c,d in regions)
    for a,c in zip(xs,xs[1:]):
        for b,d in zip(ys,ys[1:]):
            x,y=(a+c)/2,(b+d)/2
            if inside(x,y,boxes) and not inside(x,y,cuts):yield (a,b,c,d)


def borders(cells):
    """Remove common edges, join the returns at jambs and simplify collinear runs."""
    edges=set()
    for a,b,c,d in cells:
        pts=[(a,b),(c,b),(c,d),(a,d),(a,b)]
        for p,q in zip(pts,pts[1:]):
            if (q,p) in edges:edges.remove((q,p))
            else:edges.add((p,q))
    links=dict(edges)
    assert len(links)==len(edges)
    while links:
        start=min(links)
        pts=[start]
        while True:
            end=links.pop(pts[-1])
            if end==start:break
            pts.append(end)
        yield [p for prev,p,nxt in zip(pts[-1:]+pts[:-1],pts,pts[1:]+pts[:1])
               if not any(prev[k]==p[k]==nxt[k] for k in (0,1))]


def rot(x,y,a):
    angle=radians(a)
    return round(x*cos(angle)-y*sin(angle),6),round(x*sin(angle)+y*cos(angle),6)


def poly(dst,points,layer='0',closed=True):
    return dst.add_lwpolyline(points,close=closed,dxfattribs={'layer':layer,'lineweight':-2 if layer=='0' else PENS[layer][1]})


def box(dst,x,y,w,d,r=0,layer='0'):
    poly(dst,rounded(x,y,w,d,r),layer)


def line(dst,x,y,u,v,layer='0'):
    poly(dst,[(x,y),(u,v)],layer,False)


def hatch(m,pts,layer):
    e=m.add_hatch(dxfattribs={'layer':layer,'lineweight':PENS[layer][1]})
    e.dxf.color=256
    if layer=='HATCH_MUROS':e.rgb=(0,0,0)
    else:
        pitch=.15 if layer=='HATCH_TERRAZAS' else .60
        pattern=[(0,(0,0),(0,pitch),[])]
        if layer=='HATCH_PISOS': pattern.append((90,(0,0),(-pitch,0),[]))
        e.set_pattern_fill('BL_DECK' if len(pattern)==1 else 'BL_TILE',color=256,definition=pattern,pattern_type=0)
    e.paths.add_polyline_path(pts,is_closed=True)


@lru_cache(None)
def source(code):
    if code in ('queen','single'):
        src=ezdxf.readfile(ASSETS/'plans-vectorized/v1/trace-20261212-01.dxf')
        key='LIB_QUEEN_160_200_1600_2000_R2' if code=='queen' else 'LIB_SINGLE_90_200_2000_0900_R1'
        return list(src.blocks.get(key)),180 if code=='queen' else 90
    if code.startswith('patio-'):
        return list(ezdxf.readfile(OUT/(code[6:]+'.dxf')).blocks.get('BL_PATIO_'+code[6:].upper())),0
    return list(ezdxf.readfile(ASSETS/('seleccion/v1/sel-'+code+'.dxf')).modelspace()),0


def library(b,code):
    entities,angle=source(code)
    items=[e.copy() for e in entities]
    for e in items:e.transform(Matrix44.z_rotate(radians(angle)))
    offset=bbox.extents(items).extmin
    for e in items:
        e.translate(-offset.x,-offset.y,0)
        e.dxf.update({'layer':'0','lineweight':-2,'color':0})
        e.dxf.discard('true_color')
        b.add_entity(e)


def window(b,w,t):
    # Estimated joinery section. Centre overlap 45 mm; two separate glass axes.
    box(b,0,0,w,t,layer='VENTANAS')
    box(b,.045,(t-.11)/2,w-.09,.11,layer='VENTANAS')
    for x in [.045,w-.045]:line(b,x,0,x,t,'VENTANAS')
    line(b,.045,t/2,w-.045,t/2,'VENTANAS')
    for x1,x2,y in [(.045,w/2+.0225,t/2+.030),(w/2-.0225,w-.045,t/2-.030)]:
        box(b,x1,y-.022,x2-x1,.044,layer='VENTANAS')
        for x in [x1+.035,x2-.035]:line(b,x,y-.022,x,y+.022,'VENTANAS')
        line(b,x1+.035,y,x2-.035,y,'VENTANAS_VIDRIO')


def door(b,w,t,right):
    for x in (0,w-.035):
        box(b,x,0,.035,t,layer='PUERTAS')
        u=x+.035 if x==0 else x-.012
        box(b,u,0,.012,t-.043,layer='PUERTAS')
    x=w-.035 if right else .035
    r=w-.070
    box(b,x-.037 if right else x,t,.037,r,layer='PUERTAS_HOJA')
    b.add_arc((x,t),r,90 if right else 0,180 if right else 90,dxfattribs={'layer':'PUERTAS_HOJA','lineweight':5})
    line(b,x+(-.037 if right else .037),t+r-.09,x+(-.094 if right else .094),t+r-.09,'PUERTAS_HOJA')


class House:
    def __init__(self,code,name,en,w,d,beds,baths,cut=0,front=-1):
        self.code,self.w,self.d=code,w,d
        self.row=dict(id=code,name=name,en=en,dorms=beds,baths=baths,cat='house' if beds else 'apartment',
                      area=round(w*d-cut,2),w=w,d=d)
        doc=self.doc=ezdxf.new('R2010',units=6)
        doc.header['$MEASUREMENT']=1
        for key,(rgb,lw) in PENS.items():
            layer=doc.layers.new(key,dxfattribs={'lineweight':lw,'color':7})
            if rgb!='FFFFFF': layer.rgb=tuple(bytes.fromhex(rgb))
        doc.dimstyles.new('BL_100',dxfattribs={'dimtxt':.17,'dimasz':.09,'dimexo':.045,
           'dimexe':.065,'dimdec':2,'dimtad':1,'dimgap':.045,'dimzin':0,'dimlwd':0,'dimlwe':0})
        self.m=doc.modelspace()
        self.walls=[];self.cuts=[];self.objects=[];self.turns=[];self.tiles=[];self.labels=[];self.dims=[];self.refs=[]
        if cut:
            self.wall(0,0,w-4,.2);self.wall(w-4.2,0,.2,4.2)
            self.wall(w-4.2,4,4.2,.2);self.wall(w-.2,4,.2,d-4)
        else:
            self.wall(0,0,w,.2);self.wall(w-.2,0,.2,d)
        self.wall(0,0,.2,d);self.wall(0,d-.2,w,.2)
        self.dim(0,0,w,front)
        self.dim(0,0,d,-1,True)

    def wall(self,*args):self.walls.append(rect(*args))
    def floor(self,x,y,w,d,deck=False):
        self.tiles.append((rect(x,y,w,d),'HATCH_TERRAZAS' if deck else 'HATCH_PISOS'))
        if deck:box(self.m,x,y,w,d,layer='EXTERIOR')
    def label(self,x,y,s,h=.16):
        self.labels.append((x,y,s,h))
        self.m.add_text(s,height=h,dxfattribs={'layer':'TEXTOS','lineweight':9}).set_placement((x,y),align=TextEntityAlignment.MIDDLE_CENTER)

    def dim(self,x,y,dist,axis,vertical=False):
        other=(x,y+dist) if vertical else (x+dist,y)
        base=(axis,y) if vertical else (x,axis)
        dim=self.m.add_linear_dim(base=base,p1=(x,y),p2=other,angle=90 if vertical else 0,
                    dimstyle='BL_100',dxfattribs={'layer':'COTAS','lineweight':0})
        dim.render()
        for e in dim.dimension.get_geometry_block():
            e.dxf.layer='COTAS';e.dxf.lineweight=0
        self.dims.append((x,y,dist,axis,vertical))

    def ref(self,key,x,y,a,layer,fn):
        if key not in self.doc.blocks:fn(self.doc.blocks.new(key))
        b=self.doc.blocks.get(key)
        size=bbox.extents(b).size
        assert size.x>0 and size.y>0,key
        i=self.m.add_blockref(key,(x,y),dxfattribs={'layer':layer,'rotation':a,'lineweight':PENS[layer][1]})
        self.refs.append((key,round(size.x,5),round(size.y,5),x,y,a,layer))
        return i

    def opening(self,x,y,w,kind='window',a=0,t=.2,right=False):
        u,v=rot(w,t,a)
        cut=rect(min(x,x+u),min(y,y+v),abs(u),abs(v))
        assert not any(overlap(cut,old) for old in self.cuts),cut
        assert any(all(b[k]<=cut[k] and b[k+2]>=cut[k+2] for k in (0,1)) for b in self.walls),(cut,self.walls)
        self.cuts.append(cut)
        if kind=='pass':return
        key=f'BL_{kind.upper()}_{round(w*1000)}_{round(t*1000)}'
        if kind=='door':
            u2,v2=rot(w,t+w-.07,a)
            self.turns.append(rect(min(x,x+u2),min(y,y+v2),abs(u2),abs(v2)))
            self.ref(key+('_R' if right else '_L'),x,y,a,'PUERTAS',lambda b:door(b,w,t,right))
        else:self.ref(key,x,y,a,'VENTANAS',lambda b:window(b,w,t))

    def win(self,x,y,w,vertical=False):
        self.opening(x+.2 if vertical else x,y,w,a=90 if vertical else 0)
    def entry(self,x):
        self.opening(x,0,1.05,'door')
    def item(self,code,x,y,layer='MOBILIARIO',a=0,build=None,overlay=False):
        key='BL_'+code.upper().replace('-','_')
        if key not in self.doc.blocks:(build or (lambda b:library(b,code)))(self.doc.blocks.new(key))
        bb=bbox.extents(self.doc.blocks.get(key))
        pts=[rot(u,v,a) for u in [bb.extmin.x,bb.extmax.x] for v in [bb.extmin.y,bb.extmax.y]]
        px,py=round(x-min(p[0] for p in pts),6),round(y-min(p[1] for p in pts),6)
        ref=self.ref(key,px,py,a,layer,build)
        bounds=bbox.extents([ref])
        footprint=rect(x,y,bounds.size.x,bounds.size.y)
        if not overlay:
            for k,old in self.objects:
                assert not overlap(footprint,old),(self.code,code,footprint,k,old)
            self.objects.append((code,footprint))
        return footprint

    def closet(self,x,y,w,a=0):
        def draw(b):
            box(b,0,0,w,.60)
            for dy,start in [(.025,.012),(.055,w/2-.018)]:box(b,start,dy,w/2+.006,.024)
            line(b,w/2,.083,w/2,.60)
            for start in [0,w/2]:
                line(b,start+.042,.322,start+w/2-.042,.322)
                for j in range(5):
                    xx=start+.10+j*(w/2-.25)/4
                    line(b,xx,.125,xx+.075,.52)
        self.item('PLACARD_'+str(round(w*100)),x,y,'PLACARES',a,draw)

    def bathroom(self,x,y,flip=False,offset=.15):
        # Free dimensions 2.60 x 2.40. Reverse the entire suite on the south facade.
        self.wall(x-.12 if x>.2 else x,y+2.4 if flip else y-.12,2.72 if x>.2 else 2.60,.12)
        self.floor(x,y,2.6,2.4)
        if flip:
            self.opening(x+2.45,y+2.52,.92,'door',180,.12)
            self.win(x+.89,0,1.12)
        else:
            self.opening(x+offset,y-.12,.92,'door',0,.12)
            self.win(x+.59,self.d-.20,1.12)
        def put(k,u,v,w,d,a=0,fn=None):
            xx,yy=(x+2.6-u-w,y+2.4-v-d) if flip else (x+u,y+v)
            self.item(k,xx,yy,'SANITARIOS',(a+180*flip)%360,fn)
        put('inodoro',.27,1.70,.4,.7)
        def bidet(b):
            library(b,'bidet')
            b.add_circle((.181,.409),.011,dxfattribs={'lineweight':-2,'color':0})
            line(b,.181,.495,.181,.384)
            line(b,.162,.385,.2,.385)
        put('bidet',1.099,1.84,.362,.56,fn=bidet)
        put('ducha',1.70,1.5,.90,.90)
        put('vanitory',2.10,.10,.50,.90,270)
        self.label(x+1.25,y+1.12,'BAÑO',.145)

    def kitchen(self,x,y,w,vertical=False):
        # Counter with independent refrigerator, double sink and induction cooktop.
        a=90 if vertical else 0
        def put(k,u,v,ww,dd,fn=None,overlay=False):
            xx,yy=(x+.6-v-dd,y+u) if vertical else (x+u,y+.60-v-dd)
            self.item(k,xx,yy,'COCINA',a if vertical else 180,fn,overlay)
        def fridge(b):
            box(b,0,.033,.70,.64,.032);box(b,.065,0,.57,.039,.012)
            line(b,.02,.115,.68,.115);line(b,.35,.035,.35,.114)
        put('heladera',0,-.073,.7,.673,fridge)
        def counter(b):
            box(b,0,0,w-.72,.60);line(b,0,.576,w-.72,.576)
        put('mesada_'+str(round((w-.72)*100)),.72,0,w-.72,.6,counter)
        put('bacha-doble',1.06,.055,.84,.48,None,True)
        put('anafe-induccion',w-.93,.041,.6,.5,None,True)
        self.floor(x,y,1.68 if vertical else w,w if vertical else 1.68)

    def bedroom(self,x,y,w,index,master=False,reverse=False):
        top=self.d-.2
        self.wall(x,y-.12,w,.12)
        self.opening(x+w-1.06 if reverse else x+.14,y-.12,.92,'door',0,.12,reverse)
        if master:
            self.item('queen',x+w/2-.8,top-2)
            for u in [w/2-1.36,w/2+.90]:
                self.item('mesa-luz',x+u,top-.48,build=lambda b:(box(b,0,0,.46,.44,.022),box(b,.035,.035,.39,.37,.009)))
            self.win(x+w+.0,y+1.23,1.40,True)
        else:
            self.item('single',x+w-.98 if reverse else x+.08,top-2)
            self.item('escritorio',x+.08 if reverse else x+w-1.48,top-1.13)
            self.win(x+.19 if reverse else x+w-1.82,self.d-.2,1.63)
        self.closet(x+.1 if reverse else x+w-1.90,y,1.80,180)
        self.label(x+w/2,y+1.235,'DORM. '+str(index),.15)
        self.dim(x,top,w,self.d+.56)

    def living(self,x,y,big=False,side=False):
        length=2.3 if big else 1.7
        # TV faces the sofa across the coffee table.
        def tv(b):
            box(b,0,0,1.50,.30,.019);box(b,.095,.115,1.31,.057,.009);line(b,.61,.20,.89,.20)
        if side:
            self.item('sofa-3' if big else 'sofa-2',x,y,a=90)
            self.item('patio-auxiliar',x+1.36,y+length/2-.26)
            self.item('TV',x+3.14,y+length/2-.75,a=90,build=tv)
        else:
            self.item('sofa-3' if big else 'sofa-2',x,y+2.03)
            self.item('patio-auxiliar',x+length/2-.26,y+1.04)
            self.item('TV',x+length/2-.75,y,build=tv)

    def save(self):
        cells=list(span(self.walls,self.cuts))
        for region in self.cuts+self.turns:
            assert not any(overlap(region,b) for b in cells),(self.code,'opening',region)
        for key,bounds in self.objects:
            assert not any(overlap(bounds,b) for b in cells+self.turns),(self.code,key,bounds,'wall or door')
        for i,bounds in enumerate(self.turns):
            assert not any(overlap(bounds,b) for b in self.turns[:i])
        loops=list(borders(cells))
        for pts in loops:
            hatch(self.m,pts,'HATCH_MUROS');poly(self.m,pts,'MUROS')
        for zone,layer in self.tiles:
            regions=list(span([zone],[r for _,r in self.objects]+self.walls))
            # Combine adjacent rectangular runs, avoiding islands under fixtures.
            runs=defaultdict(list)
            for a,b,c,d in regions:runs[a,c].append((b,d))
            for (a,c),bands in runs.items():
                joined=[]
                for b,d in sorted(bands):
                    if joined and joined[-1][1]==b:joined[-1][1]=d
                    else:joined.append([b,d])
                for b,d in joined:hatch(self.m,[(a,b),(c,b),(c,d),(a,d)],layer)
        self.m.set_redraw_order({e.dxf.handle:format(i+1,'X') for i,e in enumerate(sorted(self.m,key=lambda e:e.dxftype()!='HATCH'))})
        path=OUT/(self.code+'.dxf')
        self.doc.saveas(path)
        new=ezdxf.readfile(path)
        audit=new.audit()
        assert new.units==6 and not audit.errors and not audit.fixes, (audit.errors,audit.fixes)
        inserted=list(new.modelspace().query('INSERT'))
        assert len(inserted)==len(self.refs)
        for ref,(key,w,d,x,y,a,layer) in zip(inserted,self.refs):
            assert ref.dxf.name==key and ref.dxf.layer==layer and ref.dxf.xscale==ref.dxf.yscale==1
            b=bbox.extents([ref]).size
            ex,ey=(d,w) if a%180 else (w,d)
            assert abs(b.x-ex)<.0001 and abs(b.y-ey)<.0001,(key,b)
        print(self.code, self.row['area'],'m2,',len(loops),'wall loops,',len(inserted),'INSERT,',len(self.dims),'DIMENSION')
        return self.row


def studio():
    p=House('patio-ceibo','Ceibo · Monoambiente con alcoba','Ceibo · Studio with sleeping alcove',8,6.25,0,1)
    p.entry(3.98);p.wall(2.8,3.53,.12,2.52);p.wall(5,3.15,2.80,.12)
    p.bathroom(.2,3.65)
    p.closet(2.92,3.91,1.94,90)
    p.item('queen',5.32,4.05)
    p.win(3.87,6.05,1.09);p.win(7.8,3.62,1.54,True)
    p.kitchen(.2,.2,3.48);p.win(1.12,0,1.15);p.win(0,1.34,1.68,True)
    p.item('mesa-4',1.67,1.85,a=90);p.living(5.66,.2);p.win(7.8,.74,1.53,True)
    p.label(4.36,3.71,'ALCOBA',.145);p.label(4.19,2.58,'ESTAR');p.label(1.9,1.24,'COCINA')
    p.dim(.2,6.05,2.6,6.80);p.dim(2.92,6.05,4.88,6.80);p.dim(7.8,.2,2.95,8.57,True);p.dim(7.8,3.27,2.78,8.57,True)
    return p


def one():
    p=House('patio-tala','Tala · Casa con lavadero','Tala · One-bedroom house with laundry',8,7.5,1,1)
    p.entry(3.5);p.wall(2.8,4.78,.12,2.52);p.wall(3.88,3.28,.12,4.02)
    p.bathroom(.2,4.9,offset=.95);p.bedroom(4,3.4,3.8,1,True)
    p.item('lavarropas',3.1,6.68,'COCINA',build=lambda b:(box(b,0,0,.60,.62,.024),line(b,0,.48,.60,.48),b.add_circle((.3,.26),.20),b.add_circle((.3,.26),.176)))
    p.win(3.05,7.30,.69);p.win(0,1.22,1.36,True);p.kitchen(.2,.34,4.02,True)
    p.item('mesa-4',1.96,1.68);p.win(1.22,0,1.56);p.living(5.15,.2,True)
    p.win(7.8,.61,1.58,True)
    p.label(2.18,4.01,'COCINA');p.label(4.36,2.23,'ESTAR');p.label(3.4,5.62,'LAV.',.135)
    p.dim(.2,7.3,2.6,8.06);p.dim(7.8,3.4,3.9,8.57,True);p.dim(7.8,.2,3.08,8.57,True)
    return p


def two():
    p=House('patio-sauce','Sauce · Casa con terraza lateral','Sauce · Two-bedroom house with side deck',10,9,2,1)
    p.wall(3.58,4.78,.12,4.02);p.wall(6.3,4.78,.12,4.02)
    p.bedroom(.2,4.9,3.38,2,reverse=True);p.bathroom(3.7,6.4);p.bedroom(6.42,4.9,3.38,1,True)
    p.entry(4.45);p.win(0,1.24,1.45,True);p.kitchen(.2,.44,4.08,True)
    p.item('mesa-6',2.04,1.19,a=90);p.win(1.26,0,2.45)
    p.living(6.36,.61,True,True);p.win(6.29,0,2.71)
    p.opening(10,2.64,2.09,'slider',90)
    p.floor(10,.2,2.7,4.36,True)
    p.item('patio-reposera',11.56,.65,'EXTERIOR');p.item('patio-auxiliar',10.74,1.87,'EXTERIOR')
    p.label(4.99,5.58,'DISTRIB.');p.label(2.78,4.19,'COCINA');p.label(7.85,3.86,'ESTAR');p.label(11.52,3.675,'TERRAZA')
    p.dim(3.70,8.8,2.60,9.56);p.dim(9.8,4.9,3.9,10.57,True);p.dim(.2,.2,4.58,-.55,True)
    return p


def three():
    p=House('patio-jacaranda','Jacarandá · Casa con suite y galería','Jacarandá · Three-bedroom house with en suite and veranda',14.4,9,3,2,front=-3.85)
    for x in [3.80,6.52,10.24]:p.wall(x,4.78,.12,4.02)
    p.bedroom(.2,4.9,3.6,2,reverse=True);p.bathroom(3.92,6.4);p.bedroom(6.64,4.9,3.60,3)
    p.bedroom(10.36,4.9,3.84,1,True,True)
    p.wall(11.48,.2,.12,4.58);p.opening(11.60,3.08,.92,'door',90,.12,True)
    p.bathroom(11.6,.2,True);p.closet(11.65,4.18,1.40)
    p.win(14.20,3.0,1.26,True)
    p.entry(5.04);p.win(0,1.22,1.56,True);p.kitchen(.2,.38,4.05,True)
    p.item('mesa-6',2.41,1.43,a=90);p.win(1.33,0,3)
    p.living(7.75,.65,True,True)
    p.opening(6.49,0,3.82,'slider')
    p.floor(6.23,-3.10,5.08,3.10,True)
    p.item('patio-banco',8.10,-2.82,'EXTERIOR',180);p.item('patio-macetero',10.64,-2.28,'EXTERIOR',90)
    p.label(2.44,4.13,'COCINA');p.label(5.21,5.59,'DISTRIB.');p.label(8.87,3.80,'ESTAR')
    p.label(12.78,3.44,'VEST.');p.label(8.81,-1.275,'GALERÍA')
    p.dim(3.92,8.8,2.6,9.56);p.dim(14.2,4.9,3.9,15.01,True)
    p.dim(.2,.2,4.58,-.55,True)
    return p


def four():
    p=House('patio-tipa','Tipa · Casa en L con estudio','Tipa · Four-bedroom L-shaped house with study',17,10,4,2,16)
    for x in [3.4,6.72,9.44,12.88]:p.wall(x,5.78,.12,4.02)
    p.bedroom(.2,5.9,3.2,4,reverse=True);p.bedroom(3.52,5.9,3.2,3,reverse=True)
    p.bathroom(6.84,7.4);p.bedroom(9.56,5.9,3.32,2)
    p.bedroom(13.,5.9,3.80,1,True)
    p.wall(2.8,.2,.12,4.29)
    p.bathroom(.2,.2,True)
    p.item('escritorio',.2,4.53,a=0);p.win(0,3.4,1.69,True)
    p.kitchen(3.1,.2,3.84);p.win(4.1,0,1.21)
    p.item('mesa-6',4.20,2.30);p.entry(7.54)
    p.living(9.49,.2,True)
    p.opening(13,.52,3.04,'slider',90);p.win(14.14,4.,1.94)
    p.floor(13.,.2,4.,3.80,True)
    p.item('patio-mesa',14.62,1.52,'EXTERIOR')
    for dx,dy,a in [(-1.06,.18,90),(1.42,.18,270)]:p.item('patio-sillon',14.62+dx,1.52+dy,'EXTERIOR',a)
    p.label(1.25,4.06,'ESTUDIO');p.label(4.61,1.53,'COCINA');p.label(8.05,6.56,'DISTRIB.')
    p.label(10.45,3.87,'ESTAR');p.label(15.17,3.49,'PATIO')
    p.dim(6.84,9.8,2.6,10.56);p.dim(16.8,5.9,3.9,17.61,True);p.dim(.2,.2,2.40,-.55,True)
    p.dim(0,0,13,-.54)
    return p


if __name__=='__main__':
    rows=[]
    for layout in (studio,one,two,three,four):
        p=layout()
        rows.append(p.save())
    (OUT/'plans.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n')
