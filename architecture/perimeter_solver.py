"""Generate editable residential concept plans inside a selected simple CAD polygon.
Metres, no external service, no full-house catalogue insertion. Orthogonal room
packing around a straight circulation spine; not an exact polygon subdivision.
"""
import math
import random
import re
import unicodedata
from functools import lru_cache
try:
    from architecture_solver import CATALOG, DEFAULTS, arrange
except ImportError:
    from solver import CATALOG, DEFAULTS, arrange

EPS=1e-7
T=.15
# clear minimum width, minimum depth, preferred maximum depth
SIZES={"bedroom":(3.2,3.3,4.5),"bathroom":(2.2,2.4,2.8),
       "kitchen":(3.0,3.0,4.0),"living":(3.8,4.0,5.5)}
NAMES={"bedroom":"Dormitorio","bathroom":"Baño","kitchen":"Cocina",
       "living":"Living-comedor","circulation":"Circulación"}

def cross(a,b,c):
    return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])

def on(a,b,p):
    return abs(cross(a,b,p))<EPS and all(min(a[i],b[i])-EPS<=p[i]<=max(a[i],b[i])+EPS for i in (0,1))

def intersects(a,b,c,d):
    u,v,w,z=cross(a,b,c),cross(a,b,d),cross(c,d,a),cross(c,d,b)
    return (u*v<0 and w*z<0) or on(a,b,c) or on(a,b,d) or on(c,d,a) or on(c,d,b)

def polygon(raw):
    if not isinstance(raw,list) or not 3<=len(raw)<=65:
        raise ValueError("Seleccioná un perímetro cerrado de 3 a 64 vértices rectos.")
    if any(not isinstance(p,(list,tuple)) or len(p)!=2 or any(type(v) not in (float,int) or not math.isfinite(v) or abs(v)>10000 for v in p) for p in raw):
        raise ValueError("Coordenadas inválidas.")
    pts=[tuple(map(float,p)) for p in raw]
    if math.dist(pts[0],pts[-1])<EPS: pts.pop()
    if not 3<=len(pts)<=64: raise ValueError("Perímetro inválido.")
    edges=list(zip(pts,pts[1:]+pts[:1]))
    for i,(a,b) in enumerate(edges):
        if math.dist(a,b)<EPS: raise ValueError("Arista nula.")
        c=pts[(i+2)%len(pts)]
        if on(a,b,c) or on(b,c,a): raise ValueError("Aristas superpuestas.")
        for j,(c,d) in enumerate(edges):
            if j>i+1 and not (i==0 and j==len(edges)-1) and intersects(a,b,c,d):
                raise ValueError("El perímetro se autointerseca.")
    area=abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in edges))/2
    if area<EPS: raise ValueError("Perímetro sin superficie.")
    return pts,edges,area

def inside(p,pts,edges):
    if any(on(a,b,p) for a,b in edges): return True
    x,y=p
    return sum((a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0] for a,b in edges)%2==1

def edge_inside_rect(a,b,r):
    # Open interior: boundary contact is allowed, crossing an indentation is not.
    x,y,w,h=r
    lo,hi=0.,1.
    for k,m,M in ((0,x+EPS,x+w-EPS),(1,y+EPS,y+h-EPS)):
        v=b[k]-a[k]
        if abs(v)<EPS:
            if not m<a[k]<M: return False
        else:
            t,u=sorted(((m-a[k])/v,(M-a[k])/v))
            lo,hi=max(lo,t),min(hi,u)
            if lo>=hi: return False
    return lo<hi

def rect_fits(r,pts,edges):
    x,y,w,h=r
    return all(inside(p,pts,edges) for p in ((x,y),(x+w,y),(x+w,y+h),(x,y+h))) and not any(edge_inside_rect(a,b,r) for a,b in edges)

