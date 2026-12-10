"""Download open-license architectural drawings, with provenance and local previews.
Only original JPEG/PNG/WebP/TIFF/PDF files; SVG originals require separate security review.
No external hotlinks are published in the catalogue."""
import hashlib, io, json, os, pathlib, re, time, urllib.parse, urllib.request
from html import unescape
from PIL import Image, ImageStat
import pypdfium2 as pdfium
ROOT=pathlib.Path("assets/plans-archive/v1")
ROOT.mkdir(parents=True,exist_ok=True)
INDEX=ROOT/"index.json"
STATE=ROOT/"import-state.json"
state=json.loads(STATE.read_text()) if STATE.exists() else {}
INITIAL_COUNT=0
MAX_NEW=100
MAX_NEW_BYTES=140_000_000
new_bytes=0
cfg=json.loads(pathlib.Path("plans/archive-sources.json").read_text())
# A curator must inspect the actual drawing and its rights before selecting it.
# No search or category result may be published automatically.
approved={s.strip().replace("_"," ") for s in os.getenv("BLACKLINE_APPROVED_FILES","").split("|") if s.strip()}
if not approved:raise SystemExit("Manual approval required: BLACKLINE_APPROVED_FILES")
selected=[x for x in cfg["named"] if x[0].replace("_"," ") in approved]
unlisted=approved-{x[0].replace("_"," ") for x in selected}
if unlisted:raise SystemExit("Unlisted files: "+", ".join(sorted(unlisted)))
cfg={"named":selected,"searches":[],"collections":[]}
MAX_NEW=20
MAX_NEW_BYTES=40_000_000
if len(selected)>MAX_NEW:raise SystemExit("Select no more than 20 manually reviewed files")
rows={x["id"]:x for x in json.loads(INDEX.read_text())} if INDEX.exists() else {}
INITIAL_COUNT=len(rows)
UA="BlacklinePlans/1.0 (https://blackline-cad.org/plans/; contacto@blackline-cad.org)"
def get(url,limit=12000000):
    time.sleep(.5)
    req=urllib.request.Request(url,headers={"User-Agent":UA})
    with urllib.request.urlopen(req,timeout=40) as res:
        if urllib.parse.urlparse(res.url).hostname not in {"commons.wikimedia.org","upload.wikimedia.org"}: raise ValueError("unexpected host")
        data=res.read(limit+1)
        if len(data)>limit: raise ValueError("too large")
        return data
