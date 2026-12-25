#!/usr/bin/env python3
"""Páginas estáticas por obra de Blackline Plans (ES /plans/obra/, EN /plans/work/).

Cada obra con láminas visibles recibe una página indexable con sus plantas,
cortes y vistas, créditos y licencias, y un enlace para abrir cada lámina en
la biblioteca. También genera los índices /plans/obras y /plans/works y el
mapa sitemap-plans-pages.xml. Uso: python scripts/build-plan-pages.py [--check]
"""
import json, re, sys, html
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://blackline-cad.org"
E = lambda s: html.escape(str(s or ""), quote=True)
SAFE = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}$")

DRAW = {"floor": ("Planta", "Plan"), "section": ("Corte", "Section"), "elevation": ("Alzado", "Elevation"),
        "detail": ("Detalle", "Detail"), "site": ("Implantación", "Site plan"), "perspective": ("Perspectiva", "Perspective"),
        "axonometric": ("Axonometría", "Axonometric")}
CAT = {"religious": ("Arquitectura religiosa", "Religious architecture"), "house": ("Viviendas", "Houses"),
       "temple": ("Templos", "Temples"), "public": ("Edificios públicos", "Public buildings"), "hospital": ("Hospitales", "Hospitals"),
       "office": ("Oficinas", "Offices"), "monument": ("Monumentos", "Monuments"), "apartment": ("Viviendas colectivas", "Apartments"),
       "library": ("Bibliotecas", "Libraries"), "transport": ("Transporte", "Transport"), "museum": ("Museos", "Museums"),
       "industrial": ("Industria", "Industrial")}
PERIOD = {"egyptian": ("Egipto antiguo", "Ancient Egypt"), "greek": ("Grecia", "Ancient Greece"), "roman": ("Roma", "Ancient Rome"),
          "persian": ("Persia", "Persia"), "byzantine": ("Bizancio", "Byzantine"), "islamic": ("Arquitectura islámica", "Islamic"),
          "preromanesque": ("Prerrománico", "Pre-Romanesque"), "romanesque": ("Románico", "Romanesque"), "gothic": ("Gótico", "Gothic"),
          "renaissance": ("Renacimiento", "Renaissance"), "baroque": ("Barroco", "Baroque"), "neoclassical": ("Neoclasicismo", "Neoclassicism"),
          "nineteenth": ("Siglo XIX", "19th century"), "modern": ("Movimiento moderno", "Modern Movement"), "twentieth": ("Siglo XX", "20th century")}

CSS = ("<style>:root{color-scheme:light dark;--bg:#fff;--fg:#14171b;--mu:#5d6470;--bd:#dde0e6;--card:#f6f7f9;--ac:#2f6fd0}"
       "@media(prefers-color-scheme:dark){:root{--bg:#1a1d21;--fg:#f2f3f5;--mu:#b3bac4;--bd:#39414b;--card:#22272e;--ac:#7fb0ff}}"
       "*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg);color:var(--fg)}"
       "a{color:var(--ac)}header,footer{display:flex;gap:18px;flex-wrap:wrap;align-items:center;padding:14px 5%;border-bottom:1px solid var(--bd)}"
       "footer{border:0;border-top:1px solid var(--bd);font-size:14px;margin-top:40px}header .brand{font-weight:850;text-decoration:none;color:var(--fg);letter-spacing:-.5px}"
       "header .brand b{color:#4385e9}header nav{margin-left:auto;display:flex;gap:14px;flex-wrap:wrap;font-size:14px}@media(max-width:480px){header nav{column-gap:9px;font-size:13px}}"
       "main{max-width:1100px;margin:auto;padding:24px 5%}.crumb{font-size:14px;color:var(--mu)}h1{font-size:clamp(30px,4vw,48px);line-height:1.1;letter-spacing:-.03em;margin:10px 0}"
       ".meta{color:var(--mu)}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;margin:24px 0;padding:0;list-style:none}"
       ".grid li{border:1px solid var(--bd);border-radius:14px;overflow:hidden;background:var(--card)}.grid img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#fff}"
       ".grid div{padding:12px;font-size:14px}.grid strong{display:block;font-size:15px;margin-bottom:4px}.grid small{color:var(--mu);display:block}"
       ".cta{display:inline-block;background:var(--fg);color:var(--bg);padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:650;margin:8px 0}"
       ".list{columns:2 300px;padding-left:18px}.list li{margin:4px 0;break-inside:avoid}</style>")


