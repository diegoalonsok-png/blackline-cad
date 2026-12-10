"""Download open-license architectural drawings, with provenance and local previews.
Only original JPEG/PNG/WebP files; SVG originals require separate security review.
No external hotlinks are published in the catalogue."""
import hashlib, io, json, pathlib, re, time, urllib.parse, urllib.request
from html import unescape
from PIL import Image, ImageStat
ROOT=pathlib.Path("assets/plans-archive/v1")
ROOT.mkdir(parents=True,exist_ok=True)
INDEX=ROOT/"index.json"
cfg=json.loads(pathlib.Path("plans/archive-sources.json").read_text())
rows={x["id"]:x for x in json.loads(INDEX.read_text())} if INDEX.exists() else {}
UA="BlacklinePlans/1.0 (https://blackline-cad.org/plans/; contacto@blackline-cad.org)"
def get(url,limit=12000000):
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
def ingest(p,period,cat,drawing,exact=None):
    i=(p.get("imageinfo") or [{}])[0]; m=i.get("extmetadata",{})
    def meta(k): return clean(m.get(k,{}).get("value",""))
    lic=meta("LicenseShortName")
    if lic in {"PDM","Public domain mark","Public Domain Mark 1.0"}:lic="Public domain"
    if not re.fullmatch(r"(?:Public domain(?: mark)?|PDM(?: 1\.0)?|PD(?:-[A-Za-z]+)?|CC0(?: 1\.0)?|CC BY(?:-SA)? [234](?:\.[0-9])?(?: [A-Z]{2})?)",lic,re.I): return
    fmt={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}.get(i.get("mime"))
    if not fmt or i.get("size",0)>12000000 or i.get("width",0)<250 or i.get("height",0)<200 or i.get("width",0)*i.get("height",0)>50000000:return
    ident="commons-"+str(p["pageid"]); original=ROOT/(ident+"."+fmt); thumb=ROOT/(ident+"-preview.jpg")
    if ident in rows and original.exists() and thumb.exists():return
    url=i["url"]
    if urllib.parse.urlparse(url).hostname!="upload.wikimedia.org":return
    data=get(url); digest=hashlib.sha256(data).hexdigest()
    if any(x.get("sha256")==digest for x in rows.values()):return
    im=Image.open(io.BytesIO(data));im.load()
    if im.format not in {"JPEG","PNG","WEBP"}:return
    im.thumbnail((1100,1100))
    bg=Image.new("RGB",im.size,"white")
    if "A" in im.getbands():bg.paste(im,mask=im.getchannel("A"))
    else:bg.paste(im.convert("RGB"))
    if ImageStat.Stat(bg.convert("L")).stddev[0]<3:return
    original.write_bytes(data);bg.save(thumb,"JPEG",quality=88)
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
    for category,period,cat,drawing in cfg["collections"]:
        try:
            for p in api(generator="categorymembers",gcmtitle="Category:"+category,gcmtype="file",gcmlimit="10"):
                try:ingest(p,period,cat,drawing)
                except Exception as e:print("Skipped",p.get("title"),e)
        except Exception as e:print("Collection unavailable",category,e)
    if not rows:raise SystemExit("No files imported")
    INDEX.write_text(json.dumps(sorted(rows.values(),key=lambda x:x["id"]),ensure_ascii=False,indent=2)+"\n")
    print("Local files indexed:",len(rows))
if __name__=="__main__":run()