def api(**params):
    p={"action":"query","format":"json","formatversion":"2","prop":"imageinfo","iiprop":"url|size|mime|extmetadata","iiextmetadatafilter":"LicenseShortName|LicenseUrl|Artist|Credit",**params}
    d=json.loads(get("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(p),3000000))
    if "error" in d: raise ValueError(d["error"])
    return d.get("query",{}).get("pages",[])
def clean(s): return re.sub(r"\s+"," ",unescape(re.sub(r"<[^>]*>"," ",str(s or "")))).strip()[:700]
# Individually identified high-resolution architectural sheets; preserve originals.
LARGE_REVIEWED_PLATES=["Frederick C. Robie House, 5757 Woodlawn Avenue, Chicago, Cook County, IL HABS ILL,16-CHIG,33- (sheet 1 of 10).png","Frederick C. Robie House, 5757 Woodlawn Avenue, Chicago, Cook County, IL HABS ILL,16-CHIG,33- (sheet 2 of 10).png","Frederick C. Robie House, 5757 Woodlawn Avenue, Chicago, Cook County, IL HABS ILL,16-CHIG,33- (sheet 3 of 10).png","Plantas esc 1.100..jpg"]
def ingest(p,period,cat,drawing,exact=None):
    global new_bytes
    if len(rows)-INITIAL_COUNT>=MAX_NEW or new_bytes>=MAX_NEW_BYTES:return
    title=p.get("title","").lower()
    if re.search(r"\bphoto no\.|\bai.generated\b|\binterior render\b|\bexterior render\b",title):return
    i=(p.get("imageinfo") or [{}])[0]; m=i.get("extmetadata",{})
    def meta(k): return clean(m.get(k,{}).get("value",""))
    lic=meta("LicenseShortName")
    if lic in {"PDM","Public domain mark","Public Domain Mark 1.0"}:lic="Public domain"
    if not re.fullmatch(r"(?:Public domain(?: mark)?|PDM(?: 1\.0)?|PD(?:-[A-Za-z]+)?|CC0(?: 1\.0)?|CC BY(?:-SA)? [234](?:\.[0-9])?(?: [A-Z]{2})?)",lic,re.I): return
    fmt={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/tiff":"tif","application/pdf":"pdf"}.get(i.get("mime"))
    if not fmt or i.get("size",0)>12000000 or (fmt!="pdf" and (i.get("width",0)<250 or i.get("height",0)<200 or i.get("width",0)*i.get("height",0)>(80_000_000 if exact and exact[0] in LARGE_REVIEWED_PLATES else 50_000_000))):return
    ident="commons-"+str(p["pageid"]); original=ROOT/(ident+"."+fmt); thumb=ROOT/(ident+"-preview.jpg")
    if ident in rows and original.exists() and thumb.exists():return
    url=i["url"]
    if urllib.parse.urlparse(url).hostname!="upload.wikimedia.org":return
    if new_bytes+i.get("size",0)>MAX_NEW_BYTES:return
    data=get(url); digest=hashlib.sha256(data).hexdigest()
    if any(x.get("sha256")==digest for x in rows.values()):return
    if fmt=="pdf":
        if not data.startswith(b"%PDF-"):return
        doc=pdfium.PdfDocument(data)
        try:
            if not 1<=len(doc)<=60:return
            im=None
            for j in range(min(len(doc),4)):
                page=doc[j]
                try:
                    w,h=page.get_size()
                    if not (0<w<15000 and 0<h<15000):continue
                    bitmap=page.render(scale=min(1100/max(w,h),3))
                    try:candidate=bitmap.to_pil().convert("RGB").copy()
                    finally:bitmap.close()
                    if ImageStat.Stat(candidate.convert("L")).stddev[0]>=3:
                        im=candidate;break
                finally:page.close()
            if im is None:return
        finally:doc.close()
    else:
        im=Image.open(io.BytesIO(data));im.load()
        if im.format not in {"JPEG","PNG","WEBP","TIFF"}:return
    im.thumbnail((1100,1100))
    bg=Image.new("RGB",im.size,"white")
    if "A" in im.getbands():bg.paste(im,mask=im.getchannel("A"))
    else:bg.paste(im.convert("RGB"))
    if ImageStat.Stat(bg.convert("L")).stddev[0]<3:return
    original.write_bytes(data);bg.save(thumb,"JPEG",quality=88)
    new_bytes+=len(data)+thumb.stat().st_size
    title=p["title"].removeprefix("File:").rsplit(".",1)[0]
    rows[ident]={"id":ident,"name":exact[1] if exact else title,"en":exact[2] if exact else title,"author":exact[3] if exact else "","period":exact[4] if exact else period,"cat":exact[5] if exact else cat,"drawing":exact[6] if exact else drawing,"kind":"historic","license":lic,"licenseUrl":meta("LicenseUrl"),"credit":meta("Artist") or meta("Credit") or "Wikimedia Commons","source":"https://commons.wikimedia.org/wiki/"+urllib.parse.quote(p["title"].replace(" ","_")),"preview":"/"+str(thumb),"files":{fmt.upper():"/"+str(original)},"sha256":hashlib.sha256(data).hexdigest(),"previewChanges":"Resized JPEG preview; original unchanged"}
    print("Imported",ident,title,flush=True)
    time.sleep(.35)
def run():
    named={x[0].replace("_"," "):x for x in cfg["named"]}
    names=list(named)
    for start in range(0,len(names),20):
        try:
            pages=api(titles="|".join("File:"+x for x in names[start:start+20]),redirects="1")
        except Exception as e:
            print("Named batch unavailable",start,e);continue
        for p in pages:
            try:
                exact=named.get(p.get("title","").removeprefix("File:").replace("_"," "))
                if exact and p.get("pageid"):ingest(p,"unknown","other","floor",exact)
            except Exception as e:print("Skipped",p.get("title"),e)
    # Search modern architecture first. Keep period unknown unless the source query
    # identifies a movement; a search hit alone is not a verified work attribution.
    for query,period,cat,drawing in cfg.get("searches",[]):
        if len(rows)-INITIAL_COUNT>=MAX_NEW or new_bytes>=MAX_NEW_BYTES:break
        key="search:"+query
        marker=state.get(key,{})
        if marker.get("done"):continue
        try:
            params={"action":"query","format":"json","formatversion":"2","prop":"imageinfo","iiprop":"url|size|mime|extmetadata","iiextmetadatafilter":"LicenseShortName|LicenseUrl|Artist|Credit|ImageDescription","generator":"search","gsrnamespace":"6","gsrsearch":query,"gsrlimit":"12",**marker.get("continuation",{})}
            data=json.loads(get("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(params),3000000))
            if "error" in data:raise ValueError(data["error"])
            finished=True
            for p in data.get("query",{}).get("pages",[]):
                if len(rows)-INITIAL_COUNT>=MAX_NEW or new_bytes>=MAX_NEW_BYTES:
                    finished=False;break
                meta=(p.get("imageinfo") or [{}])[0].get("extmetadata",{})
                evidence=clean(p.get("title","")+" "+str(meta.get("ImageDescription",{}).get("value",""))).lower()
                # Do not import unrelated photos based solely on search relevance.
                pattern={"floor":r"\b(?:floor\s*plan|ground\s*plan|plan|grundriss|grundriß|planta|pianta)\b","section":r"\b(?:section|schnitt|coupe|corte|sezione|sección)\b","elevation":r"\b(?:elevation|elevations|ansicht|façade|facade|fachada|alzado|prospetto)\b","sheet":r"\b(?:drawing|drawings|plan|section|elevation|plate|lámina|blueprint)\b","detail":r"\b(?:detail|detalhe|detalle|détail|schnitt)\b"}.get(drawing,r"\b(?:drawing|plan|section)\b")
                if not re.search(pattern,evidence):continue
                title=p.get("title","").lower()
                if drawing=="floor" and not re.search(r"\b(?:floor\s*plan|ground\s*plan|plan|grundriss|grundriß|planta|pianta|blueprint)\b",title):continue
                if re.search(r"\bphoto no\.|\bai.generated\b|\binterior render\b|\bexterior render\b",title):continue
                try:
                    ingest(p,"unknown",cat,drawing)
                except Exception as e:print("Search result skipped",p.get("title"),e)
            if finished:state[key]={"continuation":data.get("continue",{}),"done":not bool(data.get("continue"))}
        except Exception as e:print("Search unavailable",query,e)

    # Resume each collection at its last completed page rather than re-reading the first ten.
    for category,period,cat,drawing in cfg["collections"]:
        if len(rows)-INITIAL_COUNT>=MAX_NEW or new_bytes>=MAX_NEW_BYTES:break
        key="category:"+category
        marker=state.get(key,{})
        if marker.get("done"):continue
        try:
            params={"action":"query","format":"json","formatversion":"2","prop":"imageinfo","iiprop":"url|size|mime|extmetadata","iiextmetadatafilter":"LicenseShortName|LicenseUrl|Artist|Credit","generator":"categorymembers","gcmtitle":"Category:"+category,"gcmtype":"file","gcmlimit":"25",**marker.get("continuation",{})}
            data=json.loads(get("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(params),3000000))
            if "error" in data:raise ValueError(data["error"])
            pages=data.get("query",{}).get("pages",[])
            finished=True
            for p in pages:
                if len(rows)-INITIAL_COUNT>=MAX_NEW or new_bytes>=MAX_NEW_BYTES:
                    finished=False;break
                try:ingest(p,period,cat,drawing)
                except Exception as e:print("Skipped",p.get("title"),e)
            if finished:
                state[key]={"continuation":data.get("continue",{}),"done":not bool(data.get("continue"))}
        except Exception as e:print("Collection unavailable",category,e)
    if not rows:raise SystemExit("No files imported")
    INDEX.write_text(json.dumps(sorted(rows.values(),key=lambda x:x["id"]),ensure_ascii=False,indent=2)+"\n")
    STATE.write_text(json.dumps(state,ensure_ascii=False,indent=2)+"\n")
    print("Local files indexed:",len(rows),"new:",len(rows)-INITIAL_COUNT,"bytes:",new_bytes)
if __name__=="__main__":run()