def parse_program(raw):
    s="".join(c for c in unicodedata.normalize("NFD",raw.lower()) if unicodedata.category(c)!="Mn")
    s=re.sub(r"^(?:arqplanta|generar planta en (?:el )?perimetro|generate plan inside boundary)\s*[:,-]?\s*","",s).strip()
    # Keep this prototype explicit; don't silently drop a requested suite, level, garage, etc.
    words=dict(zip(("un","una","dos","tres","cuatro","cinco","seis","one","two","three","four","five","six"),(1,1,2,3,4,5,6,1,2,3,4,5,6)))
    patterns={"bedroom":r"(?:dormitorios?|habitacion(?:es)?|bedrooms?)",
              "bathroom":r"(?:banos?|bathrooms?)",
              "kitchen":r"(?:cocinas?|kitchens?)",
              "living":r"(?:living(?:-comedor)?|estar(?:-comedor)?|living room|comedor)"}
    counts={}
    for kind,pat in patterns.items():
        m=list(re.finditer(r"\b(?:(\d+|"+'|'.join(words)+r")\s+)?"+pat+r"\b",s))
        if len(m)>1 and kind!="living": raise ValueError("Indicá una sola cantidad por tipo de ambiente.")
        counts[kind]=sum(int(x[1]) if x[1] and x[1].isdigit() else words.get(x[1],1) for x in m)
        s=re.sub(r"\b(?:(\d+|"+'|'.join(words)+r")\s+)?"+pat+r"\b"," ",s)
    s=re.sub(r"\b(?:y|and|con|with|de|una|un|casa|vivienda|planta|house)\b|[,+;:\s]","",s)
    if s or not 1<=counts["bedroom"]<=6 or not 1<=counts["bathroom"]<=4 or counts["kitchen"]!=1 or counts["living"]!=1:
        raise ValueError("Programa inicial: 1–6 dormitorios, 1–4 baños, una cocina y un living-comedor. No se admiten aún otras exigencias.")
    return counts

def pack(pts,edges,counts):
    xs=[p[0] for p in pts];ys=[p[1] for p in pts]
    x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys)
    if x1-x0>50 or y1-y0>50: raise ValueError("Perímetro superior a 50 m por eje.")
    gap=1.2+T
    # Centreline boxes include half of every surrounding wall.
    @lru_cache(maxsize=60000)
    def fits(x,y,w,h):
        return rect_fits((x-T/2,y-T/2,w+T,h+T),pts,edges)
    def axis(values,lo,hi,step):
        return sorted(set(round(v,6) for v in [lo,hi,*values,*[lo+i*step for i in range(int(max(0,hi-lo)/step)+1)]] if lo-EPS<=v<=hi+EPS))
    if x1-x0<4 or y1-y0<4:return []
    # Include polygon vertices to find the connecting wing of an L/U/C.
    starts=axis([v+T/2 for v in xs],x0+T/2,x1-T/2,.5)
    ends=axis([v-T/2 for v in xs],x0+T/2,x1-T/2,.5)
    rows=axis([v+T/2 for v in ys]+[v-T/2-gap for v in ys],y0+T/2,y1-T/2-gap,.5)
    corridors=[]
    for y in rows:
        # Retain two longest feasible spans for each row.
        spans=[]
        for l in starts:
            for r in reversed(ends):
                if r-l<3.5:break
                if fits(l,y,round(r-l,6),gap):
                    spans.append((r-l,l,y));break
        corridors.extend(sorted(spans,reverse=True)[:2])
    corridors.sort(reverse=True)
    program=[k for k,n in counts.items() for _ in range(n)]
    rng=random.Random(19)
    orders=[sorted(program,key=lambda k:SIZES[k][0],reverse=True),sorted(program,key=lambda k:SIZES[k][0])]
    for _ in range(8):
        p=program[:];rng.shuffle(p);orders.append(p)
    proposals=[]
    for length,l,y in corridors[:48]:
        r=l+length
        for order in orders:
            placed=[]; cursors=[l,l]; depths=[0.,0.]
            for kind in order:
                w,dmin,dmax=SIZES[kind];w+=T
                choices=[]
                for side in (0,1):
                    for x in [cursors[side]+i*.25 for i in range(max(0,int((r-cursors[side]-w+EPS)/.25)+1))]:
                        for d in sorted({dmin+T,dmax+T,*[dmin+T+i*.25 for i in range(int((dmax-dmin)/.25)+1)]},reverse=True):
                            yy=y+gap if side==0 else y-d
                            if fits(round(x,6),round(yy,6),round(w,6),round(d,6)):
                                choices.append((x-cursors[side],depths[side],-d,side,x,yy,w,d));break
                        if choices and choices[-1][3]==side:break
                if not choices:break
                _,_,_,side,x,yy,w,d=min(choices)
                placed.append((kind,side,x,yy,w,d));cursors[side]=x+w;depths[side]+=w
            if len(placed)==len(program):
                # Trim unused end of the spine while retaining an entry at its left end.
                L=max(cursors)-l
                score=sum((a[4]-T)*(a[5]-T) for a in placed)-.12*L
                proposals.append((score,(l,y,L,gap),placed))
    return sorted(proposals,key=lambda p:p[0],reverse=True)[:12]

