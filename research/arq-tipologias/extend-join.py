"""Une las tipologías nuevas (extend.js) al índice publicado, en el mismo orden de programas, sin tocar las existentes."""
import glob, json, pathlib
OUT = pathlib.Path(__file__).resolve().parents[2] / "assets/arq-tipologias/v1"
index = json.loads((OUT / "index.json").read_text())
have = {x["code"] for x in index}
new = [r for f in sorted(glob.glob("/tmp/arq-tipologias/index-*.json")) for r in json.load(open(f)) if r["code"] not in have]
new = [r for r in new if all((OUT / (r["code"] + e)).exists() for e in (".json", ".jpg", ".webp", ".dwg", ".dxf.gz"))]
(OUT / "index.json").write_text(json.dumps(index + sorted(new, key=lambda r: (r["program"], r["area"], r["code"])), ensure_ascii=False, separators=(",", ":")))
print(len(new), "sumadas;", len(index) + len(new), "en total")