def load():
    works = json.loads((ROOT / "plans/works.json").read_text())["works"]
    sheets = json.loads((ROOT / "assets/plans-archive/v1/index.json").read_text())
    items = json.loads((ROOT / "plans/catalog.json").read_text())["items"]
    out = []
    for w in works:
        if not SAFE.match(w.get("id", "")):
            continue
        pre = tuple(w.get("prefixes") or ())
        s = [x for x in sheets if not items.get(x["id"], {}).get("hide") and SAFE.match(x["id"]) and str(x.get("preview", "")).startswith("/assets/")
             and (x["id"] in (w.get("files") or []) or (pre and x["name"].startswith(pre)))]
        if s:
            out.append((w, sorted(s, key=lambda x: (list(DRAW).index(x.get("drawing")) if x.get("drawing") in DRAW else 9, x["name"]))))
    return sorted(out, key=lambda t: t[0]["es"].lower())


PEOPLE = {"Antemio de Tralles": "Anthemius of Tralles", "Isidoro de Mileto": "Isidore of Miletus", "Ictino": "Ictinus", "Calícrates": "Callicrates",
          "Libón de Élide": "Libon of Elis", "Miguel Ángel": "Michelangelo", "Cesare Cesariano (dibujante)": "Cesare Cesariano (draughtsman)"}
CREDITS = {"Dibujo propio de Blackline CAD": "Original drawing by Blackline CAD", "Lámina histórica": "Historical sheet"}


def person(a, es):
    """Un solo idioma por página: resuelve «español / English» y traduce los nombres."""
    a = str(a or "")
    if es:
        a = a.replace("Ictino y Calícrates / Ictinus & Callicrates", "Ictino y Calícrates")
        return re.sub(r"\((\w+) / [\w ]+\)", r"(\1)", a)
    a = a.replace("Ictino y Calícrates / Ictinus & Callicrates", "Ictino y Calícrates")
    a = re.sub(r"\(\w+ / ([\w ]+)\)", r"(\1)", a).replace("(atribución)", "(attributed)")
    if a.startswith("Antemio"): a = a.replace(" e ", " and ")
    a = re.sub(r" y (?=[A-ZÁÉÍÓÚ])", " and ", a)
    for k, v in PEOPLE.items(): a = a.replace(k, v)
    return a


def fit(limit, *options):
    """La primera versión que entra en el ancho que muestran los buscadores."""
    return next((o for o in options if len(o) <= limit), options[-1])


