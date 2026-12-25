#!/usr/bin/env python3
"""Páginas indexables por categoría de Blackline Blocks (ES /blocks/categoria/, EN /blocks/category/).

Lee las instantáneas scripts/data/blocks-snapshot-{es,en}.json (ver extract-block-snapshot.cjs)
y genera una página por categoría con sus bloques, el índice /blocks/categorias y /blocks/categories,
y sitemap-blocks-pages.xml. Uso: python scripts/build-block-pages.py
"""
import json, re, html
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://blackline-cad.org"
E = lambda s: html.escape(str(s or ""), quote=True)

# clave del catálogo: (slug ES, slug EN, título ES, título EN, texto ES, texto EN)
CATS = {
 "bath": ("artefactos-sanitarios", "bathroom-fixtures", "Bloques CAD de artefactos sanitarios", "Bathroom fixture CAD blocks",
          "Inodoros, bidés, lavatorios, bañeras, duchas y mamparas en planta y vista, a escala real, para baños de vivienda y públicos.",
          "Toilets, bidets, basins, bathtubs, showers and screens in plan and elevation, at real scale, for home and public bathrooms."),
 "kitchen": ("equipamiento-cocina", "kitchen-equipment", "Bloques CAD de cocina", "Kitchen CAD blocks",
             "Mesadas, anafes, hornos, heladeras, piletas y muebles de cocina en planta y vista.",
             "Countertops, hobs, ovens, fridges, sinks and kitchen cabinets in plan and elevation."),
 "furniture": ("mobiliario", "furniture", "Bloques CAD de mobiliario", "Furniture CAD blocks",
               "Muebles para estar, comedor y salas, listos para amueblar una planta.", "Living, dining and lounge furniture, ready to furnish a plan."),
 "bed": ("dormitorios", "bedrooms", "Bloques CAD de dormitorio", "Bedroom CAD blocks",
         "Camas, mesas de luz, placares y armarios en planta.", "Beds, nightstands and wardrobes in plan."),
 "office": ("oficinas", "offices", "Bloques CAD de oficina", "Office CAD blocks",
            "Escritorios, puestos de trabajo, sillas de oficina y equipos electrónicos.", "Desks, workstations, office chairs and electronics."),
 "doors": ("puertas", "doors", "Bloques CAD de puertas", "Door CAD blocks",
           "Puertas simples, dobles, corredizas y vaivén con su barrido, en planta y vista.", "Single, double, sliding and swing doors with their swing arc, in plan and elevation."),
 "windows": ("ventanas", "windows", "Bloques CAD de ventanas y cerramientos", "Window and glazing CAD blocks",
             "Ventanas, paños fijos, corredizas y cerramientos vidriados.", "Windows, fixed panes, sliders and glazed enclosures."),
 "sofas": ("sillones-sofas", "sofas-armchairs", "Bloques CAD de sillones y sofás", "Sofa and armchair CAD blocks",
           "Sofás, sillones, chaises y esquineros en planta y vista.", "Sofas, armchairs, chaises and corner units in plan and elevation."),
 "chairs": ("sillas", "chairs", "Bloques CAD de sillas", "Chair CAD blocks", "Sillas de comedor, banquetas y sillas de diseño.", "Dining chairs, stools and design chairs."),
 "tables": ("mesas", "tables", "Bloques CAD de mesas", "Table CAD blocks", "Mesas de comedor, ratonas, de reunión y de trabajo con sillas.", "Dining, coffee, meeting and work tables with chairs."),
 "land": ("vegetacion-exterior", "landscape", "Bloques CAD de vegetación y exterior", "Landscape CAD blocks",
          "Árboles, arbustos, palmeras y equipamiento exterior en planta y alzado.", "Trees, shrubs, palms and outdoor equipment in plan and elevation."),
 "vehicle": ("vehiculos", "vehicles", "Bloques CAD de vehículos y maquinaria", "Vehicle and machinery CAD blocks",
             "Autos, camionetas, camiones, motos, bicicletas y maquinaria de obra en planta y vista.", "Cars, vans, trucks, motorcycles, bikes and construction machinery in plan and side view."),
 "people": ("personas", "people", "Bloques CAD de personas", "People CAD blocks",
            "Personas sentadas, caminando, leyendo o trabajando, en planta y vista, para dar escala al dibujo.", "People sitting, walking, reading or working, in plan and elevation, to give scale to a drawing."),
 "symbols": ("simbologia-instalaciones", "symbols-services", "Simbología e instalaciones en CAD", "CAD symbols and building services",
             "Símbolos eléctricos, sanitarios y de incendio, flechas, norte y rótulos.", "Electrical, plumbing and fire symbols, arrows, north signs and title marks."),
 "bathplans": ("plantas-banos", "bathroom-plans", "Plantas de baños en CAD", "Bathroom floor plans in CAD",
               "Baños completos amueblados en planta, de toilettes a baños principales y accesibles.", "Complete furnished bathroom plans, from powder rooms to main and accessible bathrooms."),
 "kitchenplans": ("plantas-cocinas", "kitchen-plans", "Plantas de cocinas en CAD", "Kitchen floor plans in CAD",
                  "Cocinas en línea, en L, en U y con isla, amuebladas y acotadas.", "Galley, L-shaped, U-shaped and island kitchens, furnished and dimensioned."),
 "bedplans": ("plantas-dormitorios", "bedroom-plans", "Plantas de dormitorios en CAD", "Bedroom floor plans in CAD",
              "Dormitorios amueblados en planta, simples y en suite.", "Furnished bedroom plans, single and en suite."),
 "houseplans": ("plantas-viviendas", "house-plans", "Plantas de viviendas en CAD", "House floor plans in CAD",
                "Plantas de casas y departamentos de distintas superficies para estudiar y usar de base.", "House and apartment plans of different sizes to study and use as a base."),
 "roomplans": ("plantas-ambientes", "room-plans", "Plantas de ambientes en CAD", "Room plans in CAD",
               "Lavaderos, estares, comedores y otros ambientes amueblados.", "Laundries, living rooms, dining rooms and other furnished rooms."),
 "models3d": ("modelos-3d", "3d-models", "Modelos 3D de diseño gratis", "Free 3D design models",
              "Muebles y objetos 3D en GLB con texturas, para visualización y render.", "3D furniture and objects in GLB with textures, for visualization and rendering."),
 "doors3d": ("puertas-3d", "3d-doors", "Puertas 3D", "3D doors", "Puertas en 3D para modelos arquitectónicos.", "3D doors for architectural models."),
 "windows3d": ("ventanas-3d", "3d-windows", "Ventanas y cerramientos 3D", "3D windows and glazing", "Ventanas y cerramientos en 3D para modelos arquitectónicos.", "3D windows and glazing for architectural models."),
}

