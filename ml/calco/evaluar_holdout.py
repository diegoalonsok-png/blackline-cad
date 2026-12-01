"""Compare frozen CalcoNet checkpoints on a synthetic holdout, never selecting weights."""
import argparse
import hashlib
import json
from pathlib import Path

import torch
from entrenar import CalcoNet, NCLASES, NOMBRES, Planos


def hashes(root):
    return {hashlib.sha256(p.read_bytes()).hexdigest()
            for p in (Path(root) / "imagenes").glob("*.jpg")}


def names(root):
    ns = sorted(p.stem for p in (Path(root) / "imagenes").glob("*.jpg"))
    if not ns or any(not (Path(root) / "mascaras" / (n + ".png")).is_file() for n in ns):
        raise ValueError("Holdout vacío o máscaras faltantes")
    return ns


def metrics(cm):
    inter = cm.diag().double()
    actual = cm.sum(dim=1).double()
    predicted = cm.sum(dim=0).double()
    union = actual + predicted - inter
    def ratio(n, d):
        return float(n / d) if d > 0 else None
    per = {name: {"iou": ratio(inter[i], union[i]),
                  "recall": ratio(inter[i], actual[i]),
                  "precision": ratio(inter[i], predicted[i]),
                  "pixels_reales": int(actual[i]),
                  "pixels_predichos": int(predicted[i])}
           for i, name in enumerate(NOMBRES)}
    valid = [per[n]["iou"] for n in NOMBRES[1:] if per[n]["pixels_reales"] > 0]
    return {"iou_medio_presente": sum(valid) / len(valid) if valid else None,
            "por_clase": per, "confusion": cm.tolist()}


@torch.no_grad()
def evaluate(path, loader):
    model = CalcoNet()
    model.load_state_dict(torch.load(path, map_location="cpu", weights_only=True))
    model.eval()
    cm = torch.zeros((NCLASES, NCLASES), dtype=torch.int64)
    for x, y in loader:
        if y.min() < 0 or y.max() >= NCLASES:
            raise ValueError("Clase inválida en máscara de evaluación")
        pred = model(x).argmax(1)
        cm += torch.bincount((NCLASES * y + pred).reshape(-1),
                             minlength=NCLASES ** 2).reshape(NCLASES, NCLASES)
    return {"sha256": hashlib.sha256(Path(path).read_bytes()).hexdigest(), **metrics(cm)}


def main():
    p = argparse.ArgumentParser()
    for key in ("datos", "entrenamiento", "base", "candidato", "salida"):
        p.add_argument("--" + key, required=True)
    p.add_argument("--lado", type=int, default=192)
    a = p.parse_args()
    if a.lado < 64 or a.lado % 32:
        p.error("Lado múltiplo de 32 y >=64")
    ns = names(a.datos)
    names(a.entrenamiento)
    if hashes(a.datos) & hashes(a.entrenamiento):
        raise ValueError("Imágenes duplicadas entre entrenamiento y holdout")
    loader = torch.utils.data.DataLoader(Planos(a.datos, ns, a.lado, False), batch_size=8)
    baseline, candidate = evaluate(a.base, loader), evaluate(a.candidato, loader)
    report = {"status": "synthetic holdout; not real CAD accuracy",
              "plantas": len(ns), "lado": a.lado,
              "base": baseline, "candidato": candidate,
              "promocion_automatica": False}
    Path(a.salida).write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