def head(L, title, desc, path, alt_es, alt_en, image=None, ld=None):
    canon = BASE + path
    t = ['<!doctype html><html lang="%s"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' % L,
         "<title>%s</title>" % E(title), '<meta name="description" content="%s">' % E(desc), '<meta name="robots" content="index,follow">',
         '<link rel="canonical" href="%s">' % canon, '<link rel="alternate" hreflang="es" href="%s">' % (BASE + alt_es),
         '<link rel="alternate" hreflang="en" href="%s">' % (BASE + alt_en), '<link rel="alternate" hreflang="x-default" href="%s">' % (BASE + alt_es),
         '<link rel="icon" href="/assets/icons/icon-192.png">', '<meta property="og:type" content="article">', '<meta property="og:site_name" content="Blackline Plans">',
         '<meta property="og:title" content="%s">' % E(title), '<meta property="og:description" content="%s">' % E(desc), '<meta property="og:url" content="%s">' % canon]
    if image:
        t.append('<meta property="og:image" content="%s"><meta name="twitter:card" content="summary_large_image">' % E(BASE + image))
    if ld:
        t.append('<script type="application/ld+json">%s</script>' % json.dumps(ld, ensure_ascii=False).replace("</", "<\\/"))
    t.append('<script src="/assets/cad-analytics.js" defer></script>' + CSS + '<script defer src="/assets/mind-link.js?v=2"></script></head><body>')
    es = L == "es"
    t.append('<header><a class="brand" href="/plans/%s">BLACKLINE <b>PLANS</b></a><nav><a href="%s">%s</a><a href="/blocks/">%s</a><a href="/convert/%s">Blackline Convert</a><a href="/os/" title="Blackline OS">OS</a><a href="%s" hreflang="%s" lang="%s">%s</a></nav></header>'
             % ("" if es else "?lang=en", "/plans/obras" if es else "/plans/works", "Obras" if es else "Works", "Biblioteca CAD" if es else "CAD Library",
                "" if es else "?lang=en", alt_en if es else alt_es, "en" if es else "es", "en" if es else "es", "English" if es else "Español"))
    return "".join(t)


def foot(L):
    es = L == "es"
    return ('<footer><a href="/plans/%s">Blackline Plans</a><a href="/blocks/">%s</a><a href="/convert/%s">Blackline Convert</a><a href="/">CAD2D3D BIM</a><a href="/legal">%s</a></footer></body></html>\n'
            % ("" if es else "?lang=en", "Biblioteca CAD" if es else "CAD Library", "" if es else "?lang=en", "Legal y privacidad" if es else "Legal and privacy"))


