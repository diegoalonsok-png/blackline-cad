"""Build the 14 reference sheets. Requires ezdxf. No source images are shipped."""
from collections import defaultdict
from html import escape
from math import atan2, cos, degrees, hypot, pi, radians, sin
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import ezdxf
from ezdxf import bbox
from ezdxf.path import make_path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'assets/arq-room-cad/v1/sheets'
ezdxf.options.write_fixed_meta_data_for_testing = True

# Layer, ACI, plotted lineweight (hundredths of mm), preview ink.
STYLES = {
    'WALLS': (7, 35, '#213543'), 'FIXTURES': (4, 20, '#294d60'),
    'DOORS': (3, 18, '#665640'), 'WINDOWS': (5, 16, '#477f97'),
    'GLASS': (4, 13, '#488599'), 'CASEWORK': (8, 16, '#52616a'),
    'EQUIPMENT': (6, 18, '#435368'), 'PLUMBING': (5, 13, '#42798d'),
    'CLEARANCE': (8, 9, '#8a9da4'), 'ANNO': (8, 13, '#526471'),
    'ELEV': (7, 18, '#293b44'),
}
R = lambda n: round(float(n), 6)
DIRECTIONS = {'S': 0, 'N': 180, 'E': 90, 'W': -90,
              'SW': 0, 'NW': -90, 'NE': 180, 'SE': 90}
FIXTURES = {'wc','bidet','basin','basinround','basinoval','tub','alcovetub','freetub','corner','wet','head'}
FURNITURE = {'counter','washer','storage','equipment','stool','stoolround','drain','clearance'}


def polygon(layout, points, layer='0', closed=False):
    layout.add_lwpolyline([(R(x), R(y)) for x, y in points], close=closed,
                          dxfattribs={'layer': layer})


def rect(layout, x, y, w, h, layer='0'):
    polygon(layout, [(x,y),(x+w,y),(x+w,y+h),(x,y+h)], layer, True)


def line(layout, p, q, layer='0'):
    layout.add_line(tuple(map(R,p)), tuple(map(R,q)), dxfattribs={'layer':layer})


def circle(layout, p, r, layer='0'):
    layout.add_circle(tuple(map(R,p)), R(r), dxfattribs={'layer':layer})


def rounded(layout, x, y, w, h, r, top=None):
    """Closed rounded outline with native tangent arcs (DXF bulges)."""
    r=min(r, w/2, h/2)
    u=min(top if top is not None else r, w/2, h-r)
    bulge=0.4142135624
    points=[(x+r,y,0),(x+w-r,y,bulge),(x+w,y+r,0),
            (x+w,y+h-u,bulge),(x+w-u,y+h,0),(x+u,y+h,bulge),
            (x,y+h-u,0),(x,y+r,bulge)]
    # At the limit of a capsule, adjacent tangent points coincide.
    final=[]
    for a,b,c in points:
        if final and hypot(final[-1][0]-a, final[-1][1]-b)<1e-7:
            final[-1]=(a,b,c)
        else:
            final.append((a,b,c))
    layout.add_lwpolyline(final,format='xyb',close=True)


def drain(layout, x, y, s):
    rect(layout,x-s/2,y-s/2,s,s)
    circle(layout,(x,y),s*.37)
    for a in range(0,180,30):
        dx,dy=s*.30*cos(radians(a)),s*.30*sin(radians(a))
        line(layout,(x-dx,y-dy),(x+dx,y+dy))


def dashed(layout, p, q, layer, length=.04):
    dx,dy=q[0]-p[0],q[1]-p[1]
    n=max(1,round(hypot(dx,dy)/(length*1.65)))
    for i in range(n):
        a,b=i/n,(i+.62)/n
        line(layout,(p[0]+a*dx,p[1]+a*dy),(p[0]+b*dx,p[1]+b*dy),layer)


