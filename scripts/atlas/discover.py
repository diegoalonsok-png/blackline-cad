"""Atlas mundial: descubre láminas de arquitectura con licencia abierta (Wikimedia Commons)
e identifica obra, autor, estilo, fecha y lugar con Wikidata. Solo metadatos; no descarga imágenes."""
import json,re,sys,time,urllib.parse,urllib.request,urllib.error,pathlib,html
from concurrent.futures import ThreadPoolExecutor
from collections import defaultdict,deque
HERE=pathlib.Path(__file__).parent;OUT=pathlib.Path("out");OUT.mkdir(exist_ok=True)
UA="BlacklinePlans/2.0 (https://blackline-cad.org/plans/; contacto@blackline-cad.org)"
CAPI="https://commons.wikimedia.org/w/api.php";WAPI="https://www.wikidata.org/w/api.php";SPARQL="https://query.wikidata.org/sparql"
def get(url,data=None,tries=6):
    for a in range(tries):
        try:
            r=urllib.request.Request(url,data=data,headers={"User-Agent":UA,"Accept":"application/json"})
            with urllib.request.urlopen(r,timeout=90) as f:return json.loads(f.read())
        except urllib.error.HTTPError as e:
            w=int(e.headers.get("Retry-After") or 0) if (e.headers.get("Retry-After") or "").isdigit() else 0
            if e.code in(429,500,502,503,504) and a<tries-1:time.sleep(max(w,4*(a+1)));continue
            raise
        except Exception:
            if a<tries-1:time.sleep(3*(a+1));continue
            raise
def api(base,**p):
    p={"format":"json","formatversion":"2","maxlag":"5",**p}
    for _ in range(8):
        d=get(base,urllib.parse.urlencode(p).encode())
        if d.get("error",{}).get("code")=="maxlag":time.sleep(5);continue
        return d
    return d
def sparql(q):
    return get(SPARQL+"?"+urllib.parse.urlencode({"query":q,"format":"json"}))["results"]["bindings"]
T0=time.time()
def log(*a):print(f"[{int(time.time()-T0)}s]",*a,flush=True)
def chunks(l,n):
    l=list(l)
    for i in range(0,len(l),n):yield l[i:i+n]
def save(n,o):(OUT/n).write_text(json.dumps(o,ensure_ascii=False))
pool=ThreadPoolExecutor(3)

# 1 · Wikidata P3311 (planta del edificio)
files={} # title -> {"q":set,"roots":set,"cats":set}
def addf(t,root,q=None,cat=None):
    f=files.setdefault(t,{"q":[],"roots":[],"cats":[]})
    if q and q not in f["q"]:f["q"].append(q)
    if root not in f["roots"]:f["roots"].append(root)
    if cat and cat not in f["cats"]:f["cats"].append(cat)
try:
    b=sparql("SELECT ?i ?p WHERE { ?i wdt:P3311 ?p }")
    for x in b:addf("File:"+urllib.parse.unquote(x["p"]["value"].rsplit("/",1)[1]).replace("_"," "),"P3311",x["i"]["value"].rsplit("/",1)[1])
    log("P3311",len(b))
except Exception as e:log("P3311 fail",e)

