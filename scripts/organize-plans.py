"""Organiza Blackline Plans: autor, siglo, estilo, tipo de edificio y tipo de dibujo.

Lee el archivo histórico (assets/plans-archive/v1/index.json) y escribe plans/catalog.json,
que la página usa para ordenar. Nunca modifica ni borra las láminas originales.

Orden de confianza de cada dato:
  1. plans/works.json     obra documentada con fuente
  2. plans/curation.json  revisión visual hecha a mano ("set") y láminas excluidas ("hide")
  3. reglas automáticas sobre el título original (autor conocido, año, tipo)
Lo que no se puede saber queda "sin documentar": no se inventan autores ni fechas.

Uso: python scripts/organize-plans.py          escribe plans/catalog.json
     python scripts/organize-plans.py --check  falla si el catálogo quedó viejo
"""
import json, pathlib, re, sys, unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "plans/catalog.json"

AUTHORS = [  # (patrón en el título original, autor, año de respaldo)
    (r"onafowokan", "Michael Olutusen Onafowokan"), (r"grandjean de montigny", "Grandjean de Montigny"),
    (r"lutyens", "Edwin Lutyens"), (r"palladio", "Andrea Palladio"), (r"borromini", "Francesco Borromini"),
    (r"frank lloyd wright", "Frank Lloyd Wright"), (r"le corbusier", "Le Corbusier"), (r"mies van der rohe", "Ludwig Mies van der Rohe"),
    (r"ledoux", "Claude-Nicolas Ledoux"), (r"boull[ée]e", "Étienne-Louis Boullée"), (r"colen campbell", "Colen Campbell"),
    (r"brunelleschi", "Filippo Brunelleschi"), (r"bramante", "Donato Bramante"), (r"vignola", "Giacomo Barozzi da Vignola"),
    (r"christopher wren", "Christopher Wren"), (r"schinkel", "Karl Friedrich Schinkel"), (r"jn jques lequeu|lequeu", "Jean-Jacques Lequeu"),
    (r"abdel-moneim mustafa", "Abdel-Moneim Mustafa"), (r"dariush borbor", "Dariush Borbor"), (r"jorge rigamonti", "Jorge Rigamonti"),
    (r"j\.?l\.? ?springer", "Jan Springer"), (r"ed\.? cuypers", "Eduard Cuypers"), (r"sullivan", "Louis Sullivan"),
]
CATS = [
    ("religious", r"church|kirche|chapel|cathedral|abbey|abbaye|m[uü]nster|synagog|mosque|iglesia|catedral|abad[ií]a|bas[ií]lica|capilla|chiesa|[ée]glise"),
    ("temple", r"temple|templo|pantheon|parthenon"), ("hospital", r"hospital|asylum|infirmary|krankenhaus|lazaret|hôpital"),
    ("education", r"school|university|college|escuela|kindergarten"), ("library", r"library|biblioteca|biblioth"),
    ("transport", r"railway|station|terminal|airport"), ("public", r"theat(?:er|re)|teatro|town hall|court ?house|parliament|opera house|post office"),
    ("commercial", r"hotel|shop|winkel|bank"), ("industrial", r"factory|warehouse|f[aá]brica"),
    ("apartment", r"apartment|flat\b|row house"), ("office", r"\bbuilding.*(?:floor plan)|office|tower"),
    ("house", r"house|villa|maison|\bhaus\b|palais|palace|palazzo|residence|bungalow|cottage|mansion|castle|casa\b|vivienda|h[oô]tel d|hall\b|manor"),
]
DRAW = [
    ("section", r"cross.?section|longitudinal section|\bsection\b|\bcoupe\b|schnitt|\bcorte\b"),
    ("elevation", r"elevation|facade|façade|fachada|alzado|prospetto|fassade|voorgevel|ansicht"),
    ("floor", r"floor ?plan|ground ?plan|\bplans?\b|grundriss|\bplanta\b|pianta|floorplan"),
    ("detail", r"detail|detalle|dettagli"),
]
PERIOD_OF_CENTURY = {15: "renaissance", 16: "sixteenth", 17: "seventeenth", 18: "eighteenth", 19: "nineteenth", 20: "twentieth", 21: "contemporary"}
CENTURY_OF_PERIOD = {"egyptian": -1, "greek": -1, "persian": -1, "roman": 1, "nineteenth": 19, "eighteenth": 18,
                     # aproximado por estilo cuando la obra no tiene fecha documentada
                     "byzantine": 6, "preromanesque": 9, "romanesque": 12, "gothic": 13, "islamic": 14, "renaissance": 16,
                     "baroque": 17, "neoclassical": 18, "modern": 20, "contemporary": 21}