def fixture(layout, kind, w, h, extra):
    s=min(w,h)
    if kind in ('wc','bidet'):
        tank=h*(.18 if kind=='wc' else .12)
        rounded(layout,.015*w,0,.97*w,tank,.035*s)
        rounded(layout,.025*w,tank,.95*w,h-tank,.06*s,top=.44*s)
        if kind=='bidet':
            circle(layout,(w/2,h*.43),.04*s)
            line(layout,(w/2,tank*.8),(w/2,h*.28))
    elif kind in ('basin','basinoval','basinround'):
        if kind=='basin':
            rounded(layout,0,0,w,h,s*.10)
            rounded(layout,.06*w,.15*h,.88*w,.77*h,.10*s)
        else:
            layout.add_ellipse((w/2,h/2),(w/2,0),ratio=h/w) if w>=h else layout.add_ellipse((w/2,h/2),(0,h/2),ratio=w/h)
        circle(layout,(w/2,h*.52),s*.034)
        rounded(layout,w*.477,h*.015,w*.046,h*.25,s*.018)
    elif kind=='alcovetub':
        rect(layout,0,0,w,h)
        # Recessed tub with one straight head and a rounded foot as shown on sheet 08.
        def rim(x,y,length,depth):
            r=depth/2
            pts=[(x,y),(x+length-r,y)]
            pts.extend((x+length-r+r*cos(a*pi/24),y+r+r*sin(a*pi/24)) for a in range(-12,13))
            pts.append((x,y+depth))
            polygon(layout,pts,closed=True)
        rim(w*.021,h*.045,w*.95,h*.91)
        rim(w*.09,h*.18,w*.81,h*.64)
        circle(layout,(w*.19,h*.5),s*.035)
    elif kind in ('tub','freetub'):
        if kind=='tub':
            rect(layout,0,0,w,h)
            rounded(layout,w*.045,h*.075,w*.91,h*.85,s*.17)
            rounded(layout,w*.08,h*.15,w*.84,h*.70,s*.13)
            circle(layout,(w*.15,h/2),s*.032)
        else:
            rounded(layout,0,0,w,h,s*.485)
            rounded(layout,s*.027,s*.027,w-.054*s,h-.054*s,s*.46)
            circle(layout,(w/2,h/2),s*.023)
            line(layout,(w*.86,h*.81),(w*.94,h*.97))
    elif kind=='corner':
        # Shower quadrant against the two local axes, opening to the room.
        for inset in (0,.028*s):
            x,y=inset,inset
            pts=[(x,y),(w-inset,y),(w-inset,h*.12)]
            pts += [(w*.12+(w*.88-inset)*cos(i*pi/32),h*.12+(h*.88-inset)*sin(i*pi/32)) for i in range(1,17)]
            pts += [(x,h-inset)]
            polygon(layout,pts,closed=True)
        drain(layout,w*.23,h*.23,s*.09)
    elif kind=='wet':
        dx,dy=extra
        drain(layout,dx,dy,min(.17,s*.24))
        line(layout,(w*.5,0),(w*.5,min(.07,h*.2)))
        line(layout,(w*.5-min(.055,w*.13),.025),(w*.5+min(.055,w*.13),.025))
    elif kind=='head':
        line(layout,(w/2,0),(w/2,h*.68))
        rounded(layout,.07*w,h*.49,w*.86,h*.5,s*.08)
        circle(layout,(w/2,h*.72),s*.11)
    elif kind=='counter':
        rect(layout,0,0,w,h)
    elif kind in ('stool','stoolround'):
        if kind=='stoolround': circle(layout,(w/2,h/2),s/2)
        else: rounded(layout,0,0,w,h,s*.10)
    elif kind=='storage':
        count=int(extra[0])
        rect(layout,0,0,w,h)
        for i in range(count):
            if w>=h: x,y,cw,ch=i*w/count,0,w/count,h
            else: x,y,cw,ch=0,i*h/count,w,h/count
            if i: line(layout,(x,y),(x,y+ch) if w>=h else (x+cw,y))
            line(layout,(x,y),(x+cw,y+ch))
            line(layout,(x+cw,y),(x,y+ch))
    elif kind in ('washer','equipment'):
        rect(layout,0,0,w,h)
        if kind=='washer':
            circle(layout,(w*.5,h*.48),s*.29)
            circle(layout,(w*.5,h*.48),s*.22)
            line(layout,(.03*w,.88*h),(.97*w,.88*h))
        else:
            polygon(layout,[(w*.2,h*.55),(w*.51,h*.6),(w*.55,h*.3),(w*.80,h*.35)])
    elif kind=='drain': drain(layout,w*.5,h*.5,s)
    elif kind=='clearance':
        pts=[(0,0),(w,0),(w,h),(0,h)]
        for a,b in zip(pts,pts[1:]+pts[:1]): dashed(layout,a,b,'0')
    else: raise ValueError(kind)