CSS = ("<style>:root{color-scheme:light dark;--bg:#fff;--fg:#14171b;--mu:#5d6470;--bd:#dde0e6;--card:#f6f7f9;--ac:#2f6fd0}"
       "@media(prefers-color-scheme:dark){:root{--bg:#1a1d21;--fg:#f2f3f5;--mu:#b3bac4;--bd:#39414b;--card:#22272e;--ac:#7fb0ff}}"
       "*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg);color:var(--fg)}"
       "a{color:var(--ac)}header,footer{display:flex;gap:18px;flex-wrap:wrap;align-items:center;padding:14px 5%;border-bottom:1px solid var(--bd)}"
       "footer{border:0;border-top:1px solid var(--bd);font-size:14px;margin-top:40px}header .brand{font-weight:850;text-decoration:none;color:var(--fg);letter-spacing:-.5px}"
       "header .brand b{color:#4385e9}header nav{margin-left:auto;display:flex;gap:14px;flex-wrap:wrap;font-size:14px}"
       "main{max-width:1200px;margin:auto;padding:24px 5%}.crumb{font-size:14px;color:var(--mu)}h1{font-size:clamp(30px,4vw,46px);line-height:1.1;letter-spacing:-.03em;margin:10px 0}"
       ".meta{color:var(--mu)}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin:22px 0;padding:0;list-style:none}"
       ".grid li{border:1px solid var(--bd);border-radius:12px;overflow:hidden;background:var(--card)}.grid img{display:block;width:100%;aspect-ratio:1;object-fit:contain;background:#fff;padding:8px}"
       ".grid div{padding:10px;font-size:13px}.grid strong{display:block;font-size:14px;margin-bottom:2px}.grid small{color:var(--mu);display:block}"
       ".cta{display:inline-block;background:var(--fg);color:var(--bg);padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:650;margin:8px 0}"
       ".list{columns:2 280px;padding-left:18px}.list li{margin:4px 0}</style>")


