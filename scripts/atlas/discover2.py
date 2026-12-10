"""Segunda pasada: por cada obra célebre (Wikidata, con estilo o autor) recorre su categoría de Commons
buscando planta, corte y alzado."""
import pathlib
HERE=pathlib.Path(__file__).parent
src=(HERE/"discover.py").read_text()
helpers=src[:src.index("# 1 ·")];s4=src[src.index("# 4 · "):src.index("# 7 · ")]
exec(helpers)
files={}
def addf(t,root,q=None,cat=None):
    f=files.setdefault(t,{"q":[],"roots":[],"cats":[]})
    if q and q not in f["q"]:f["q"].append(q)
    if root not in f["roots"]:f["roots"].append(root)
    if cat and cat not in f["cats"]:f["cats"].append(cat)
def cm(cat):
    fs,subs,cont=[],[],{}
    for _ in range(4):
        d=api(CAPI,action="query",list="categorymembers",cmtitle="Category:"+cat,cmtype="file|subcat",cmlimit="500",**cont)
        for m in d.get("query",{}).get("categorymembers",[]):(fs if m["ns"]==6 else subs).append(m["title"])
        if "continue" not in d:break
        cont=d["continue"]
    return fs,subs
W={} # q -> (cat, n)
def grab(q):
    try:
        for x in sparql(q):
            i=x["w"]["value"].rsplit("/",1)[1];W[i]=(x["c"]["value"],max(int(x["n"]["value"]),W.get(i,("",0))[1]))
    except Exception as e:log("sparql fail",e)
for n in ("84","149"):
    lo=9 if n=="84" else 12
    grab("SELECT DISTINCT ?w ?c ?n WHERE { ?w wdt:P%s []; wdt:P373 ?c; wikibase:sitelinks ?n . FILTER(?n>=%d) }"%(n,lo));log("P"+n,len(W))
mast=[]
for name in [l.strip() for l in (HERE/"masters.txt").read_text().splitlines() if l.strip()]:
    try:
        d=api(WAPI,action="wbsearchentities",search=name,language="en",uselang="en",type="item",limit="5")
        b=[x["id"] for x in d.get("search",[]) if re.search(r"architect|studio|firm|practice|arquitect|builder|engineer",x.get("description",""),re.I)]
        if b:mast.append(b[0])
    except Exception as e:log(name,e)
for ch in chunks(mast,20):
    grab("SELECT DISTINCT ?w ?c ?n WHERE { VALUES ?a {%s} ?w wdt:P84 ?a; wdt:P373 ?c; wikibase:sitelinks ?n }"%" ".join("wd:"+x for x in ch));time.sleep(1)
log("con maestros",len(W))
def mon(name):
    try:
        d=api(WAPI,action="wbsearchentities",search=name,language="en",uselang="en",type="item",limit="4")
        ids=[x["id"] for x in d.get("search",[])]
        if not ids:return name,None,None
        e=api(WAPI,action="wbgetentities",ids="|".join(ids),props="claims|sitelinks")["entities"]
        ok=[i for i in ids if e[i].get("claims",{}).get("P373") and (e[i]["claims"].get("P625"))]
        if not ok:return name,None,None
        i=max(ok,key=lambda i:len(e[i].get("sitelinks",{})))
        return name,i,e[i]["claims"]["P373"][0]["mainsnak"]["datavalue"]["value"]
    except Exception as x:return name,None,None
top=set()
for name,i,c in pool.map(mon,[l.strip() for l in (HERE/"monuments.txt").read_text().splitlines() if l.strip()]):
    if i:W[i]=(c,999);top.add(i)
    else:log("monumento?",name)
todo=sorted(W.items(),key=lambda x:-x[1][1])[:14000];log("obras a recorrer",len(todo))
YES=re.compile(r"floor ?plan|ground ?plan|\bplans?\b|\bplano|planta\b|pianta|grundri|plattegrond|\bsection|secci[oó]n|sezione|\bcoupe|schnitt|\bcorte\b|elevation|alzado|aufri[sß]|prospetto|[ée]l[ée]vation|\brzut|půdorys|alaprajz|axonom|isometr|dehio|fletcher|viollet|cortile disegno|HABS|план\b|разрез",re.I)
NO=re.compile(r"photo|foto\b|map of|\bmap\b|plan de (?:la )?ville|city plan|metro|street|stadtplan|tactile|maquette|model\b|plane|planet|planted|planting|plantation|plan[oa] general vista|\.(?:pdf|djvu|webm|ogv|stl|ogg)$|section of (?:the )?(?:wall|fresco|mosaic|road)|cross section of (?:tree|leaf)|flugzeug|evacuation",re.I)
SUB=re.compile(r"\bplans?\b|floor plan|drawing|section|elevation|architectural|blueprint|grundri|\bplano|planimetr|engraving|historical images|in art|prints of",re.I)
NS=re.compile(r"photograph|planetar|plants|section \d|sections of|people|plane|paintings",re.I)
def walk(x):
    q,(c,n)=x
    try:
        fs,subs=cm(c);got=[(t,c) for t in fs if YES.search(t) and not NO.search(t)]
        for s in subs:
            s=s[9:]
            if SUB.search(s) and not NS.search(s):
                f2,s2=cm(s);plan=re.search(r"plan|drawing|section|elevation|blueprint|grundri|architectural",s,re.I) and not re.search("engrav|art|print",s,re.I)
                got+=[(t,s) for t in f2 if (plan or YES.search(t)) and not NO.search(t)]
                for s3 in s2[:12]:
                    s3=s3[9:]
                    if SUB.search(s3) and not NS.search(s3):got+=[(t,s3) for t in cm(s3)[0] if not NO.search(t) and (plan or YES.search(t))]
        return q,got[:60]
    except Exception as e:return q,[]
for k,(q,got) in enumerate(pool.map(walk,todo)):
    for t,c in got:addf(t,"works|"+q,q=q,cat=c)
    if k%500==0:log("obra",k,"láminas",len(files))
save("files_raw.json",files);exec(s4)
save("ent.json",ent);save("w.json",{"W":W,"top":sorted(top)})
load(list(top));load([q for e in list(ent.values()) for p in("P84","P149","P17","P31","P131","P279") for q in e.get(p,[])])
save("ent.json",ent);log("fin",len(meta),len(ent))