def wall_loops(rectangles):
    """Union axis-aligned wall strips and omit coincident corner or jamb edges."""
    if not rectangles: return []
    xs=sorted({v for x,y,u,t in rectangles for v in (x,u)})
    ys=sorted({v for x,y,u,t in rectangles for v in (y,t)})
    cells=set()
    for x,y,u,t in rectangles:
        for i in range(xs.index(x),xs.index(u)):
            for j in range(ys.index(y),ys.index(t)): cells.add((i,j))
    edges=defaultdict(set)
    for i,j in cells:
        corners=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
        for n,adj in enumerate(((i,j-1),(i+1,j),(i,j+1),(i-1,j))):
            if adj not in cells: edges[corners[n]].add(corners[(n+1)%4])
    loops=[]
    while edges:
        start=min(edges); p=start; loop=[]
        while True:
            loop.append(p); q=min(edges[p]); edges[p].remove(q)
            if not edges[p]: del edges[p]
            p=q
            if p==start: break
        pts=[]
        for i,(x,y) in enumerate(loop):
            a,b=loop[i-1],loop[(i+1)%len(loop)]
            if a[0]!=b[0] and a[1]!=b[1]: pts.append((xs[x],ys[y]))
        if len(pts)>=3: loops.append(pts)
    return loops


