"""Elige láminas, identifica obra/época/tipología y escribe la cola de descarga (fase 'queue')
o el catálogo final plans/atlas.json con lo realmente cargado en R2 (fase 'final')."""
import gzip,json,math,pathlib,re,sys,unicodedata
H=pathlib.Path(__file__).parent;phase=sys.argv[1]
def rd(d,n):
    p=pathlib.Path(d)/(n+".gz");return json.loads(gzip.decompress(p.read_bytes())) if p.exists() else {}
meta,ent,catq,catpar={}, {}, {}, {};W={};top=set();mast={}
for d in ("d1","d2"):
    for t,m in rd(d,"meta.json").items():
        o=meta.get(t)
        if o:
            for k in("roots","q","cat"):o[k]=list(dict.fromkeys(o[k]+m[k]))
        else:meta[t]=m
    ent.update(rd(d,"ent.json"));c=rd(d,"cats.json");catq.update(c.get("q",{}))
    for k,v in c.get("par",{}).items():catpar.setdefault(k,[]).extend(v)
    w=rd(d,"w.json");W.update(w.get("W",{}));top|=set(w.get("top",[]))
    mast=rd(d,"masters.json") or mast
print("meta",len(meta),"ent",len(ent))
assert len(meta)>200,"sin datos"
masters={q for _,q in mast.get("m",[])}
def lab(q,l="es"):
    x=ent.get(q,{}).get("l",{});o=("es","en","mul","ca","it","pt","fr","de") if l=="es" else ("en","mul","es","fr","de","it")
    return next((x[k] for k in o if x.get(k)),"")
nz=lambda s:"".join(c for c in unicodedata.normalize("NFD",s.lower()) if not unicodedata.combining(c))
TYP=[(k,re.compile(r,re.I)) for k,r in [
("monastery",r"monaster|abbey|convent|priory|cloister|charterhouse|lavra|abadia|abbaye|kloster|stift\b"),
("mosque",r"mosque|madrasa|moschee|mezquita"),("synagogue",r"synagog|sinagoga"),
("tomb",r"tomb|mausole|pyramid|necropol|tumulus|dolmen|cemeter|grave\b|passage grave|pirámide"),
("theatre",r"theat(?:re|er)|opera|concert hall|odeon|amphitheat|auditori|cinema|teatro|colosseum"),
("sports",r"stadium|arena\b|sport|gymnasium|hippodrome|circus\b|velodrome|estadio"),
("baths",r"\bbaths?\b|thermae|bathhouse|hammam|termas|\bspa\b|swimming"),
("library",r"librar|bibliot"),("museum",r"museum|museo|musée|gallery|pinacot|exhibition|pavilion"),
("hospital",r"hospital|sanator|clinic|infirmary|asylum|hôtel-dieu|ospedale"),
("education",r"school|universit|college|academ|kindergarten|campus|schule|escuela|institut"),
("religious",r"church|cathedral|chapel|basilica|baptister|minster|kirche|\bdom\b|iglesia|catedral|capilla|ermita|chiesa|duomo|église|eglise|cathédrale|cathedrale|kościół|kostel|церк|храм|oratory|collegiate"),
("castle",r"castle|fort\b|fortress|fortif|citadel|burg\b|castillo|château fort|alcázar|alcazar|tower house|kasbah|krak\b|castell|donjon"),
("palace",r"palace|palazzo|palais|palacio|schloss|château|chateau|hôtel particulier|royal residence"),
("temple",r"temple|tempio|templo|tempel|shrine|stupa|pagoda|sanctuary|ziggurat|parthenon|pantheon"),
("transport",r"station\b|airport|terminal|bahnhof|railway|gare\b"),
("industrial",r"factor|warehouse|\bmill\b|industrial|brewer|power plant|workshop|barn\b|granary|lighthouse"),
("commercial",r"hotel|market|\bshop|\bstore\b|mall\b|inn\b|restaurant|bazaar|caravanserai|department store|arcade"),
("apartment",r"apartment|housing|residential building|tenement|insula\b|condomin|social housing|immeuble|mietshaus|wohnhaus|vivienda colectiva"),
("house",r"house|villa\b|mansion|manor|cottage|residence|home\b|casa\b|maison|domus|bungalow|farmhouse|country seat|haus\b"),
("office",r"office|skyscraper|bank\b|headquarter|high-rise"),
("public",r"town hall|city hall|parliament|courthouse|capitol|government|embassy|prison|post office|rathaus|ayuntamiento|legislat|custom|exchange|stock"),
("monument",r"monument|memorial|arch\b|triumphal|obelisk|tower|gate\b|bridge|aqueduct|fountain")]]
def typ(s):
    for k,r in TYP:
        if r.search(s):return k