def head(L, title, desc, path, a_es, a_en, image=None, ld=None):
    es = L == "es"
    t = ['<!doctype html><html lang="%s"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' % L,
         "<title>%s</title>" % E(title), '<meta name="description" content="%s">' % E(desc), '<meta name="robots" content="index,follow">',
         '<link rel="canonical" href="%s">' % (BASE + path), '<link rel="alternate" hreflang="es" href="%s">' % (BASE + a_es),
         '<link rel="alternate" hreflang="en" href="%s">' % (BASE + a_en), '<link rel="alternate" hreflang="x-default" href="%s">' % (BASE + a_es),
         '<link rel="icon" href="/assets/icons/icon-192.png"><meta property="og:type" content="website"><meta property="og:site_name" content="Blackline Blocks">',
         '<meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s">' % (E(title), E(desc), E(BASE + path))]
    if image: t.append('<meta property="og:image" content="%s">' % E(BASE + image))
    if ld: t.append('<script type="application/ld+json">%s</script>' % json.dumps(ld, ensure_ascii=False).replace("</", "<\\/"))
    t.append('<script src="/assets/cad-analytics.js" defer></script>' + CSS + '<script defer src="/assets/mind-link.js?v=2"></script></head><body>')
    t.append('<header><a class="brand" href="/blocks/%s">BLACKLINE <b>BLOCKS</b></a><nav><a href="%s">%s</a><a href="/plans/%s">Blackline Plans</a><a href="/convert/%s">Blackline Convert</a><a href="/os/" title="Blackline OS">OS</a><a href="%s" hreflang="%s" lang="%s">%s</a></nav></header>'
             % ("" if es else "?lang=en", "/blocks/categorias" if es else "/blocks/categories", "Categorías" if es else "Categories", "" if es else "?lang=en",
                "" if es else "?lang=en", a_en if es else a_es, "en" if es else "es", "en" if es else "es", "English" if es else "Español"))
    return "".join(t)


def foot(L):
    es = L == "es"
    return ('<footer><a href="/blocks/%s">Blackline Blocks</a><a href="/plans/%s">Blackline Plans</a><a href="/convert/%s">Blackline Convert</a><a href="/">CAD2D3D BIM</a><a href="/legal">%s</a></footer></body></html>\n'
            % ("" if es else "?lang=en", "" if es else "?lang=en", "" if es else "?lang=en", "Legal y privacidad" if es else "Legal and privacy"))


def clean(items):
    seen, out = set(), []
    for x in items:
        k = (x.get("n"), x.get("img"), x.get("d"))
        if not x.get("n") or k in seen: continue
        seen.add(k)
        if not re.match(r"^/(assets|blocks)/[\w./-]+$", x.get("img") or ""): x["img"] = ""
        out.append(x)
    return out


# En la instantánea, src trae el nombre en el otro idioma o, si lo hay, el crédito: sólo se muestra el crédito.
SNAP = {l: json.loads((ROOT / ("scripts/data/blocks-snapshot-%s.json" % l)).read_text()) for l in ("es", "en")}
NAMES = {x["n"] for s in SNAP.values() for v in s.values() for x in v["items"]}
CREDIT = {x["img"]: x["src"] for x in (x for v in SNAP["es"].values() for x in v["items"]) if x.get("img") and x.get("src") and x["src"] not in NAMES}
EN = {"trazado arquitectónico propio": "original architectural drawing", "Colección Olimpiadas · dibujos originales aportados por el usuario": "Original drawings contributed by the owner",
      "Modelo arquitectónico conceptual": "Conceptual architectural model", "PRO · disponible en CAD2D3D": "PRO · available in CAD2D3D", "Referencia preliminar · verificar medidas": "Preliminary reference · verify dimensions"}