# 2 · árbol de categorías
ROOTS=[ # (cat, depth, drawing hint)
("Floor plans",5,"floor"),("Floor plans by country",4,"floor"),("Plans of Romanesque churches",4,"floor"),("Plans of Gothic churches",4,"floor"),("Plans of Pre-Romanesque churches",3,"floor"),("Plans of churches",4,"floor"),("Plans of cathedrals",4,"floor"),("Floor plans of cathedrals",4,"floor"),
("Architectural sections",5,"section"),("Architectural elevations",4,"elevation"),("Architectural drawings of churches",4,""),("Architectural drawings by architect",4,""),("Architectural drawings by style",4,""),("Architectural drawings by subject",3,""),("Architectural drawings by country",4,""),("Architectural drawings",4,""),
("Drawings from the Historic American Buildings Survey",4,"habs"),("Drawings from the Historic American Engineering Record",3,"habs"),
("Monumentos Arquitectónicos de España",2,""),("Pre-Romanesque architecture in Asturias",1,"strict"),("Vitruvius Britannicus",2,""),("I quattro libri dell'architettura",3,""),("Dictionnaire raisonné de l'architecture française du XIe au XVIe siècle",3,""),("Description de l'Égypte (Antiquités)",2,""),("Edifices de Rome moderne",2,""),("Kirchliche Baukunst des Abendlandes",2,""),("Dehio/Bezold - Kirchliche Baukunst des Abendlandes",2,""),
("Plans of buildings",4,"floor"),("Blueprints",3,""),("Building plans",3,"floor"),("Historical plans of castles",3,"floor"),("Plans of theatres",3,"floor"),("Plans of mosques",3,"floor"),("Plans of fortifications",2,"floor"),("Plans of monasteries",3,"floor")]
BADCAT=re.compile(r"\bmaps?\b|logos?\b|coats? of arms|people|portrait|photograph|topographic|geolog|seating|ship|aircraft|vehicle|furniture|machine|naval|locomotive|bridge|railway lines|software|data flow|egress|evacuat|fire safety|station layout|network|street|city plans|urban plan|town plan|maquettes|scale model|3D|videos|interiors of|views of|exteriors|ruins of|details of sculpt",re.I)
GEN=["planta iglesia","planta catedral","alzado sección iglesia prerrománico","San Miguel de Lillo plano","Santa María del Naranco plano","San Julián de los Prados","San Salvador de Valdediós planta","Santa Cristina de Lena","San Juan de Baños planta","San Pedro de la Nave planta","San Miguel de Escalada planta","Monumentos arquitectónicos de España lámina Asturias"]
SEARCH=["intitle:\"floor plan\"","intitle:\"ground plan\"","intitle:\"floorplan\"","intitle:grundriss","intitle:grundriß","intitle:planta iglesia","intitle:planta catedral","intitle:planta castillo","intitle:planta palacio","intitle:planta monasterio","intitle:planta templo","intitle:planta casa","intitle:planta museo","intitle:planta villa","intitle:pianta chiesa","intitle:pianta basilica","intitle:pianta villa","intitle:pianta palazzo","intitle:pianta duomo","intitle:\"plan de\" église","intitle:plan cathédrale","intitle:plan abbaye","intitle:coupe église","intitle:coupe cathédrale","intitle:coupe longitudinale","intitle:längsschnitt","intitle:querschnitt kirche","intitle:\"cross section\" church","intitle:\"cross section\" building","intitle:\"longitudinal section\"","intitle:sezione chiesa","intitle:sección iglesia","intitle:alzado iglesia","intitle:aufriss kirche","intitle:\"elevation\" architecture drawing","intitle:plattegrond","intitle:rzut kościół","intitle:půdorys","intitle:alaprajz","intitle:план церкви","intitle:план храма","intitle:plan mosque","intitle:plan temple","intitle:plan synagogue","intitle:plan theatre","intitle:plan museum","intitle:plan house architecture","intitle:plan villa","intitle:plan palace","intitle:plan castle","intitle:plan monastery","\"floor plan\" Le Corbusier","\"plan\" Mies van der Rohe drawing","\"floor plan\" Kahn","\"floor plan\" Aalto","\"grundriss\" Scharoun","\"grundriss\" Mendelsohn","\"floor plan\" Rietveld","\"floor plan\" Loos","plan Wagner Wien Grundriss Otto","\"planta\" Niemeyer","\"planta\" Gaudí","\"floor plan\" Barragán","\"plan\" Koolhaas OMA drawing","\"section\" Casa da Musica","\"plan\" Jean Nouvel bâtiment","plan \"Bibliothèque nationale de France\" Tolbiac","\"plan\" \"Centre Pompidou\" drawing","\"floor plan\" Guggenheim","\"floor plan\" Schindler","\"floor plan\" Neutra","\"floor plan\" Gropius","\"floor plan\" Saarinen","\"floor plan\" Tugendhat","\"plan\" \"Maison de Verre\"","\"plan\" Perret immeuble","\"floor plan\" Melnikov","\"floor plan\" Terragni","\"floor plan\" Utzon","\"floor plan\" Zumthor","\"floor plan\" Ando","\"floor plan\" Siza"]+GEN
seen={};catinfo={}
def cm(cat):
    fs,subs,cont=[],[],{}
    while True:
        d=api(CAPI,action="query",list="categorymembers",cmtitle="Category:"+cat,cmtype="file|subcat",cmlimit="500",**cont)
        for m in d.get("query",{}).get("categorymembers",[]):
            (fs if m["ns"]==6 else subs).append(m["title"])
        if "continue" not in d or len(fs)>2500:break
        cont={k:v for k,v in d["continue"].items()}
    return fs,subs