CENTURY_OF_AUTHOR = {"Filippo Brunelleschi": 15, "Leon Battista Alberti": 15, "Filarete": 15, "Andrea Palladio": 16, "Donato Bramante": 16,
                     "Miguel Ángel": 16, "Cesare Cesariano": 16, "Giacomo Barozzi da Vignola": 16, "Francesco Borromini": 17, "Guarino Guarini": 17,
                     "Gian Lorenzo Bernini": 17, "Christopher Wren": 17, "Michael Olutusen Onafowokan": 20, "Edwin Lutyens": 20,
                     "Frank Lloyd Wright": 20, "Le Corbusier": 20, "Ludwig Mies van der Rohe": 20, "Dariush Borbor": 20, "Jorge Rigamonti": 20, "Abdel-Moneim Mustafa": 20}
CENTURY_OF_SOURCE = [(r"moderne bauformen|chrysler|statler|roosevelt hotel|william penn hotel|beverly hotel|warwick-|ambassador hotel|astoria hotel|plaza hotel", 20)]
ROMAN = {"IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10, "XI": 11, "XII": 12, "XIII": 13, "XIV": 14, "XV": 15, "XVI": 16, "XVII": 17, "XVIII": 18, "XIX": 19, "XX": 20, "XXI": 21}

MODERN = {"Frank Lloyd Wright", "Le Corbusier", "Ludwig Mies van der Rohe", "Marcel Breuer", "Dariush Borbor", "Jorge Rigamonti", "Abdel-Moneim Mustafa", "Michael Olutusen Onafowokan"}
EARLY = r"chrysler|cincinnati union|moderne bauformen|edgewood|fajardo|government house, brisbane"


def century(year):
    return -1 if year < 0 else (year - 1) // 100 + 1


def century_of_text(text):
    """Siglo de una fecha escrita: «447–438 a. C.», «1570», «siglo XII»."""
    text = str(text or "")
    if re.search(r"a\. ?C|\bBC\b", text): return -1
    m = re.search(r"\b(1\d{3}|20[0-2]\d|[1-9]\d{2})\b", text)
    if m: return century(int(m.group(1)))
    m = re.search(r"siglos? ([IVX]+)", text)
    return ROMAN.get(m.group(1)) if m else None


def year_in_title(title):
    """Año de la lámina. Descarta números de inventario y fechas de digitalización."""
    t = re.sub(r"\b(?:LCCN|MET|DP|CH|sf|MM|NARA|WMS|MS|HAHL|L|V|M|B|JG|No\.?|RCE|SEATTLE|MOHAI)[ .-]?\d[\d.\-]*|\(CH[^)]*\)|\d{6,}|Gallica \d{4}-\d\d|btv1b\w+", " ", title)
    years = [int(y) for y in re.findall(r"(?<![\d.,/-])(1[4-9]\d\d|20[0-2]\d)(?![\d.,])", t)]
    return min(years) if years else None


def clean_title(name):
    s = name.replace("_", " ")
    s = re.sub(r"\s*(?:MET (?:DP|MM|sf)[\w -]*|\(CH [\d-]+\)|LCCN\d+|- DPLA - \w*|- NARA - \d*|Wellcome [LMV]\d+|- btv1b\w*(?: \(\d of \d\))?|- Yale Center.*|- NMH.*|\(SEATTLE \d+\)|\(MOHAI \d+\)|- Google Art Project)\s*$", "", s)
    s = re.sub(r"\s+Designed [Bb]y Michael Olutusen Onafowokan", " ·", s)
    return re.sub(r"\s+", " ", s).strip(" ·-") or name


def plain(s):
    return "".join(c for c in unicodedata.normalize("NFD", str(s or "")).lower() if unicodedata.category(c) != "Mn")


def distinct_houses():
    """Evita llenar la galería de plantas iguales: de cada tipo deja solo las que cambian de verdad
    en superficie o en proporción. El resto sigue disponible dentro del CAD."""
    import math
    rows = json.loads((ROOT / "assets/arq-tipologias/v1/index.json").read_text())
    like = {"linea": 0, "acuarela": 1, "color": 2, "tecnico": 3, "gris": 4}
    kept = []
    for x in sorted(rows, key=lambda x: (x["program"], like.get(x["style"], 5), x["area"], x["code"])):
        ratio = max(x["dims"]) / min(x["dims"])
        if all(k["program"] != x["program"] or math.hypot(math.log(x["area"] / k["area"]) / .15, math.log(ratio / r) / .30) >= 1 for k, r in kept):
            kept.append((x, ratio))
    return sorted(k["code"] for k, _ in kept)


def build():
    rows = json.loads((ROOT / "assets/plans-archive/v1/index.json").read_text())
    works = json.loads((ROOT / "plans/works.json").read_text())["works"]
    cur = json.loads((ROOT / "plans/curation.json").read_text())
    items = {}
    for x in rows:
        if x["id"] in cur["hide"]:
            items[x["id"]] = {"hide": True}
            continue
        name, fix = x["name"], cur["set"].get(x["id"], {})
        work = next((w for w in works if x["id"] in w["files"] or any(plain(fix.get("es") or name).startswith(plain(p)) for p in w["prefixes"])), None)
        out, title = {}, plain(name)
        # Autor
        author = fix.get("author") or x.get("author") or next((a for p, a in AUTHORS if re.search(plain(p), title)), "")
        # Fecha, siglo y estilo
        year = fix.get("year")
        period = (work or {}).get("period") or fix.get("period") or (x["period"] if x["period"] != "unknown" else "")
        if work: cent = century_of_text(work.get("date"))
        elif year: cent = century(year)
        else:
            year = None if fix else year_in_title(name)
            cent = century(year) if year else None
        approx = False
        if cent is None:
            who = (work or {}).get("authors") or [author]
            cent = next((CENTURY_OF_AUTHOR[a] for a in who if a in CENTURY_OF_AUTHOR), None) or next((c for p, c in CENTURY_OF_SOURCE if re.search(p, title)), None) or CENTURY_OF_PERIOD.get(period)
            approx = cent is not None
        if not period or period == "unknown": period = PERIOD_OF_CENTURY.get(cent, "unknown")
        # Siglo XX: movimiento moderno y contemporáneo por un lado; historicistas, art nouveau y art déco por otro
        if (cent or 0) >= 20:
            who = (work or {}).get("authors") or [author]
            early = re.search(EARLY, plain(name))
            modern = not early and (period in ("modern", "contemporary") or (year or 0) >= 1940 or any(n in MODERN for n in who))
            out["group"] = "modern" if modern else "early"
        # Tipo de edificio y de dibujo: solo se corrige lo no revisado
        kind, drawing = fix.get("cat"), fix.get("drawing")
        auto = not fix and not work and x["period"] == "unknown" and not x.get("author")
        if not kind and auto: kind = next((c for c, p in CATS if re.search(plain(p), title)), None)
        if not drawing and auto:
            hits = [k for k, p in DRAW if re.search(plain(p), title)]
            drawing = "floor" if "floor" in hits else hits[0] if hits else None
        out["name"] = fix.get("es") or (name if work else clean_title(name))
        if out["name"] == name: del out["name"]
        if author and author != x.get("author"): out["author"] = author
        if cent: out["century"] = cent
        if approx: out["approx"] = True
        if period != x["period"]: out["period"] = period
        if year and not work: out["date"] = str(year)
        if kind and kind != x["cat"]: out["cat"] = kind
        if drawing and drawing != x["drawing"]: out["drawing"] = drawing
        # Las láminas revisadas u obras documentadas abren cada siglo
        out["rank"] = 0 if work else 1 if fix else 2 if author else 3
        items[x["id"]] = out
    # Preserve technical review decisions, including sheets outside the archive.
    items = {key: dict(sorted(row.items())) for key, row in sorted(items.items())}
    for key, reason in cur.get("reviewHolds", {}).items():
        items.setdefault(key, {}).update(hide=True, reviewReason=reason)
    return json.dumps({"houses": distinct_houses(), "items": items, "schema": 1}, ensure_ascii=False, indent=2) + "\n"


SITEMAP = ROOT / "sitemap-plans.xml"


def sitemap(catalog):
    """Mapa de imágenes para buscadores: cada lámina visible de la galería."""
    from xml.sax.saxutils import escape
    items = json.loads(catalog)["items"]
    base = "https://blackline-cad.org"
    patio = json.loads((ROOT / "assets/atelier-patio/plans.json").read_text())
    imgs = [f"/assets/atelier-patio/{x['id']}.webp" for x in patio]
    imgs += [x["preview"] for x in json.loads((ROOT / "assets/plans-archive/v1/index.json").read_text()) if not items[x["id"]].get("hide")]
    imgs += [f"/assets/arq-tipologias/v1/{c}.jpg" for c in json.loads(catalog)["houses"]]
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n<url><loc>'
            + base + "/plans/</loc>\n" + "".join(f"<image:image><image:loc>{escape(base + i)}</image:loc></image:image>\n" for i in imgs[:1000]) + "</url>\n</urlset>\n")


if __name__ == "__main__":
    text = build()
    for path, want in ((SITEMAP, sitemap(text)),):
        if "--check" not in sys.argv: path.write_text(want)
        elif not path.exists() or path.read_text() != want: raise SystemExit(f"{path.name} desactualizado: python scripts/organize-plans.py")
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text() != text: raise SystemExit("plans/catalog.json desactualizado: python scripts/organize-plans.py")
    else:
        OUT.write_text(text)
        # Páginas indexables por obra (plans/obra, plans/work) y su sitemap
        import subprocess; subprocess.run([sys.executable, str(ROOT / "scripts/build-plan-pages.py")], check=True)
        data = json.loads(text)["items"].values()
        shown = [x for x in data if not x.get("hide")]
        print(len(json.loads(text)["houses"]), "viviendas distintas;", len(shown), "láminas visibles;", len(data) - len(shown), "excluidas;", sum("century" in x for x in shown), "con siglo")