class Drawing:
    def __init__(self, kind, args):
        self.kind=kind
        self.code=args[0].upper()
        self.w,self.h=[float(k)/1000 for k in args[1:3]]
        self.inner=tuple(map(float,args[3:7]))
        self.outer=tuple(map(float,args[7:11]))
        self.cal=self.inner
        self.doc=ezdxf.new('R2010',units=6)
        for layer,(aci,weight,_) in STYLES.items():
            self.doc.layers.new('A-'+layer,dxfattribs={'color':aci,'lineweight':weight})
        self.space=self.doc.modelspace()
        self.target=self.space
        self.gaps=defaultdict(list)
        self.rects=[]
        self.note=''
        self.counts=defaultdict(int)

    def p(self,x,y):
        l,t,r,b=self.cal
        return R((x-l)*self.w/(r-l)), R((b-y)*self.h/(b-t))

    def coords(self,nums):
        return [self.p(x,y) for x,y in zip(nums[::2],nums[1::2])]

    def add_rect(self,x,y,u,v):
        if x!=u and y!=v: self.rects.append((min(x,u),min(y,v),max(x,u),max(y,v)))

    def borders(self):
        l,t,r,b=self.inner
        L,T,U,B=self.outer
        # Extend side strips to exterior corners except at intentionally open sides.
        for side in 'NWSE':
            horizontal=side in 'NS'
            lo,hi=(L,U) if horizontal else (t,b)
            last=lo
            for start,stop in sorted(self.gaps[side])+[(hi,hi)]:
                end=min(hi,start)
                if end>last:
                    if side=='N': self.add_rect(last,T,end,t)
                    if side=='S': self.add_rect(last,b,end,B)
                    if side=='W': self.add_rect(L,last,l,end)
                    if side=='E': self.add_rect(r,last,U,end)
                last=max(last,stop)

    def insert(self,name,layer,position,angle,build):
        if name not in self.doc.blocks:
            build(self.doc.blocks.new(name=name))
        self.space.add_blockref(name,position,dxfattribs={'layer':'A-'+layer,'rotation':R(angle)})

    def add_fixture(self,kind,nums,direction='S'):
        x,y,u,v=nums[:4]
        p,q=self.p(x,y),self.p(u,v)
        width,depth=abs(q[0]-p[0]),abs(q[1]-p[1])
        angle=DIRECTIONS[direction]
        if angle%180: width,depth=depth,width
        cx,cy=(p[0]+q[0])/2,(p[1]+q[1])/2
        self.placed_fixture(kind,cx,cy,width,depth,angle,nums[4:])

    def placed_fixture(self,kind,cx,cy,w,h,angle,extra):
        w,h=round(w,3),round(h,3)
        c,s=cos(radians(angle)),sin(radians(angle))
        x,y=cx-(w*c-h*s)/2,cy-(w*s+h*c)/2
        if kind=='wet':
            fx,fy=self.p(*extra)
            extra=(round((fx-x)*c+(fy-y)*s,3),round(-(fx-x)*s+(fy-y)*c,3))
        name='BL_BATH_%s_%d_%d'%(kind.upper(),round(1000*w),round(1000*h))
        if extra: name+='_'+'_'.join(str(round(k*(1 if kind=='storage' else 1000))) for k in extra)
        layer='FIXTURES' if kind in FIXTURES else 'CASEWORK'
        if kind in ('wet','head','drain'): layer='PLUMBING'
        if kind in ('washer','equipment'): layer='EQUIPMENT'
        if kind=='clearance': layer='CLEARANCE'
        self.insert(name,layer,(x,y),angle,lambda block:fixture(block,kind,w,h,extra))
        self.counts[kind]+=1

    def leaf(self,hinge,end,angle,glazed=False,frame=.07):
        dx,dy=end[0]-hinge[0],end[1]-hinge[1]
        width=round(hypot(dx,dy),3); theta=degrees(atan2(dy,dx))
        kind='GLASSLEAF' if glazed else 'DOOR'
        name=f'BL_BATH_{kind}_{round(width*1000)}_{round(frame*1000)}_{angle:g}'
        def build(block):
            sign=1 if angle>=0 else -1
            r=max(.025,width-.026)
            a=radians(angle)
            def doorpoint(x,y): return (x*cos(a)-y*sin(a),x*sin(a)+y*cos(a))
            rect(block,0,-frame/2,.022,frame)
            rect(block,width-.022,-frame/2,.022,frame)
            polygon(block,[doorpoint(x,y) for x,y in ((.01,0),(r,0),(r,sign*.024),(.01,sign*.024))],closed=True)
            # A broken swing arc remains legible on all supported CAD renderers.
            count=max(4,round(abs(angle)/7))
            for i in range(count):
                start,stop=sorted((angle*i/count,angle*(i+.65)/count))
                block.add_arc((0,0),r,start%360,stop%360)
        self.insert(name,'GLASS' if glazed else 'DOORS',hinge,theta,build)

    def slider(self,p,q,mode='R',frame=.075,window=False):
        dx,dy=q[0]-p[0],q[1]-p[1]; w=round(hypot(dx,dy),3)
        kind='WINDOW' if window else 'SLIDER'
        name=f'BL_BATH_{kind}_{round(w*1000)}_{round(frame*1000)}_{mode}'
        def build(block):
            if window:
                rect(block,0,-frame/2,w,frame)
                for y in (-.012,.012): line(block,(0,y),(w,y))
                rect(block,0,-frame/2,.022,frame)
                rect(block,w-.022,-frame/2,.022,frame)
            else:
                rect(block,0,-frame/2,.02,frame)
                rect(block,w-.02,-frame/2,.02,frame)
                for y in (-.012,.012): dashed(block,(0,y),(w,y),'0')
                if mode=='LR':
                    rect(block,-w/2,-.04,w/2,.028)
                    rect(block,w,-.04,w/2,.028)
                else: rect(block,(-w if mode=='L' else w),-.04,w,.028)
        self.insert(name,'WINDOWS' if window else 'DOORS',p,degrees(atan2(dy,dx)),build)

    def side(self,cmd,side,start,stop,options):
        l,t,r,b=self.inner
        L,T,U,B=self.outer
        horizontal=side in 'NS'
        wall={'N':(T,t),'S':(b,B),'W':(L,l),'E':(r,U)}[side]
        v=sum(wall)/2
        frame=abs((self.p(0,wall[0])[1]-self.p(0,wall[1])[1]) if horizontal else (self.p(wall[0],0)[0]-self.p(wall[1],0)[0]))
        edge={'N':t,'S':b,'W':l,'E':r}[side]
        if cmd in ('door','openingAngle'): v=edge
        p,q=[self.p(i,v) if horizontal else self.p(v,i) for i in (start,stop)]
        self.gaps[side].append(tuple(sorted((start,stop))))
        if cmd in ('door','openingAngle'): self.leaf(p,q,float(options[0]),frame=frame)
        if cmd=='window': self.slider(p,q,frame=frame,window=True)
        if cmd in ('slide','doubleslide'): self.slider(p,q,options[0] if options else 'LR',frame)

    def read(self,cmd,args):
        if cmd=='scale': self.cal=tuple(map(float,args)); return
        if cmd=='note': self.note=' '.join(args); return
        if cmd in ('open','window','door','openingAngle','slide','doubleslide'):
            self.side(cmd,args[0],float(args[1]),float(args[2]),args[3:]); return
        if cmd in FIXTURES:
            self.add_fixture(cmd,list(map(float,args[1:])),args[0]); return
        if cmd in FURNITURE:
            if args[0] in DIRECTIONS: args=args[1:]
            self.add_fixture(cmd,list(map(float,args))); return
        if cmd in ('wcangle','freeangle'):
            x,y,w,h,angle=map(float,args)
            cx,cy=self.p(x,y)
            if cmd=='wcangle':
                # Drawing point is the middle of the back edge, not the bowl centre.
                cx-=h/2*sin(radians(angle)); cy+=h/2*cos(radians(angle))
            self.placed_fixture('wc' if cmd=='wcangle' else 'freetub',cx,cy,w,h,angle,()); return
        if cmd=='group':
            self.group_name='BL_'+self.code+'_'+args[0]
            self.target=self.doc.blocks.new(name=self.group_name)
            return
        if cmd=='end':
            self.target=self.space
            block=self.doc.blocks.get(self.group_name)
            bounds=bbox.extents(block)
            origin=bounds.extmin.replace(z=0)
            for entity in block: entity.translate(-origin.x,-origin.y,0)
            self.space.add_blockref(self.group_name,origin,dxfattribs={'layer':'A-ELEV'})
            return
        if cmd in ('point','fitting','supply'):
            p=self.p(float(args[0]),float(args[1]))
            suffix=args[2] if cmd=='supply' else ''
            def build(block):
                rad=.032 if cmd=='supply' else (.04 if cmd=='point' else .071)
                circle(block,(0,0),rad)
                if cmd=='fitting': circle(block,(0,0),rad*.64)
                for a,b in [((-rad*1.4,0),(rad*1.4,0)),((0,-rad*1.4),(0,rad*1.4))]: line(block,a,b)
                if suffix: block.add_text(suffix,height=.035,dxfattribs={'insert':(rad*1.4,rad)})
            self.insert('BL_BATH_'+cmd.upper()+suffix,'PLUMBING',p,0,build); return
        if cmd=='height':
            x,base,top=map(float,args[:3])
            p,q=self.p(x,base),self.p(x,top)
            line(self.space,p,q,'A-ANNO')
            for xx,yy in (p,q): line(self.space,(xx-.025,yy-.018),(xx+.025,yy+.018),'A-ANNO')
            self.space.add_text(args[3],height=.055,dxfattribs={'rotation':90,'insert':(p[0]-.015,(p[1]+q[1])/2),'layer':'A-ANNO'})
            return
        if cmd=='chamfer':
            direction=args[0]
            x,y,u,v=map(float,args[1:])
            corner=(u,y) if direction=='NE' else (x,v)
            pts=self.coords([x,y,u,v,*corner])
            polygon(self.space,pts,'A-WALLS',True); return
        nums=list(map(float,args))
        if cmd=='wall': self.add_rect(*nums); return
        if cmd=='leaf': self.leaf(*self.coords(nums[:4]),nums[4],glazed=True); return
        if cmd=='slider':
            p,q=self.coords(nums)
            # Surface-mounted leaf drawn where shown, including panels covering a fixed return.
            self.strip(p,q,'SLIDINGPANEL','DOORS',.034); return
        if cmd=='circle':
            p=self.p(*nums[:2]); radius=abs(self.p(nums[0]+nums[2],nums[1])[0]-p[0])
            circle(self.target,p,radius,'0' if self.target is not self.space else 'A-ELEV'); return
        pts=self.coords(nums)
        if cmd in ('screen','rail'):
            self.strip(*pts,'SCREEN' if cmd=='screen' else 'RAIL','GLASS' if cmd=='screen' else 'FIXTURES',.025 if cmd=='screen' else .035); return
        if cmd=='curve':
            a,b,c,d=pts
            pts=[tuple((1-t)**3*a[j]+3*t*(1-t)**2*b[j]+3*t*t*(1-t)*c[j]+t**3*d[j] for j in (0,1)) for t in (k/16 for k in range(17))]
        elif cmd not in ('line','glass','casepoly','diagonalcase'): raise ValueError(cmd)
        layer='A-GLASS' if cmd=='glass' else ('A-CASEWORK' if cmd in ('casepoly','diagonalcase') else 'A-ELEV')
        polygon(self.target,pts,'0' if self.target is not self.space else layer,cmd in ('casepoly','diagonalcase'))

    def strip(self,p,q,kind,layer,t):
        dx,dy=q[0]-p[0],q[1]-p[1]; w=round(hypot(dx,dy),3)
        def build(block):
            rect(block,0,-t/2,w,t)
            if kind=='SCREEN': rect(block,w*.4,t/2,w*.22,t)
        self.insert(f'BL_BATH_{kind}_{round(w*1000)}',layer,p,degrees(atan2(dy,dx)),build)

    def finish(self):
        if self.kind=='plan': self.borders()
        for loop in wall_loops(self.rects):
            polygon(self.space,[self.p(*p) for p in loop],'A-WALLS',True)
        key='bath-'+self.code.lower()
        self.doc.set_modelspace_vport(height=max(self.h,self.w)*1.35,center=(self.w/2,self.h/2))
        dxf=OUT/(key+'.dxf'); self.doc.saveas(dxf,fmt='asc')
        svg=preview(self.space); (OUT/(key+'.svg')).write_text(svg,encoding='utf8')
        return dict(id=key,sheet=self.code,w=self.w,d=self.h,
                    drawingType='floor-plan' if self.kind=='plan' else 'elevation',
                    fixtures=dict(self.counts),entities=len(self.space),
                    **({'note':self.note} if self.note else {}))