STY=[(k,re.compile(r,re.I)) for k,r in [
("asturian",r"asturian"),("mudejar",r"mud[eé]jar|mozarab"),("deconstructivist",r"deconstructiv"),("hightech",r"high-tech|hightech|high tech"),("postmodern",r"postmodern|post-modern"),("brutalist",r"brutalis"),("artdeco",r"art deco|streamline"),("artnouveau",r"art nouveau|modernisme|secession|jugendstil|liberty style|glasgow style"),("expressionist",r"expressionis"),
("nineteenth",r"neo-?gothic|gothic revival|neo-?romanesque|romanesque revival|neo-?renaissance|renaissance revival|neo-?baroque|baroque revival|eclectic|historicis|beaux-arts|victorian|second empire|neo-?byzant|revival|queen anne|arts and crafts|chicago school|neo-mud"),
("neoclassical",r"neoclass|neo-class|classicism|palladian|georgian|federal|empire style|greek revival|adam style"),
("modern",r"modernis|modern architecture|international style|bauhaus|functionalis|rationalis|organic architecture|prairie|constructivis|de stijl|modern movement|metabolis|usonian|mid-century|new objectivity"),
("contemporary",r"contemporary|21st"),("byzantine",r"byzantin"),("islamic",r"islamic|ottoman|mughal|moorish|umayyad|abbasid|fatimid|mamluk|safavid|seljuk|almohad|persian|nasrid|timurid"),
("preromanesque",r"pre-?romanesque|carolingian|ottonian|visigoth|merovingian|lombard archi|anglo-saxon"),("romanesque",r"romanesque|norman archi"),("gothic",r"gothic|manueline|plateresque"),("renaissance",r"renaissance|mannerism|herrerian|elizabethan|jacobean|tudor"),("baroque",r"baroque|rococo|churriguer"),
("paleochristian",r"early christian|paleochrist"),("roman",r"roman archi|ancient roman"),("greek",r"greek archi|doric|ionic|corinthian|hellenist|classical greek"),("egyptian",r"egypt"),("colonial",r"colonial"),("precolumbian",r"maya|aztec|inca|mesoamerican|pre-columb"),("chinese",r"chinese archi"),("japanese",r"japanese archi"),("indian",r"hindu|dravid|nagara|khmer|indian archi|buddhist")]]
def sty(s):
    for k,r in STY:
        if r.search(s):return k
ISO={"Spain":"ES","France":"FR","Germany":"DE","Italy":"IT","United Kingdom":"GB","United States":"US","Greece":"GR","Turkey":"TR","Egypt":"EG","Portugal":"PT","Netherlands":"NL","Belgium":"BE","Austria":"AT","Switzerland":"CH","Poland":"PL","Czech Republic":"CZ","Hungary":"HU","Romania":"RO","Bulgaria":"BG","Serbia":"RS","Croatia":"HR","Slovenia":"SI","Slovakia":"SK","Russia":"RU","Ukraine":"UA","Sweden":"SE","Norway":"NO","Denmark":"DK","Finland":"FI","Estonia":"EE","Latvia":"LV","Lithuania":"LT","Ireland":"IE","Luxembourg":"LU","Malta":"MT","Cyprus":"CY","Armenia":"AM","Georgia":"GE","Iran":"IR","Iraq":"IQ","Syria":"SY","Lebanon":"LB","Israel":"IL","Jordan":"JO","India":"IN","Pakistan":"PK","Bangladesh":"BD","Sri Lanka":"LK","Nepal":"NP","Cambodia":"KH","Indonesia":"ID","Thailand":"TH","Vietnam":"VN","Myanmar":"MM","People's Republic of China":"CN","Taiwan":"TW","Japan":"JP","South Korea":"KR","Australia":"AU","New Zealand":"NZ","Canada":"CA","Mexico":"MX","Guatemala":"GT","Peru":"PE","Bolivia":"BO","Brazil":"BR","Argentina":"AR","Chile":"CL","Uruguay":"UY","Colombia":"CO","Venezuela":"VE","Cuba":"CU","Ecuador":"EC","Paraguay":"PY","Morocco":"MA","Tunisia":"TN","Algeria":"DZ","Libya":"LY","Ethiopia":"ET","South Africa":"ZA","Vatican City":"VA","Albania":"AL","North Macedonia":"MK","Kosovo":"XK","Montenegro":"ME","Bosnia and Herzegovina":"BA","Uzbekistan":"UZ","Azerbaijan":"AZ","Afghanistan":"AF","Belarus":"BY","Moldova":"MD"}
def year(e):
    for p in("P571","P1619"):
        for v in e.get(p,[]):
            m=re.match(r"([+-]\d+)-",str(v))
            if m:return int(m[1])