MAXC=int(sys.argv[1]) if len(sys.argv)>1 else 9000
q=deque((c,d,h,c) for c,d,h in ROOTS);n=0
while q and n<MAXC:
    batch=[]
    while q and len(batch)<24:
        c,d,h,r=q.popleft()
        if c in seen:continue
        seen[c]=1;batch.append((c,d,h,r))
    def job(b):
        try:return b,cm(b[0])
        except Exception as e:return b,([],[])
    for (c,d,h,r),(fs,subs) in pool.map(job,batch):
        n+=1
        if d==dict((x[0],x[1]) for x in ROOTS).get(c) and (c==r):log("root",c,len(fs),len(subs))
        for t in fs:addf(t,(h or "x")+"|"+r,cat=c)
        if d>0:
            for s in subs:
                s=s[9:]
                if s not in seen and not BADCAT.search(s):q.append((s,d-1,h,r))
    if n%480<24:log("cats",n,"queue",len(q),"files",len(files))
log("cats total",n,"files",len(files))
# 3 · búsquedas
def se(s):
    out=[]
    try:
        for off in range(0,500,250):
            d=api(CAPI,action="query",list="search",srnamespace="6",srlimit="250",sroffset=str(off),srsearch=s+" -filemime:pdf -filemime:djvu -filetype:video",srinfo="totalhits")
            r=d.get("query",{}).get("search",[]);out+=[x["title"] for x in r]
            if len(r)<250:break
    except Exception as e:log("search fail",s,e)
    return s,out
for s,o in pool.map(se,SEARCH):
    for t in o:addf(t,"search|"+s)
    log("search",s,len(o))
log("files",len(files));save("files_raw.json",files)

# 4 · metadatos
OKLIC=re.compile(r"(?:Public domain(?: mark)?|PDM(?: 1\.0)?|PD(?:-[\w-]+)?|No restrictions|CC0(?: 1\.0)?|CC BY(?:-SA)? [1234](?:\.[0-9])?(?: [A-Za-z]{2,3})?)",re.I)
def clean(s):return re.sub(r"\s+"," ",html.unescape(re.sub(r"<[^>]*>"," ",str(s or "")))).strip()
meta={}
def mi(ts):
    r=[]
    try:
        d=api(CAPI,action="query",titles="|".join(ts),redirects="1",prop="imageinfo|categories",iiprop="url|size|mime|extmetadata",iiurlwidth="1280",iiextmetadatafilter="LicenseShortName|LicenseUrl|Artist|ImageDescription|ObjectName|DateTimeOriginal",iiextmetadatalanguage="es",cllimit="500",clshow="!hidden")
        back={x["to"]:x["from"] for k in("redirects","normalized") for x in d.get("query",{}).get(k,[])}
        for p in d.get("query",{}).get("pages",[]):
            if p.get("missing") or not p.get("imageinfo"):continue
            i=p["imageinfo"][0];m=i.get("extmetadata",{});g=lambda k:clean(m.get(k,{}).get("value"))
            lic=g("LicenseShortName")
            if not OKLIC.fullmatch(lic) or i.get("mime") not in("image/jpeg","image/png","image/svg+xml","image/tiff","image/webp","image/gif"):continue
            if i.get("mime")!="image/svg+xml" and (i["width"]<450 or i["height"]<350):continue
            r.append((back.get(p["title"],p["title"]),{"t":p["title"],"id":p["pageid"],"w":i["width"],"h":i["height"],"mime":i["mime"],"th":i.get("thumburl"),"u":i["url"],"lic":lic,"lu":g("LicenseUrl"),"by":g("Artist")[:160],"desc":g("ImageDescription")[:400],"date":g("DateTimeOriginal")[:60],"cats":[c["title"][9:] for c in p.get("categories",[])]}))
    except Exception as e:log("meta fail",e)
    return r