def preview(space):
    bounds=bbox.extents(space)
    lo,hi=bounds.extmin,bounds.extmax
    span=max(hi.x-lo.x,hi.y-lo.y); pad=span*.043
    body=[]; walls=[]
    for entity in space:
        layer=entity.dxf.layer.removeprefix('A-')
        elements=entity.virtual_entities() if entity.dxftype()=='INSERT' else (entity,)
        paths=[]
        for shape in elements:
            if shape.dxftype()=='TEXT':
                p=shape.dxf.insert
                body.append(f'<text x="{p.x:.4f}" y="{-p.y:.4f}" font-size="{shape.dxf.height:.3f}" transform="rotate({-shape.dxf.rotation:g} {p.x:.4f} {-p.y:.4f})" fill="#434c53" font-family="sans-serif">{escape(shape.dxf.text)}</text>')
                continue
            path=make_path(shape)
            pts=list(path.flattening(distance=.003,segments=4))
            if len(pts)<2: continue
            coords=' '.join(f'{p.x:.3f},{-p.y:.3f}' for p in pts)
            paths.append('M'+coords+('Z' if path.is_closed else ''))
        if layer=='WALLS': walls.extend(paths)
        elif paths:
            weight=span*(.0035 if layer in ('FIXTURES','ELEV') else .0027)
            body.append(f'<path d="{" ".join(paths)}" fill="none" stroke="{STYLES[layer][2]}" stroke-width="{weight:.4f}"/>')
    x,y,w,h=lo.x-pad,-hi.y-pad,hi.x-lo.x+2*pad,hi.y-lo.y+2*pad
    wall=f'<path d="{" ".join(walls)}" fill="#aec2cc" fill-rule="evenodd" stroke="#273e4b" stroke-width="{span*.0042:.4f}"/>' if walls else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:.4f} {y:.4f} {w:.4f} {h:.4f}" stroke-linecap="round" stroke-linejoin="round">'
            f'<rect x="{x:.4f}" y="{y:.4f}" width="{w:.4f}" height="{h:.4f}" fill="#f8fbfc"/>{wall}'+''.join(body)+'</svg>')