def era(y,co,cat,arch):
    if y is None:return None
    if cat=="mosque":return "islamic" if y<1900 else "twentieth"
    if y<1850:
        r={"JP":"japanese","CN":"chinese","TW":"chinese","KR":"chinese"}.get(co)
        if r:return r
        if co in{"IN","KH","ID","TH","LK","NP","MM","VN"}:return "indian"
        if co in{"MX","GT","PE","BO"} and y<1520:return "precolumbian"
        if co in{"MX","GT","PE","BO","BR","AR","CL","UY","CO","VE","CU","EC","PY"}:return "colonial"
        if co=="EG":return "egyptian" if y<-30 else ("roman" if y<400 else "islamic")
        if co=="IQ" and y<-100 or co=="IR" and y<600:return "mesopotamian"
        if co in{"IR","IQ","SY","MA","TN","DZ","UZ","AF","PK"} and y>640:return "islamic"
        if co in{"TR","GR","BG","RS","MK","CY","XK"} and 330<=y<1453:return "byzantine"
        if co=="US" and y<1780:return "colonial"
    if y<-1100:return "aegean" if co=="GR" else "prehistoric"
    if y<-30 and co=="GR":return "greek"
    if y<313:return "roman" if y>-500 else "prehistoric"
    for lim,k in((500,"paleochristian"),(1000,"preromanesque"),(1180,"romanesque"),(1450,"gothic"),(1600,"renaissance"),(1750,"baroque"),(1830,"neoclassical"),(1914,"nineteenth"),(2000,"twentieth")):
        if y<lim:return "modern" if k=="twentieth" and arch and y<1976 else k
    return "contemporary"
BAD={"Q5","Q515","Q6256","Q486972","Q3624078","Q532","Q484170","Q747074","Q4167836","Q13406463","Q4167410","Q1549591","Q3957","Q5119","Q702492","Q79007","Q123705","Q16521","Q34442"}
info={}
def work(q):
    if q in info:return info[q]
    e=ent.get(q);info[q]=None
    if not e:return None
    p31=e.get("P31",[]);tl=" ; ".join(lab(x,"en") for x in p31)
    if set(p31)&BAD and not e.get("P84"):return None
    if re.search(r"\b(?:city|town|village|municipality|commune|architectural style|taxon|human|painting|book|war|country)\b",tl,re.I) and not e.get("P84"):return None
    cat=typ(tl) or (typ(lab(q,"en")) if (e.get("P84") or e.get("P149") or e.get("P625")) else None)
    if not cat and not(e.get("P84") and e.get("P625")):return None
    es,en=lab(q),lab(q,"en")
    if not es or re.fullmatch(r"Q\d+",es):return None
    y=year(e);c=e.get("P17",[None])[0];cen=lab(c,"en") if c else "";co=ISO.get(cen,lab(c) if c else "")
    au=[lab(a) for a in e.get("P84",[]) if lab(a)][:4];st=" / ".join(lab(x) for x in e.get("P149",[]) if lab(x))
    per=sty(" ; ".join(lab(x,"en") for x in e.get("P149",[]))) or era(y,co,cat,bool(set(e.get("P84",[]))&masters)) or "unknown"
    pl=e.get("P131",[None])[0]
    if not y:d=""
    else:d=(str(-y)+" a. C.") if y<0 else str(y)
    pla=lambda l:", ".join(dict.fromkeys(x for x in(lab(pl,l) if pl else "",lab(c,l) if c else "") if x))
    wiki={k:f"https://{k}.wikipedia.org/wiki/"+v.replace(" ","_") for k,v in e.get("wp",{}).items()}
    n=e.get("s",0)+(60 if q in top else 0)
    info[q]=[q,es[:1].upper()+es[1:],en,au,d,pla("es"),pla("en"),co,st,cat or "other",per,"",wiki or None,n]
    return info[q]