def credit(x, es):
    c = x.get("src") if x.get("src") not in NAMES else ""
    c = CREDIT.get(x.get("img")) or c or ""
    c = c.replace("texturas reducidas / textures resized", "texturas reducidas" if es else "textures resized").replace("Unknown author Unknown author", "Autor desconocido" if es else "Unknown author")
    if not es:
        for k, v in EN.items(): c = c.replace(k, v)
    return c.replace("dibujos originales aportados por el usuario", "dibujos originales propios")


def page(key, L, data, cats):
    es = L == "es"
    s_es, s_en, t_es, t_en, d_es, d_en = CATS[key]
    items = clean(data[key]["items"])
    n = len(items)
    fmts = sorted({f for x in items for f in x.get("f", []) if f in ("DWG", "DXF", "GLB", "PDF", "SVG")}, key=["DWG", "DXF", "GLB", "PDF", "SVG"].index)
    ftxt = " y ".join([", ".join(fmts[:-1]), fmts[-1]]) if len(fmts) > 1 else (fmts[0] if fmts else "DXF")
    if not es: ftxt = ftxt.replace(" y ", " and ")
    h1 = (t_es + " gratis") if es else ("Free " + (t_en if t_en[1].isupper() else t_en[0].lower() + t_en[1:])) if not t_en.startswith("Free") else t_en
    if es and t_es.endswith("gratis"): h1 = t_es
    j = "en" if es else "in"
    title = next((o for o in ("%s %s %s | Blackline Blocks" % (h1, j, ftxt), "%s %s %s | Blackline" % (h1, j, ftxt), "%s %s %s" % (h1, j, ftxt)) if len(o) <= 65), "%s | Blackline Blocks" % h1)
    intro = d_es if es else d_en
    desc = ("%s %d recursos para descargar en %s, sin cuenta." % (intro, n, ftxt)) if es else ("%s %d resources to download in %s, no account needed." % (intro, n, ftxt))
    if len(desc) > 158: desc = "%s %s" % (intro, ("%d en %s, sin cuenta." if es else "%d in %s, no account.") % (n, ftxt))
    p_es, p_en = "/blocks/categoria/" + s_es, "/blocks/category/" + s_en
    path = p_es if es else p_en
    img = next((x["img"] for x in items if x["img"]), None)
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": h1, "url": BASE + path, "inLanguage": L, "description": desc,
           "isPartOf": {"@type": "WebSite", "name": "Blackline Blocks", "url": BASE + "/blocks/"}, "numberOfItems": n},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Blackline Blocks", "item": BASE + "/blocks/"},
              {"@type": "ListItem", "position": 2, "name": "Categorías" if es else "Categories", "item": BASE + ("/blocks/categorias" if es else "/blocks/categories")},
              {"@type": "ListItem", "position": 3, "name": h1, "item": BASE + path}]}]
    open_url = "/blocks/?category=%s%s" % (key, "" if es else "&amp;lang=en")
    t = [head(L, title, desc, path, p_es, p_en, img, ld), "<main>"]
    t.append('<p class="crumb"><a href="/blocks/%s">Blackline Blocks</a> › <a href="%s">%s</a> › %s</p>' % ("" if es else "?lang=en", "/blocks/categorias" if es else "/blocks/categories", "Categorías" if es else "Categories", E(h1)))
    t.append("<h1>%s</h1><p>%s</p>" % (E(h1), E(intro)))
    t.append('<p class="meta">%s</p>' % E(("%d recursos · formatos %s · gratis y sin cuenta" % (n, ftxt)) if es else ("%d resources · %s formats · free, no account" % (n, ftxt))))
    t.append('<a class="cta" href="%s">%s</a>' % (open_url, "Abrir y descargar en Blackline Blocks →" if es else "Open and download in Blackline Blocks →"))
    t.append('<ul class="grid">')
    for x in items:
        meta = " · ".join(b for b in (x.get("d"), credit(x, es), "/".join(f for f in x.get("f", []) if f in ("DWG", "DXF", "GLB"))) if b)
        im = '<img src="%s" alt="%s" loading="lazy" decoding="async">' % (E(x["img"]), E(x["n"])) if x["img"] else ""
        t.append('<li><a href="%s">%s</a><div><strong>%s</strong><small>%s</small></div></li>' % (open_url, im, E(x["n"]), E(meta)))
    t.append("</ul>")
    t.append("<h2>%s</h2><ol>%s</ol>" % ("Cómo se usan" if es else "How to use them",
             "".join("<li>%s</li>" % E(s) for s in ((["Abrí la categoría en Blackline Blocks.", "Elegí el bloque y descargalo en %s." % ftxt, "Insertalo en tu dibujo o abrilo directamente en CAD2D3D BIM."])
                                                     if es else ["Open the category in Blackline Blocks.", "Pick the block and download it in %s." % ftxt, "Insert it into your drawing or open it directly in CAD2D3D BIM."]))))
    t.append("<h2>%s</h2><ul class=\"list\">" % ("Otras categorías" if es else "Other categories"))
    for k in cats:
        if k != key:
            t.append('<li><a href="%s/%s">%s</a></li>' % ("/blocks/categoria" if es else "/blocks/category", CATS[k][0 if es else 1], E(CATS[k][2 if es else 3])))
    t.append("</ul></main>" + foot(L))
    return "".join(t)


