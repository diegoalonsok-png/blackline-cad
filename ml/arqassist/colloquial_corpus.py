"""Deterministic Spanish colloquial intent corpus; no geometry claims.
Run: python ml/arqassist/colloquial_corpus.py --output colloquial.jsonl
Labels match train_intents.py. Split by phrase family before augmentation.
"""
import argparse
import json
import random
from pathlib import Path

TRAIN = {
    "house": ["haceme una casa de {a} metros con {n} piezas y {b} baños", "quiero una vivienda en ele de {a} m2 con pileta", "armame una casa de {n} cuartos con garage y patio", "dibujame una casa pb de {a} mts con cocina comedor"],
    "suite": ["una pieza de {w} por {d} con baño propio", "haceme {n} cuartos cada uno con su baño", "dorm ppal de {w} x {d} con baño privado"],
    "bedroom": ["haceme {n} piezas de {w} por {d}", "armame un cuarto de {w}x{d} con placar", "quiero una abitacion de {w} por {d} con cama"],
    "bathroom": ["haceme un bañito de {w} x {d}", "poneme un baño de {w} por {d} con ducha", "armame un toilette con bacha e inodoro"],
    "kitchen": ["haceme una cocina de {w} por {d} con mesada", "quiero una cosina con isla y heladera", "armame una cocina americana con barra"],
    "living": ["haceme un liv comedor de {w} x {d}", "armame una sala con sillones y mesa", "quiero un estar de {w} por {d} con ventanal"],
    "catalogue": ["mostrame modelos de casas de {a} metros", "buscame planos de {n} dormitorios", "quiero ver ejemplos de baños de {w} por {d}"],
    "unsupported": ["corre la pared {w} metros", "agranda las ventanas {w} metros", "diseñame una escuela de {n} aulas", "haceme un edificio de {n} pisos", "renderizame la fachada", "calcula una viga de {w} metros"],
}
HOLDOUT = {
    "house": ["necesito una casita con {n} piezas y {b} sanitarios", "proyectame una vivienda en u de {a} metros cuadrados"],
    "suite": ["dibujame una recamara con su propio sanitario", "cuarto de {w} por {d} con baño exclusivo"],
    "bedroom": ["una recamara de {w} por {d} para dormir", "dibujame {n} dormitorios con ropero"],
    "bathroom": ["necesito un sanitario chiquito de {w} por {d}", "un aseo con lavamanos y retrete"],
    "kitchen": ["dibujame una cocina abierta con encimera", "necesito un espacio para cocinar de {w} por {d}"],
    "living": ["proyectame una sala de estar con sofá", "un salón comedor de {w} por {d}"],
    "catalogue": ["enseñame ejemplos de viviendas", "busca referencias de cocinas"],
    "unsupported": ["quita la puerta del fondo", "proyectame un hospital con {n} consultorios"],
}

def generate(templates, count, seed, split):
    rng = random.Random(seed)
    families = [(label, i, form) for label, forms in templates.items() for i, form in enumerate(forms)]
    seen = set()
    rows = []
    # Vary surface forms, not labels. No claim of independent authored samples.
    for _ in range(count * 100):
        label, i, form = rng.choice(families)
        q = form.format(a=rng.randrange(60, 301), n=rng.randint(1, 8), b=rng.randint(1, 5),
                        w=rng.choice(["1,50", "2", "2,50", "3", "3,50", "4", "5", "6"]),
                        d=rng.choice(["2", "2,50", "3", "4", "5", "6", "7"]))
        q = rng.choice(["", "por favor ", "che ", "hola, ", "si podes "]) + q
        q += rng.choice(["", " porfa", " gracias", ".", "!", " para un proyecto", " si es posible"])
        if rng.random() < .2:
            q = q.upper()
        if q.casefold() in seen:
            continue
        seen.add(q.casefold())
        rows.append({"prompt": q, "label": label, "split": split, "family": f"{split}:{label}:{i}"})
        if len(rows) == count:
            return rows
    raise ValueError(f"Only {len(rows)} distinct examples available; reduce count")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--output", default="colloquial.jsonl")
    p.add_argument("--count", type=int, default=10000)
    p.add_argument("--holdout", type=int, default=500)
    args = p.parse_args()
    train = generate(TRAIN, args.count, 17, "train")
    test = generate(HOLDOUT, args.holdout, 31, "holdout")
    assert not ({r["prompt"].casefold() for r in train} & {r["prompt"].casefold() for r in test})
    Path(args.output).write_text("".join(json.dumps(r, ensure_ascii=False)+"\n" for r in train+test), encoding="utf-8")
    print(json.dumps({"train": len(train), "holdout": len(test), "synthetic": True}))
if __name__ == "__main__":
    main()