# Earlier six catalogue entries were interpretations of these same references.
# Keep their DXF URLs and Git history, and use a single visible card per original.
SUPERSEDED={'ref-bath-linear-220x140','ref-bath-tub-shower-260x250',
            'ref-bath-dual-480x200','ref-bath-suite-432x250',
            'ref-bath-toilette-150x120','ref-bath-toilette-160x120'}


def catalogue_entry(row):
    f=row['fixtures']
    size=f"{row['w']:g} × {row['d']:g}"
    code=row['sheet']
    tags=['residencial residential lámina sheet']
    if f.get('wc'): tags.append('inodoro wc toilet')
    if f.get('bidet'): tags.append('bidé bidet')
    basin=sum(f.get(k,0) for k in ('basin','basinoval','basinround'))
    tub=f.get('tub',0)+f.get('alcovetub',0)+f.get('freetub',0)
    shower=f.get('wet',0)+f.get('head',0)+f.get('corner',0)
    if basin: tags.append('lavatorio lavabo bacha basin sink')
    if basin>1: tags.append('doble bacha doble lavatorio double basin')
    if tub: tags.append('bañera bañadera bathtub tub')
    if shower: tags.append('ducha shower')
    if f.get('washer'): tags.append('lavarropas lavadora washer')
    if row['drawingType']=='elevation':
        es,en=('Alzado de instalaciones','Plumbing elevation') if code=='03V' else ('Vista frontal de baño','Bathroom front elevation')
        tags.append('alzado vista frente frente elevation')
    elif tub and shower: es,en='Bañera y ducha','Tub and shower'
    elif tub: es,en='Con bañera','With bathtub'
    elif shower: es,en='Con ducha','With shower'
    else: es,en='Toilette','Powder room'
    if row['drawingType']=='floor-plan' and not tub and not shower: tags.append('toilette powder room')
    if row['w']*row['d']<4.5: tags.append('compacto compact')
    return {**row,'category':'bathroom','es':f'Baño {code} · {es} · {size.replace(".",",")} m',
            'en':f'Bathroom {code} · {en} · {size} m','tags':' '.join(tags),
            **({'area':round(row['w']*row['d'],3)} if row['drawingType']=='floor-plan' else {})}


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    rows=[]; drawing=None
    for i,raw in enumerate((HERE/'tracings.txt').read_text(encoding='utf8').splitlines(),1):
        parts=raw.split()
        if not parts or parts[0].startswith('#'): continue
        try:
            if parts[0] in ('plan','elevation'):
                if drawing: rows.append(catalogue_entry(drawing.finish()))
                drawing=Drawing(parts[0],parts[1:])
            else: drawing.read(parts[0],parts[1:])
        except Exception as e: raise ValueError(f'Tracing line {i}: {raw}') from e
    rows.append(catalogue_entry(drawing.finish()))
    index=OUT.parent/'index.json'
    cat=json.loads(index.read_text(encoding='utf8'))
    cat['items']=rows+[x for x in cat['items'] if not x.get('sheet') and x['id'] not in SUPERSEDED]
    index.write_text(json.dumps(cat,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    with ZipFile(OUT/'banos-14-laminas-dxf.zip','w') as z:
        for row in rows:
            name=row['id']+'.dxf'
            info=ZipInfo(name,(2026,11,28,0,0,0))
            z.writestr(info,(OUT/name).read_bytes(),compress_type=ZIP_DEFLATED)
    print(len(rows),'drawings,',sum(x['entities'] for x in rows),'top-level entities')


if __name__=='__main__': main()