def build(corridor,placed,area,outline):
    plan={"schema":"blackline.architecture.v1","units":"m","strictHouseTopology":True,
          "walls":[],"openings":[],"blocks":[],"rooms":[],"connections":[],
          "virtualDimensions":[],"labels":[],"assumptions":["Anteproyecto ortogonal, circulación recta de 1,20 m; muros de 0,15 m. No certifica normativa."]}
    def q(v):return round(v,6)
    def pt(x,y):return (q(x),q(y))
    def room(id,kind,b):
        x,y,w,h=b
        plan["rooms"].append({"id":id,"kind":kind,"name":NAMES[kind],"clearBounds":[x+T/2,y+T/2,w-T,h-T]})
    room("hall","circulation",corridor)
    boxes=[corridor]+[p[2:] for p in placed]
    edges=[]
    for x,y,w,h in boxes:
        a,b,c,d=pt(x,y),pt(x+w,y),pt(x+w,y+h),pt(x,y+h)
        edges.extend([(a,b),(b,c),(d,c),(a,d)])
    nodes={p for e in edges for p in e}
    segments=set()
    for a,b in edges:
        k=0 if a[1]==b[1] else 1
        cuts=sorted((p for p in nodes if abs(cross(a,b,p))<EPS and a[k]-EPS<=p[k]<=b[k]+EPS),key=lambda p:p[k])
        segments.update((p,z) for p,z in zip(cuts,cuts[1:]) if math.dist(p,z)>EPS)
    hosts={}
    for i,(a,b) in enumerate(sorted(segments)):
        id="w"+str(i);hosts[(a,b)]=id
        plan["walls"].append({"id":id,"a":list(a),"b":list(b),"thickness":T,"layer":"WALLS","join":"native"})
    def opening(a,b,kind,width):
        a,b=sorted((a,b))
        parts=[(u,v,id) for (u,v),id in hosts.items() if on(a,b,u) and on(a,b,v) and math.dist(u,v)>=width+T-EPS]
        if not parts:raise ValueError("Abertura sin tramo continuo suficiente.")
        u,v,host=max(parts,key=lambda t:math.dist(t[0],t[1]))
        plan["openings"].append({"host":host,"kind":kind,"offset":math.dist(u,v)/2,"width":width,"layer":"OPENINGS"})
        return host
    x,y,w,h=corridor
    opening(pt(x,y),pt(x,y+h),"swing-door",.9)
    for i,(kind,side,x,y,w,h) in enumerate(placed):
        id="room"+str(i);room(id,kind,(x,y,w,h))
        door_y=y if side==0 else y+h
        window_y=y+h if side==0 else y
        host=opening(pt(x,door_y),pt(x+w,door_y),"swing-door",.8)
        opening(pt(x,window_y),pt(x+w,window_y),"framed-window",.6 if kind=="bathroom" else 1.2)
        plan["connections"].append({"from":"hall","to":id,"via":host})
        W,D=w-T,h-T;X,Y=x+T/2,y+T/2
        for role,rot,r,_ in arrange(W,D,DEFAULTS[kind],.8):
            bx,by=r.x,r.y
            if side==1:bx,by=W-bx-r.w,D-by-r.d;rot=(rot+180)%360
            ox,oy={0:(0,0),90:(r.w,0),180:(r.w,r.d),270:(0,r.d)}[rot]
            cid,bw,bd=CATALOG[role]
            plan["blocks"].append({"catalogId":cid,"role":role,"point":[X+bx+ox,Y+by+oy],"rotation":rot,"scale":1,"nominalSize":[bw,bd],"envelope":[X+bx,Y+by,r.w,r.d],"layer":"FIXTURES" if kind in ("bathroom","kitchen") else "FURNITURE"})
    net=sum(r["clearBounds"][2]*r["clearBounds"][3] for r in plan["rooms"])
    plan["perimeterFit"]={"area":area,"netArea":net,"netRatio":net/area,"outline":[list(p) for p in outline]}
    plan["warning"]="Anteproyecto: superficie útil %.1f m² de un perímetro de %.1f m². Puede quedar superficie sin ocupar; revisar accesos, iluminación, ventilación y normativa."%(net,area)
    return plan