def work_page(w, sheets, L, others):
    es = L == "es"
    name = w["es"] if es else w["en"]
    names = [person(a, es) for a in w.get("authors") or []]
    authors = ", ".join(names)
    place = w.get("place") if es else w.get("placeEn") or w.get("place")
    date = w.get("date") if es else w.get("dateEn") or w.get("date")
    kinds = []
    for x in sheets:
        k = DRAW.get(x.get("drawing"), ("Lámina", "Sheet"))[0 if es else 1]
        if k not in kinds:
            kinds.append(k)
    kinds_txt = ", ".join(k.lower() for k in kinds)
    bits = [b for b in (authors, place, date) if b]
    title = fit(65, "%s: %s | Blackline Plans" % (name, kinds_txt), "%s: %s | Blackline" % (name, kinds_txt), "%s: %s" % (name, kinds_txt), "%s | Blackline Plans" % name)
    n = "%d lámina%s" % (len(sheets), "" if len(sheets) == 1 else "s") if es else "%d sheet%s" % (len(sheets), "" if len(sheets) == 1 else "s")
    end = "%s (%s) para descargar gratis, con créditos y licencia." % (n, kinds_txt) if es else "%s (%s) to download for free, with credits and licence." % (n, kinds_txt)
    about = lambda b: "%s%s. " % (name, " — " + " · ".join(b) if b else "")
    desc = fit(158, about(bits) + end, about(bits) + (n + (" para descargar gratis." if es else " to download for free.")), about(bits[:1]) + end, about([]) + end)
    p_es, p_en = "/plans/obra/" + w["id"], "/plans/work/" + w["id"]
    path = p_es if es else p_en
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": name, "url": BASE + path, "inLanguage": L, "description": desc,
           "isPartOf": {"@type": "WebSite", "name": "Blackline Plans", "url": BASE + "/plans/"},
           "about": {"@type": "LandmarksOrHistoricalBuildings" if w.get("cat") != "house" else "House", "name": name,
                     **({"address": place} if w.get("place") else {}), **({"architect": [{"@type": "Person", "name": a} for a in names]} if w.get("authors") else {})},
           "hasPart": [{"@type": "ImageObject", "contentUrl": BASE + x["preview"], "name": x["name"] if es else x.get("en") or x["name"],
                        **({"license": x["licenseUrl"]} if x.get("licenseUrl") else {}), **({"creditText": x["credit"] if es else CREDITS.get(x["credit"], x["credit"])} if x.get("credit") else {}),
                        "acquireLicensePage": x.get("source") or BASE + "/legal"} for x in sheets]},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Blackline Plans", "item": BASE + "/plans/"},
              {"@type": "ListItem", "position": 2, "name": "Obras" if es else "Works", "item": BASE + ("/plans/obras" if es else "/plans/works")},
              {"@type": "ListItem", "position": 3, "name": name, "item": BASE + path}]}]
    t = [head(L, title, desc, path, p_es, p_en, sheets[0]["preview"], ld), "<main>"]
    t.append('<p class="crumb"><a href="/plans/%s">Blackline Plans</a> › <a href="%s">%s</a> › %s</p>' % ("" if es else "?lang=en", "/plans/obras" if es else "/plans/works", "Obras" if es else "Works", E(name)))
    t.append("<h1>%s</h1>" % E(name))
    meta = []
    if authors: meta.append(("Autor" if es else "Author") + ("es" if es and len(w["authors"]) > 1 else "s" if not es and len(w["authors"]) > 1 else "") + ": " + authors)
    if w.get("place"): meta.append(("Lugar: " if es else "Place: ") + place)
    if w.get("date"): meta.append(("Fecha: " if es else "Date: ") + date)
    if w.get("period") in PERIOD: meta.append(("Época: " if es else "Period: ") + PERIOD[w["period"]][0 if es else 1])
    if w.get("cat") in CAT: meta.append(("Tipología: " if es else "Type: ") + CAT[w["cat"]][0 if es else 1])
    t.append('<p class="meta">%s</p>' % E(" · ".join(meta)))
    note = w.get("noteEs" if es else "noteEn")
    if note: t.append("<p>%s</p>" % E(note))
    t.append("<p>%s</p>" % E(("Láminas de %s disponibles en Blackline Plans: %s. Abrí cada una en la biblioteca para verla en grande, medir y descargar." % (name, kinds_txt)) if es else
                            ("Sheets of %s available in Blackline Plans: %s. Open each one in the library to view it large, measure and download." % (name, kinds_txt))))
    t.append('<a class="cta" href="/plans/?sheet=%s%s">%s</a>' % (E(sheets[0]["id"]), "" if es else "&amp;lang=en", "Abrir en Blackline Plans →" if es else "Open in Blackline Plans →"))
    t.append('<ul class="grid">')
    for x in sheets:
        nm = x["name"] if es else x.get("en") or x["name"]
        cred = " · ".join(b for b in (person(x.get("author"), es), ("Créditos: " if es else "Credit: ") + (x["credit"] if es else CREDITS.get(x["credit"], x["credit"])) if x.get("credit") else "", x.get("license")) if b)
        src = ' · <a href="%s" rel="nofollow noopener">%s</a>' % (E(x["source"]), "Fuente" if es else "Source") if str(x.get("source", "")).startswith("https://") else ""
        t.append('<li><a href="/plans/?sheet=%s%s"><img src="%s" alt="%s" loading="lazy" decoding="async"></a><div><strong>%s</strong><small>%s%s</small></div></li>'
                 % (E(x["id"]), "" if es else "&amp;lang=en", E(x["preview"]), E(nm), E(nm), E(cred), src))
    t.append("</ul>")
    if w.get("source", "").startswith("https://"):
        t.append('<p class="meta">%s <a href="%s" rel="nofollow noopener">%s</a></p>' % ("Referencia documental:" if es else "Documentary reference:", E(w["source"]), E(re.sub(r"^https://(www\.)?", "", w["source"]).split("/")[0])))
    if others:
        t.append("<h2>%s</h2><ul class=\"list\">" % ("Otras obras" if es else "Other works"))
        for o in others:
            t.append('<li><a href="%s/%s">%s</a></li>' % ("/plans/obra" if es else "/plans/work", o["id"], E(o["es"] if es else o["en"])))
        t.append("</ul>")
    t.append("</main>" + foot(L))
    return "".join(t)