PLAN=re.compile(r"plan\b|plans\b|floorplan|planta|pianta|grundri|plattegrond|section|sección|seccion|sezione|coupe|schnitt|corte|elevation|alzado|aufriss|aufriß|prospetto|élévation|ansicht|rzut|půdorys|alaprajz|план|разрез|фасад|sheet|blueprint|drawing|dessin|zeichnung|dibujo|lámina|plate|tafel|tav",re.I)
def cand(t,f):
    roots=f["roots"]
    if "P3311" in roots:return True
    if any(r.startswith(("floor|","section|")) for r in roots):return True
    if any(r.startswith("search") for r in roots):return True
    if any(r.startswith("strict") for r in roots):return bool(re.search(r"plan\b|planta|plano|sección|alzado|section|grundri|monumentos arquitect",t,re.I))
    return True
ts=[t for t,f in files.items() if cand(t,f) and not t.lower().endswith((".pdf",".djvu",".webm",".ogv",".stl",".ogg"))]
log("to inspect",len(ts))
for k,r in enumerate(pool.map(mi,chunks(ts,50))):
    for t,m in r:
        f=files.get(t) or {"q":[],"roots":[],"cats":[]}
        m["roots"]=f["roots"];m["q"]=f["q"];m["cat"]=f["cats"];meta[m["t"]]=m
    if k%40==0:log("meta",k*50,len(meta))
log("meta ok",len(meta));save("meta.json",meta)
# 5 · categorías -> Wikidata (incluye categorías madre de "Plans of X")
catq={};catpar={}
def ci(ts):
    r=[];
    try:
        cont={}
        while True:
            d=api(CAPI,action="query",titles="|".join("Category:"+t for t in ts),prop="pageprops|categories",ppprop="wikibase_item",cllimit="500",clshow="!hidden",**cont)
            for p in d.get("query",{}).get("pages",[]):r.append((p["title"][9:],p.get("pageprops",{}).get("wikibase_item"),[c["title"][9:] for c in p.get("categories",[])]))
            if "continue" not in d:break
            cont=d["continue"]
    except Exception as e:log("cat fail",e)
    return r
todo={c for m in meta.values() for c in m["cats"]+m["cat"]}
for lvl in range(2):
    todo={c for c in todo if c not in catpar}
    log("catinfo level",lvl,len(todo))
    for r in pool.map(ci,chunks(sorted(todo),50)):
        for t,qq,par in r:
            if qq:catq[t]=qq
            catpar.setdefault(t,[]).extend(par)
    todo={p for c in todo if c not in catq and re.search(r"plan|drawing|section|elevation|grundri|architect",c,re.I) for p in catpar.get(c,[])}
