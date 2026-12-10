"""Descarga las láminas seleccionadas, genera JPG + miniatura WebP (y SVG/DXF si el original es vectorial) y un informe.
La subida a R2 la hace el workflow. Nunca agrega binarios al repositorio."""
import io,json,re,sys,time,gzip,hashlib,pathlib,threading,urllib.request,urllib.error,urllib.parse,os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageOps
Image.MAX_IMAGE_PIXELS=120_000_000
UA="BlacklinePlans/2.0 (https://blackline-cad.org/plans/; contacto@blackline-cad.org)"
OUT=pathlib.Path("atlas-out");OUT.mkdir(exist_ok=True)
queue=json.loads(gzip.decompress(pathlib.Path("scripts/atlas/queue.json.gz").read_bytes()))
done=json.loads(pathlib.Path("atlas-done.json").read_text()) if pathlib.Path("atlas-done.json").exists() else {}
T0=time.time();LIMIT=float(os.getenv("ATLAS_SECONDS","17000"));lock=threading.Lock()
def get(u,limit=30_000_000):
    if urllib.parse.urlparse(u).hostname!="upload.wikimedia.org":raise ValueError("host")
    for a in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":UA}),timeout=60) as r:
                d=r.read(limit+1)
                if len(d)>limit:raise ValueError("grande")
                return d
        except urllib.error.HTTPError as e:
            if e.code in(429,500,502,503,504) and a<5:
                ra=e.headers.get("Retry-After","");time.sleep(max(int(ra) if ra.isdigit() else 0,5*(a+1)));continue
            raise
        except (urllib.error.URLError,TimeoutError,ConnectionError):
            if a<5:time.sleep(4);continue
            raise
def stats(im):
    g=im.convert("RGB").copy();g.thumbnail((200,200));L=g.convert("L");h=L.histogram();n=sum(h)
    hs=g.convert("HSV").split();sat=sum(i*v for i,v in enumerate(hs[1].histogram()))/n/255
    hue=hs[0].histogram();top=sum(sorted(hue,reverse=True)[:40])/n
    d=L.resize((9,8));p=list(d.getdata());bits=0
    for y in range(8):
        for x in range(8):bits=bits*2+(p[y*9+x]>p[y*9+x+1])
    peak=max(sum(h[i:i+24]) for i in range(233))/n
    return {"light":round(sum(h[176:])/n,3),"mid":round(sum(h[60:176])/n,3),"dark":round(sum(h[:60])/n,3),"sat":round(sat,3),"hue":round(top,3),"peak":round(peak,3),"dh":f"{bits:016x}"}
def svgsafe(b):
    t=b.decode("utf-8","replace")
    if re.search(r"<!ENTITY\s",t) and "SYSTEM" in t:return None
    t=re.sub(r"<script\b.*?</script\s*>","",t,flags=re.S|re.I);t=re.sub(r"<foreignObject\b.*?</foreignObject\s*>","",t,flags=re.S|re.I)
    t=re.sub(r"""\son\w+\s*=\s*("[^"]*"|'[^']*')""","",t,flags=re.I)
    t=re.sub(r"""(\s(?:xlink:)?href\s*=\s*)(["'])(?!#|data:image/(?:png|jpe?g))[^"']*\2""",r'\1\2\2',t,flags=re.I)
    if re.search(r"<script|javascript:",t,re.I):return None
    return t.encode()
def dxf(b,title):
    import ezdxf
    from svgelements import SVG,Path,Shape,Text,Move,Line,Close
    svg=SVG.parse(io.BytesIO(b));doc=ezdxf.new("R2010");ms=doc.modelspace()
    for l,c in(("PLANTA",7),("TEXTO",3)):doc.layers.add(l,color=c)
    n=0;pts=0
    for e in svg.elements():
        if isinstance(e,Text):
            if e.text and n<60000:
                ms.add_text(str(e.text)[:120],height=max(float(e.font_size or 10)*.7,.1),dxfattribs={"layer":"TEXTO"}).set_placement((float(e.x or 0),-float(e.y or 0)));n+=1
        elif isinstance(e,Shape):
            if getattr(e,"values",{}).get("display")=="none":continue
            p=abs(Path(e))
            for s in p.as_subpaths():
                pl=[]
                for g in Path(s):
                    if isinstance(g,Move):
                        if g.end is not None:pl=[(g.end.x,-g.end.y)]
                    elif isinstance(g,(Line,Close)):
                        if g.end is not None:pl.append((g.end.x,-g.end.y))
                    else:pl+=[(q.x,-q.y) for q in (g.point(i/12) for i in range(1,13))]
                if len(pl)>1:ms.add_lwpolyline(pl,dxfattribs={"layer":"PLANTA"});n+=1;pts+=len(pl)
                if pts>400000:return None
    if n<8:return None
    s=io.StringIO();doc.write(s);t=s.getvalue()
    return t.encode() if len(t)<4_000_000 else None
def work(x):
    i,w,h,mime,th,u=x
    if i in done or time.time()-T0>LIMIT:return
    r={}
    try:
        if mime!="image/svg+xml" and w<=1920 and mime in("image/jpeg","image/png","image/gif","image/webp"):src=u
        else:src=th.replace("/1280px-","/1920px-") if th else u
        try:d=get(src)
        except urllib.error.HTTPError as e:
            if e.code in(400,404) and th:d=get(th)
            else:raise
        im=Image.open(io.BytesIO(d));im.load();im=ImageOps.exif_transpose(im)
        if im.mode in("RGBA","LA","P"):
            im=im.convert("RGBA");bg=Image.new("RGB",im.size,"white");bg.paste(im,mask=im.split()[-1]);im=bg
        elif im.mode.startswith("I") or im.mode=="F":im=im.point(lambda v:v/256).convert("RGB")
        im=im.convert("RGB")
        if max(im.size)>1800:im.thumbnail((1800,1800),Image.LANCZOS)
        r=stats(im);r["px"]=list(im.size)
        im.save(OUT/f"{i}.jpg","JPEG",quality=82,optimize=True,progressive=True)
        t=im.copy();t.thumbnail((520,620),Image.LANCZOS);t.save(OUT/f"{i}-t.webp","WEBP",quality=76,method=5)
        if mime=="image/svg+xml":
            try:
                s=svgsafe(get(u,3_000_000))
                if s:
                    (OUT/f"{i}.svg").write_bytes(s);r["svg"]=1
                    z=dxf(s,i)
                    if z:(OUT/f"{i}.dxf").write_bytes(z);r["dxf"]=1
            except Exception as e:r["svgerr"]=str(e)[:80]
        r["ok"]=1
    except Exception as e:r={"err":str(e)[:100]}
    with lock:
        done[i]=r
        if len(done)%200==0:print(int(time.time()-T0),len(done),"/",len(queue),flush=True)
with ThreadPoolExecutor(4) as p:list(p.map(work,queue))
pathlib.Path("atlas-done.json").write_text(json.dumps(done))
print("ok",sum(1 for v in done.values() if v.get("ok")),"err",[ (k,v["err"]) for k,v in done.items() if v.get("err")][:20])
