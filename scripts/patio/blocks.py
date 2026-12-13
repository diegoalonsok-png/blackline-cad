"""Generate a native metre-based BLOCK / INSERT and a plan thumbnail per Patio GLB."""
from math import cos, sin, pi, tau, sqrt
import json
import ezdxf
from ezdxf import bbox
from collection import OUT, ITEMS


def rounded(x,y,w,d,r):
    r=min(w/2,d/2,r)
    if r==0: return [(x,y),(x+w,y),(x+w,y+d),(x,y+d)]
    return [(x+cx+r*cos((j+i/5)*pi/2),y+cy+r*sin((j+i/5)*pi/2))
            for j,(cx,cy) in enumerate([(w-r,d-r),(r,d-r),(r,r),(w-r,r)])
            for i in range(6)]


def plan(block,code,w,d):
    """Developed plan symbol. Hidden fittings are indicated with lighter linework."""
    parts=[]
    def pt(u,v):
        return (round(w/2+u,6),round(d/2+v,6))
    def attr(lw): return {'layer':'0','lineweight':lw,'color':0}
    def poly(pts,lw=13,closed=False):
        points=[pt(*v) for v in pts]
        block.add_lwpolyline(points,close=closed,dxfattribs=attr(lw))
        parts.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in points+points[:int(closed)])+f'" stroke-width="{lw}"/>')
    def rect(x,y,a,b,r=0,lw=13):
        poly(rounded(x-a/2,y-b/2,a,b,r),lw,True)
    def circ(r,lw=13,x=0,y=0):
        u,v=pt(x,y)
        block.add_circle((u,v),r,dxfattribs=attr(lw))
        parts.append(f'<circle cx="{u}" cy="{v}" r="{r}" stroke-width="{lw}"/>')
    def radial(n,r1,r2):
        for j in range(n):
            a=j*tau/n
            poly([(r*cos(a),r*sin(a)) for r in (r1,r2)],9)
    if code=='pergola':
        xs=[(i-9)*.19 for i in range(19)]
        for x in xs: rect(x,0,.075,3)
        for y in [-1.30,1.30]:
            for x1,x2 in zip([-1.8]+[x+.0375 for x in xs],[x-.0375 for x in xs]+[1.8]):
                for h in [-.07,.07]:poly([(x1,y+h),(x2,y+h)],9)
            for x in [-1.8,1.8]:poly([(x,y-.07),(x,y+.07)])
            for x in [-1.57,1.57]:rect(x,y,.14,.14,lw=25)
    elif code=='hongo':
        for r,lw in [(.19,25),(.178,9),(.115,9),(.034,13)]:circ(r,lw)
        radial(4,.034,.115)
    elif code=='banco':
        for i in range(6):rect(0,-.26+.09*i,w,.08,.008)
        rect(0,.259,1.80,.082,.007,18)
        for x in [-.66,.66]:rect(x,0,.055,.56,lw=9)
    elif code=='aro':
        circ(.45,25);circ(.404);circ(.088,18);circ(.062,9)
        radial(3,.062,.426)
    elif code=='macetero':
        rect(0,0,1.5,.48,.005,25);rect(0,-.033,1.414,.327,.01)
        rect(0,.146,1.44,.029)
        for x in [-.682,.682]:rect(x,.186,.045,.045)
        for i in range(19):poly([(-.66+i*.068,-.18),(-.55+i*.068,.11)],9)
    elif code=='reposera':
        for x in [-.33,.33]:rect(x,0,.06,1.96,.01)
        for y,h in [(-.363,1.204),(.547,.713)]:
            rect(0,y,.625,h,.038,18);rect(0,y,.582,h-.048,.027,9)
        for x in [-.33,.33]:circ(.019,13,x,.29)
    elif code=='baliza':
        circ(.09,25);circ(.073);circ(.065,9);radial(20,.065,.073)
    elif code=='mesa':
        circ(.6,25);circ(.57)
        for i in range(-6,7):
            for y in [i*.091-.043,i*.091+.043]:
                half=sqrt(.57**2-y*y) if abs(y)<.57 else 0
                if half:poly([(-half,y),(half,y)],9)
    elif code=='taburete':
        circ(.22,25);circ(.207);circ(.15,9);circ(.118,9)
        for a in [0,pi/2,pi,3*pi/2]:circ(.013,13,.18*cos(a),.18*sin(a))
    elif code=='aplique':
        rect(0,.1255,.24,.029,.003,18)
        rect(0,.091,.027,.04)
        circ(.12,18,0,-.02);circ(.056,9,0,-.02)
    elif code=='parasol':
        poly([(1.4*cos(i*pi/4),1.4*sin(i*pi/4)) for i in range(8)],25,True)
        radial(8,.045,1.4);circ(.045,18);circ(.32,9)
    elif code=='lineal':
        rect(0,0,1.5,.08,.009,18);rect(0,0,.90,.068,.005,9)
        for x in [-.414,.414]:circ(.016,13,x,0)
    elif code=='sillon':
        for x in [-.385,.385]:rect(x,0,.07,.82,.013,18)
        rect(0,-.1,.70,.62,.046);rect(0,-.1,.64,.56,.039,9)
        rect(0,.294,.70,.23,.05,18);rect(0,.294,.65,.177,.04,9)
    elif code=='brasero':
        for r,lw in [(.45,25),(.429,13),(.36,9),(.223,13),(.2,9)]:circ(r,lw)
    elif code=='tripode':
        circ(.28,25);circ(.211);circ(.064,9);radial(3,.064,.242)
        for a in [0,tau/3,2*tau/3]:circ(.018,13,.257*cos(a),.257*sin(a))
    elif code=='auxiliar':
        circ(.26,25);circ(.249);circ(.208,9);circ(.132,9)
    else: raise ValueError(code)
    k=max(w,d)
    lines=''.join(parts)
    for lw in [25,18,13,9]:
        lines=lines.replace(f'stroke-width="{lw}"',f'stroke-width="{k*lw/2460:.6f}"')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{round(w/k*900+140)}" height="{round(d/k*900+140)}" '
            f'viewBox="{-k*.076} {-k*.076} {w+k*.152} {d+k*.152}"><g fill="none" stroke="#1b2c38" '
            f'stroke-linejoin="round" stroke-linecap="round" transform="translate(0 {d}) scale(1 -1)">{lines}</g></svg>\n')


if __name__=='__main__':
    rows=[]
    for code,name,en,cat,w,d,h,tags in ITEMS:
        doc=ezdxf.new('R2010',units=6)
        doc.header['$MEASUREMENT']=1
        key='BL_PATIO_'+code.upper()
        block=doc.blocks.new(key)
        svg=plan(block,code,w,d)
        ref=doc.modelspace().add_blockref(key,(0,0))
        size=bbox.extents([ref]).size
        assert abs(size.x-w)<.0001 and abs(size.y-d)<.0001, (code,size)
        doc.saveas(OUT/(code+'.dxf'))
        audit=ezdxf.readfile(OUT/(code+'.dxf')).audit()
        assert not audit.errors and not audit.fixes,code
        (OUT/(code+'.svg')).write_text(svg)
        rows.append(dict(code=code,name=name,en=en,cat=cat,w=w,d=d,h=h,tags=tags))
        for ext in ['glb','webp']: assert (OUT/(code+'.'+ext)).stat().st_size>512
    (OUT/'blocks.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