save("cats.json",{"q":catq,"par":catpar})
# 6 · entidades
ent={}
def we(ids):
    r={}
    try:
        d=api(WAPI,action="wbgetentities",ids="|".join(ids),props="labels|claims|sitelinks",languages="es|en|fr|de|it|pt|ca|mul")
        for i,e in d.get("entities",{}).items():
            def cl(p):
                o=[]
                for c in sorted(e.get("claims",{}).get(p,[]),key=lambda c:c.get("rank")!="preferred"):
                    if c.get("rank")=="deprecated":continue
                    v=c.get("mainsnak",{}).get("datavalue",{}).get("value")
                    if isinstance(v,dict):v=v.get("id") or v.get("time") or (str(round(v["latitude"],4))+","+str(round(v["longitude"],4)) if "latitude" in v else None)
                    if v:o.append(v)
                return o
            r[i]={"l":{k:v["value"] for k,v in e.get("labels",{}).items()},**{p:cl(p)[:8] for p in("P31","P84","P149","P571","P1619","P17","P131","P301","P625","P856","P373","P279") if e.get("claims",{}).get(p)},"s":len(e.get("sitelinks",{})),"wp":{k[:2]:e["sitelinks"][k]["title"] for k in("eswiki","enwiki") if k in e.get("sitelinks",{})}}
    except Exception as x:log("ent fail",x)
    return r
def load(ids):
    ids=[i for i in ids if i and i not in ent and i.startswith("Q")]
    for r in pool.map(we,chunks(sorted(set(ids)),50)):ent.update(r)
load([q for m in meta.values() for q in m["q"]]+list(catq.values()));log("ent1",len(ent))
load([q for e in list(ent.values()) for q in e.get("P301",[])]);log("ent2",len(ent))
load([q for e in list(ent.values()) if "P84" in e or "P625" in e for p in("P84","P149","P17","P31","P131") for q in e.get(p,[])]);log("ent3",len(ent))
# 7 · maestros y obras
masters=[]
for name in [l.strip() for l in (HERE/"masters.txt").read_text().splitlines() if l.strip()]:
    try:
        d=api(WAPI,action="wbsearchentities",search=name,language="en",uselang="en",type="item",limit="6")
        ids=[x["id"] for x in d.get("search",[])];load2=we(ids) if ids else {}
        full=api(WAPI,action="wbgetentities",ids="|".join(ids),props="claims|labels",languages="es|en") if ids else {"entities":{}}
        best=None
        for i in ids:
            c=full["entities"].get(i,{}).get("claims",{})
            occ={x["mainsnak"].get("datavalue",{}).get("value",{}).get("id") for p in("P106","P31","P452") for x in c.get(p,[])}
            if occ&{"Q42973","Q4387609","Q11434","Q1643514","Q13212489","Q2578663","Q131524x","Q15982795","Q12271","Q18968010"} :best=i;break
        if not best:
            for x in d.get("search",[]):
                if re.search(r"architect|studio|firm|practice",x.get("description",""),re.I):best=x["id"];break
        if best:masters.append([name,best])
        else:log("master?",name)
    except Exception as e:log("master fail",name,e)
log("masters",len(masters))
works={}
for ch in chunks(masters,12):
    vals=" ".join("wd:"+q for _,q in ch)
    try:
        for x in sparql("SELECT DISTINCT ?w ?a ?n WHERE { VALUES ?a {%s} ?w wdt:P84 ?a; wikibase:sitelinks ?n . FILTER(?n>=2) }"%vals):
            w=x["w"]["value"].rsplit("/",1)[1];works.setdefault(w,{"a":[],"n":int(x["n"]["value"])})["a"].append(x["a"]["value"].rsplit("/",1)[1])
    except Exception as e:log("works fail",e)
    time.sleep(1)
log("works",len(works));load(list(works));load([q for w in works for p in("P84","P149","P17","P31","P131") for q in ent.get(w,{}).get(p,[])]);load([q for _,q in masters])
load([q for e in list(ent.values()) for q in e.get("P279",[])])
save("ent.json",ent);save("masters.json",{"m":masters,"w":works});log("done ent",len(ent))