def hub(L, data, cats):
    es = L == "es"
    title = "Bloques CAD gratis por categoría: DWG, DXF y 3D | Blackline" if es else "Free CAD blocks by category: DWG, DXF and 3D | Blackline Blocks"
    desc = ("Todas las categorías de Blackline Blocks: sanitarios, cocinas, muebles, puertas, ventanas, vegetación, vehículos, plantas de ambientes y modelos 3D."
            if es else "All Blackline Blocks categories: bathroom fixtures, kitchens, furniture, doors, windows, landscape, vehicles, room plans and 3D models.")
    path = "/blocks/categorias" if es else "/blocks/categories"
    t = [head(L, title, desc, path, "/blocks/categorias", "/blocks/categories", None, {"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "url": BASE + path, "inLanguage": L}), "<main>"]
    t.append("<h1>%s</h1><p>%s</p><ul class=\"list\">" % ("Bloques CAD por categoría" if es else "CAD blocks by category", E(desc)))
    for k in cats:
        t.append('<li><a href="%s/%s">%s</a> <small class="meta">(%d)</small></li>' % ("/blocks/categoria" if es else "/blocks/category", CATS[k][0 if es else 1], E(CATS[k][2 if es else 3]), len(clean(data[k]["items"]))))
    t.append("</ul></main>" + foot(L))
    return "".join(t)


def build():
    files = {}
    for L in ("es", "en"):
        data = json.loads((ROOT / ("scripts/data/blocks-snapshot-%s.json" % L)).read_text())
        cats = [k for k in CATS if data.get(k, {}).get("items")]
        for k in cats:
            files["blocks/%s/%s.html" % ("categoria" if L == "es" else "category", CATS[k][0 if L == "es" else 1])] = page(k, L, data, cats)
        files["blocks/%s.html" % ("categorias" if L == "es" else "categories")] = hub(L, data, cats)
    urls = sorted("/" + p[:-5] for p in files)
    files["sitemap-blocks-pages.xml"] = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                         + "".join("<url><loc>%s</loc></url>\n" % E(BASE + u) for u in urls) + "</urlset>\n")
    return files


if __name__ == "__main__":
    files = build()
    for d in ("blocks/categoria", "blocks/category"):
        (ROOT / d).mkdir(exist_ok=True)
        for old in (ROOT / d).glob("*.html"):
            if str(old.relative_to(ROOT)) not in files: old.unlink()
    for p, c in files.items(): (ROOT / p).write_text(c)
    import subprocess; subprocess.run(["node", str(ROOT / "scripts/page-dates.mjs")], check=True)
    print(len(files), "archivos")