def ident(t,m):
    for q in m["q"]:
        nt=nz(t)
        if work(q) and len(m["q"])>1 and any(w in nt for w in re.findall(r"\w{5,}",nz(lab(q,"en")+" "+lab(q)))):return q
    for q in m["q"]:
        if work(q):return q
    cs=m["cats"]+m["cat"];lvl=cs+[p for c in cs if c not in catq for p in catpar.get(c,[])]
    out=[]
    for c in lvl:
        q=catq.get(c)
        if not q:continue
        for x in ent.get(q,{}).get("P301",[])+[q]:
            if work(x) and x not in out:out.append(x)
    if out:return min(out,key=lambda q:(not ent[q].get("P84") and not ent[q].get("P625"),ent[q].get("s",0)))
FL=re.compile(r"floor ?plan|ground ?plan|floorplan|\bplans?\b|\bplano|planta\b|pianta|grundri|plattegrond|\brzut|půdorys|alaprajz|\bплан",re.I)
SE=re.compile(r"section|secci[oó]n|sezione|\bcoupe|schnitt|\bcorte\b|разрез|przekrój",re.I);EL=re.compile(r"elevation|alzado|aufri[sß]|prospetto|[ée]l[ée]vation|façade|facade|fachada|facciata|ansicht|фасад",re.I);DE=re.compile(r"detail|détail|detalle|dettagli|capital|column|moulding|profile|cornice|portal",re.I)
NO=re.compile(r"photo|foto\b|\bmap\b|map of|karte\b|city plan|stadtplan|plan de (?:la )?ville|metro|subway|tactile|maquette|model of|street|evacuat|rettungs|planet|plantation|planting|graph of|diagram of|flag|logo|coat of arms|wappen|portrait|route|sitting room|interior view|\bshipwreck|rocket|aircraft|engine|circuit|tooth|bone|brain|leaf|stem\b|geolog|section 8|masterplan|site plan of (?:the )?(?:city|town)|seating|lego|minecraft",re.I)
PL=re.compile(FL.pattern+"|"+SE.pattern+"|"+EL.pattern+r"|sheet \d|HABS|HAER|drawing|dessin|zeichnung|dibujo|l[áa]mina|\bplate\b|tafel|tav\b|dehio|axonom|isometr",re.I)
arch=json.loads(pathlib.Path("assets/plans-archive/v1/index.json").read_text());have={x["id"] for x in arch}
fix={};rows=[];usado=set()
def clean(t):
    t=re.sub(r"^File:","",t);t=re.sub(r"\.[A-Za-z]{3,4}$","",t).replace("_"," ")
    t=re.sub(r"^\d{4}-\d\d-\d\d\s*|\b(?:IMG|DSC)[ _]?\d+|\s*\((?:IA|cropped)[^)]*\)|\s+-\s+(?:Google Art Project|panoramio)|\bjpg\b","",t)
    return re.sub(r"\s+"," ",t).strip(" -–·")[:140]