def hub(L, rows):
    es = L == "es"
    title = "Obras de arquitectura: plantas, cortes y alzados | Blackline" if es else "Architectural works: plans, sections, elevations | Blackline"
    desc = ("%d obras de arquitectura, del antiguo Egipto y Grecia al movimiento moderno, con plantas, cortes y alzados para estudiar y descargar." % len(rows)
            if es else "%d architectural works, from ancient Egypt and Greece to the Modern Movement, with plans, sections and elevations to study and download." % len(rows))
    path = "/plans/obras" if es else "/plans/works"
    t = [head(L, title, desc, path, "/plans/obras", "/plans/works", rows[0][1][0]["preview"], {"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "url": BASE + path, "inLanguage": L}), "<main>"]
    t.append("<h1>%s</h1><p>%s</p>" % ("Obras de arquitectura" if es else "Architectural works", E(desc)))
    groups = {}
    for w, s in rows:
        groups.setdefault(w.get("period") if w.get("period") in PERIOD else "other", []).append((w, s))
    for per in list(PERIOD) + ["other"]:
        if per not in groups: continue
        t.append("<h2>%s</h2><ul class=\"list\">" % E(PERIOD[per][0 if es else 1] if per in PERIOD else ("Otras" if es else "Other")))
        for w, s in sorted(groups[per], key=lambda r: (r[0]["es"] if es else r[0]["en"]).lower()):
            au = ", ".join(person(a, es) for a in w.get("authors") or [])
            t.append('<li><a href="%s/%s">%s</a>%s</li>' % ("/plans/obra" if es else "/plans/work", w["id"], E(w["es"] if es else w["en"]), (" — " + E(au)) if au else ""))
        t.append("</ul>")
    t.append("</main>" + foot(L))
    return "".join(t)


def build():
    rows = load()
    files = {}
    for i, (w, s) in enumerate(rows):
        same = [r[0] for r in rows if r[0] is not w and (set(r[0].get("authors") or []) & set(w.get("authors") or []) or r[0].get("period") == w.get("period"))][:12]
        files["plans/obra/%s.html" % w["id"]] = work_page(w, s, "es", same)
        files["plans/work/%s.html" % w["id"]] = work_page(w, s, "en", same)
    files["plans/obras.html"] = hub("es", rows)
    files["plans/works.html"] = hub("en", rows)
    urls = ["/plans/obras", "/plans/works"] + [p for w, _ in rows for p in ("/plans/obra/" + w["id"], "/plans/work/" + w["id"])]
    files["sitemap-plans-pages.xml"] = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                        + "".join("<url><loc>%s</loc></url>\n" % E(BASE + u) for u in urls) + "</urlset>\n")
    return files


if __name__ == "__main__":
    files = build()
    check = "--check" in sys.argv
    # Las fechas las agrega scripts/page-dates.mjs después de generar.
    bare = lambda t: re.sub(r',\s*"dateModified":\s*"[\d-]+"|<lastmod>[^<]*</lastmod>', "", t)
    stale = [p for p, c in files.items() if not (ROOT / p).exists() or bare((ROOT / p).read_text()) != c]
    if check:
        if stale: raise SystemExit("Páginas de obras desactualizadas: python scripts/build-plan-pages.py")
    else:
        for d in ("plans/obra", "plans/work"):
            (ROOT / d).mkdir(exist_ok=True)
            for old in (ROOT / d).glob("*.html"):
                if str(old.relative_to(ROOT)) not in files: old.unlink()
        for p, c in files.items(): (ROOT / p).write_text(c)
        import subprocess; subprocess.run(["node", str(ROOT / "scripts/page-dates.mjs")], check=True)
        print(len(files), "archivos;", len(stale), "actualizados")
