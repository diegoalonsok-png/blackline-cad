"""Import CC0 architectural drawings, not Pinterest hotlinks.
Original DXF files plus local PNG previews rendered from their actual geometry."""
import hashlib, json, pathlib, re, time
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup
import ezdxf
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from ezdxf.addons.drawing import RenderContext, Frontend
from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
from PIL import Image, ImageStat

BASE="https://www.innerscene.com"
ROOT=pathlib.Path("assets/open-cad-plans/v1")
ROOT.mkdir(parents=True,exist_ok=True)
INDEX=ROOT/"index.json"
rows={x["id"]:x for x in json.loads(INDEX.read_text())} if INDEX.exists() else {}
session=requests.Session()
session.headers["User-Agent"]="BlacklinePlans/1.0 (+https://blackline-cad.org/plans/)"
def get(url,limit=8_000_000):
    if urlparse(url).hostname!="www.innerscene.com":raise ValueError("unexpected source host")
    with session.get(url,timeout=45,stream=True) as res:
        res.raise_for_status()
        data=bytearray()
        for chunk in res.iter_content(65536):
            data.extend(chunk)
            if len(data)>limit:raise ValueError("file too large")
        return bytes(data)
def page(url):return BeautifulSoup(get(url,3_000_000),"html.parser")
def save():
    INDEX.write_text(json.dumps(sorted(rows.values(),key=lambda x:x["id"]),ensure_ascii=False,indent=2)+"\n")
def category(title):
    t=title.lower()
    for rx,c in [(r"hospital|clinic|health|medical","hospital"),(r"school|kindergarten|classroom|university","education"),(r"apartment|flat|duplex","apartment"),(r"house|villa|bungalow|cottage|residential","house"),(r"hotel|restaurant|cafe|showroom|retail|resort|cinema|event","commercial"),(r"factory|warehouse|industrial","industrial"),(r"office","office"),(r"station|terminal|airport","transport"),(r"library","library"),(r"museum|gallery","museum"),(r"sport|court|gym|hall","sports")]:
        if re.search(rx,t):return c
    return "other"
def ingest(url):
    slug=urlparse(url).path.rsplit("/",1)[-1]
    if not re.fullmatch(r"[a-z0-9-]+-[0-9a-f]{8}",slug):return False
    ident="cc0-cad-"+slug[-8:]
    if ident in rows and (ROOT/(ident+".dxf")).exists() and (ROOT/(ident+".png")).exists():return False
    p=page(url)
    h=p.find("h1")
    if not h:return False
    title=h.get_text(" ",strip=True)
    txt=p.get_text(" ",strip=True)
    # Require the individual item's explicit redistributable CC0 statement and original provenance.
    if "Public domain (CC0). Free to use, modify and redistribute" not in txt or "Innerscene - original model" not in txt:return False
    dl=next((urljoin(BASE,a["href"]) for a in p.select("a[href]") if "Download DXF" in a.get_text(" ",strip=True) and urlparse(urljoin(BASE,a["href"])).path=="/api/library/"+slug+"/download"),None)
    if not dl:return False
    raw=get(dl)
    if not re.search(rb"SECTION",raw[:128]):raise ValueError("not ASCII DXF")
    digest=hashlib.sha256(raw).hexdigest()
    if any(x.get("sha256")==digest for x in rows.values()):return False
    target=ROOT/(ident+".dxf"); preview=ROOT/(ident+".png")
    try:
        target.write_bytes(raw)
        doc=ezdxf.readfile(target)
        if len(doc.modelspace())<3:raise ValueError("empty model")
        fig=plt.figure(figsize=(10,8),facecolor="white")
        try:
            ax=fig.add_axes([0,0,1,1])
            Frontend(RenderContext(doc),MatplotlibBackend(ax)).draw_layout(doc.modelspace(),finalize=True)
            fig.savefig(preview,dpi=150,bbox_inches="tight",pad_inches=.12)
        finally:plt.close(fig)
        im=Image.open(preview).convert("RGB")
        if min(im.size)<40 or ImageStat.Stat(im.convert("L")).stddev[0]<3:raise ValueError("blank preview")
        im.thumbnail((1400,1400));im.save(preview)
    except Exception:
        target.unlink(missing_ok=True);preview.unlink(missing_ok=True);raise
    rows[ident]={"id":ident,"name":title,"en":title,"author":"Innerscene","cat":category(title),"kind":"cad","period":"unknown","drawing":"floor","note":"preliminary","license":"CC0 1.0","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/","credit":"Innerscene · original model","source":url,"preview":"/"+str(preview),"files":{"DXF":"/"+str(target),"PNG":"/"+str(preview)},"sha256":digest}
    save()
    print("Imported",title,flush=True)
    return True
def run():
    url=BASE+"/tools/library/drawings/tag/floor-plans"
    listing=page(url)
    candidates=list(dict.fromkeys(urljoin(BASE,a["href"]) for a in listing.select("a[href]") if re.fullmatch(r"/tools/library/drawings/[a-z0-9-]+-[0-9a-f]{8}",urlparse(urljoin(BASE,a["href"])).path) and urlparse(urljoin(BASE,a["href"])).hostname=="www.innerscene.com"))
    print("Candidate item pages:",len(candidates),flush=True)
    # Prefer residential drawings and other building floor plans.
    candidates.sort(key=lambda u: not bool(re.search(r"house|apartment|villa|bungalow",u)))
    new=0
    for url in candidates:
        if new>=30:break
        try:new+=int(ingest(url))
        except Exception as e:print("Skipped",url,str(e),flush=True)
        time.sleep(.6)
    if not rows:raise SystemExit("No verified files imported; do not publish empty catalogue")
    save()
    print("Local original DXF files:",len(rows),"new:",new)
if __name__=="__main__":run()