for t,m in meta.items():
    rt=m["roots"];strong="P3311" in rt or any(r.startswith(("floor|","section|","elevation|","works|")) for r in rt)
    habs=bool(re.search(r"\bHA[BEL][SR]\b",t)) or any(r.startswith("habs") for r in rt)
    q=ident(t,m);w=work(q) if q else None;ctx=t+" ; "+" ; ".join(m["cats"]+m["cat"])
    cid="commons-%d"%m["id"]
    if cid in have:
        fix[cid]=[q or "",(w and w[10]!="unknown" and w[10]) or sty(ctx) or "",(w and w[9]) or typ(ctx) or ""];continue
    if NO.search(t) and "P3311" not in rt:continue
    if not strong and not habs and not PL.search(t):continue
    if not strong and not w and not typ(ctx):continue
    if m["mime"]=="image/gif" and m["w"]<700:continue
    hint=next((h for h in("floor","section","elevation") if any(r.startswith(h+"|") for r in rt)),"")
    dr="floor" if FL.search(t) else "section" if SE.search(t) else "elevation" if EL.search(t) else "floor" if "P3311" in rt else hint or ("floor" if FL.search(ctx) else "section" if SE.search(ctx) else "detail" if DE.search(t) else "sheet")
    cat=(w and w[9]) or typ(t) or typ(ctx) or "other";per=(w and w[10]!="unknown" and w[10]) or sty(ctx) or "unknown"
    if w is None and re.search(r"pre-?romanesque|prerrom[aá]nic",ctx,re.I) and re.search(r"asturi|oviedo",ctx,re.I):per="asturian"
    n=w[13] if w else 0
    sc=(50 if "P3311" in rt else 0)+(30 if any(r.startswith("works|") for r in rt) else 0)+(60 if q in top else 0)+(15 if w else 0)+(15 if strong else 0)+6*math.log1p(n)+{"floor":10,"section":8,"elevation":6}.get(dr,0)+(3 if m["mime"].endswith("svg+xml") else 0)+(10 if per not in("unknown","nineteenth") else 0)-(12 if habs and not w else 0)
    rows.append((sc,m,t,q if w else "",cat,per,dr,strong,habs))
rows.sort(key=lambda r:-r[0]);cnt={};hb=0;sel=[]
for r in rows:
    k=r[3] or (r[1]["cat"] or r[1]["cats"] or ["?"])[0];c=cnt.get(k,0);lim=24 if r[3] else 40
    if c>=lim:continue
    if r[8] and not r[3]:
        if hb>=1800:continue
        hb+=1
    cnt[k]=c+1;sel.append(r)
    if len(sel)>=9000:break
if phase=="queue":
    from collections import Counter
    q=[["atlas-%d"%r[1]["id"],r[1]["w"],r[1]["h"],r[1]["mime"],r[1].get("th"),r[1]["u"]] for r in sel]
    (H/"queue.json.gz").write_bytes(gzip.compress(json.dumps(q).encode()))
    print("candidatas",len(rows),"elegidas",len(q),"con obra",sum(1 for r in sel if r[3]),"obras",len({r[3] for r in sel if r[3]}))
    for i in(4,5,6):print(Counter(r[i] for r in sel).most_common())
else:
    done=json.loads(pathlib.Path("atlas-done.json").read_text());out=[];seen={};foto=0
    def photo(s):return (s["hue"]<.72 and s["sat"]>.15 and s["peak"]<.4) or (s["peak"]<.16 and s["light"]<.25) or (s["sat"]<.05 and s["peak"]<.22 and s["mid"]>.6)
    for sc,m,t,q,cat,per,dr,strong,habs in sel:
        i="atlas-%d"%m["id"];s=done.get(i,{})
        if not s.get("ok"):continue
        if photo(s):foto+=1;continue
        k=s["dh"]
        if k!="0"*16 and seen.get(k)==(q,s["px"][0]*100//s["px"][1]):continue
        seen[k]=(q,s["px"][0]*100//s["px"][1])
        lu=m["lu"] if m["lu"].startswith("http") else ""
        out.append([i,clean(t),q,cat,per,dr,m["lic"],lu.replace("http://","https://"),m["by"][:100],t[5:],"J"+("S" if s.get("svg") else "")+("D" if s.get("dxf") else "")])
    wq={r[2] for r in out if r[2]}|{f[0] for f in fix.values() if f[0]}
    cat={"schema":2,"works":[info[q] for q in sorted(wq) if info.get(q)],"rows":out,"fix":fix,"fichas":[]}
    pathlib.Path("plans/atlas.json").write_text(json.dumps(cat,ensure_ascii=False,separators=(",",":")))
    print("catálogo",len(out),"obras",len(cat["works"]),"fotos descartadas",foto,"reidentificadas",sum(1 for f in fix.values() if f[0]))
    assert len(out)>300,"catálogo demasiado chico"