def solve_perimeter(raw,program):
    pts,edges,area=polygon(raw)
    auto=program.strip().lower() in ("arqplanta","arqplanta auto","auto","generar planta en el perímetro","generar planta en el perimetro")
    if auto:
        n=4 if area>=180 else 3 if area>=120 else 2 if area>=80 else 1
        programs=[{"bedroom":i,"bathroom":2 if i>=3 else 1,"kitchen":1,"living":1} for i in range(n,0,-1)]
    else: programs=[parse_program(program)]
    for counts in programs:
        try:
            plan=solve_program(pts,edges,area,counts)
            if auto:plan["assumptions"].append("Programa automático orientativo: %d dormitorios, %d baños."%(counts["bedroom"],counts["bathroom"]))
            return plan
        except ValueError:
            if not auto:raise
    raise ValueError("No se encontró una distribución automática compatible con este terreno.")

def solve_program(pts,edges,area,counts):
    candidates=[]
    for turn in (0,1):
        rotated=[(-y,x) for x,y in pts] if turn else pts
        ed=list(zip(rotated,rotated[1:]+rotated[:1]))
        for score,c,p in pack(rotated,ed,counts):candidates.append((score,turn,c,p,rotated))
    for _,turn,c,p,rotated in sorted(candidates,key=lambda v:v[0],reverse=True):
        try:plan=build(c,p,area,rotated)
        except ValueError:continue
        if turn:
            def inv(p):return [p[1],-p[0]]
            def box(b):x,y,w,h=b;return [y,-x-w,h,w]
            for w in plan["walls"]:w["a"],w["b"]=inv(w["a"]),inv(w["b"])
            for r in plan["rooms"]:r["clearBounds"]=box(r["clearBounds"])
            for b in plan["blocks"]:b["point"]=inv(b["point"]);b["envelope"]=box(b["envelope"]);b["rotation"]=(b["rotation"]-90)%360
            plan["perimeterFit"]["outline"]=[list(p) for p in pts]
        return plan
    raise ValueError("No se encontró una distribución válida con esta búsqueda. Reducí el programa o ampliá el perímetro; no se insertó nada.")

if __name__=="__main__":
    import json,sys
    data=json.load(sys.stdin)
    print(json.dumps(solve_perimeter(data["boundary"],data["program"]),ensure_ascii=False))
