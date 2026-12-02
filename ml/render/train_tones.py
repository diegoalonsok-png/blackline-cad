"""Experimental 11-channel tonal CNN, compatible with the sketch-cnn-11 tensor layout.
Synthetic facade raster buffers only; analytic reference, not human visual ratings.
No CAD integration, user data, downloads, or paid inference.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import numpy as np
import torch
from torch import nn

SIZE = 48
Y, X = np.mgrid[:SIZE, :SIZE]
HATCH = ((X + 2 * Y) % 6 == 0).astype(np.float32)
q = np.arange(1, SIZE * SIZE + 1, dtype=np.uint64)
z = (q * np.uint64(0x9e3779b1)) & np.uint64(0xffffffff)
z ^= z >> np.uint64(16)
GRAIN = (z / 4294967295).astype(np.float32).reshape(SIZE, SIZE)
WASH = np.sin((X + Y) / 8).astype(np.float32)


class Sketch(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(nn.Conv2d(11, 12, 3, padding=1), nn.ReLU(),
                                 nn.Conv2d(12, 12, 3, padding=1), nn.ReLU(),
                                 nn.Conv2d(12, 1, 1), nn.Sigmoid())

    def forward(self, x):
        return self.net(x)


def scene(rng, family, style):
    ids = np.zeros((SIZE, SIZE), dtype=np.int32)
    top, bottom = int(rng.integers(5, 16)), int(rng.integers(35, 45))
    left, right = int(rng.integers(3, 11)), int(rng.integers(36, 46))
    ids[top:bottom, left:right] = 1
    if family == 1:
        ids[top:bottom, right-7:right] = 2
    elif family == 2:
        ids[top+8:bottom, left+9:left+15] = 2
    elif family == 3:
        ids[top:top+5, left:right] = 2
    for row in range(top + 7, bottom - 5, 9):
        for col in range(left + 4, right - 5, 9):
            ids[row:row+4, col:col+4] = 3
    ids[bottom-7:bottom, left+2:left+6] = 4
    mask = ids != 0
    edge = np.zeros_like(mask)
    edge[1:] |= ids[1:] != ids[:-1]
    edge[:-1] |= ids[:-1] != ids[1:]
    edge[:, 1:] |= ids[:, 1:] != ids[:, :-1]
    edge[:, :-1] |= ids[:, :-1] != ids[:, 1:]
    edge &= mask
    protected = ~mask | edge | (ids == 3) | (ids == 4)
    lum = np.array([1., rng.uniform(.35, .85), rng.uniform(.25, .75), .4, .35], dtype=np.float32)[ids]
    light = np.clip(rng.uniform(.35, .85) + rng.uniform(-.3, .3)*X/SIZE
                    + rng.uniform(-.2, .2)*Y/SIZE, .1, 1).astype(np.float32)
    light[~mask] = 1.
    light[ids == 2] *= .65
    features = np.zeros((11, SIZE, SIZE), np.float32)
    features[:7] = [light, lum, mask, edge, HATCH, GRAIN, WASH]
    features[7+style] = 1.
    # Original deterministic tone reference with styles ink, graphite, wash, clear line.
    density = [(.38,.22,.18,.035),(.45,.23,.12,.07),(.30,.35,.03,.09),(.27,.38,.02,.02)][style]
    dl, dm, dh, dn = density
    reference = np.clip(1-dl*(1-light)-dm*(1-lum)-dh*HATCH*(1-light)
                        +dn*(GRAIN-.5)+(.025*WASH if style==2 else 0),0,1)
    baseline = np.clip(.55*light+.45*lum,0,1)
    baseline[~mask] = 1.
    baseline[edge] = .16
    reference[protected] = baseline[protected]
    return features, reference[None].astype(np.float32), baseline[None].astype(np.float32), (~protected)[None]


def dataset(seed, count):
    rng = np.random.default_rng(seed)
    data = [scene(rng, i%4, (i//4)%4) for i in range(count)]
    return tuple(torch.from_numpy(np.stack(items)) for items in zip(*data))


def blend(prediction, base, eligible):
    # Match the existing experimental browser blender's bounded tone delta.
    return torch.where(eligible, (base + .2*(prediction-base).clamp(-30/255,30/255)).clamp(0,1), base)


@torch.no_grad()
def evaluate(model, data):
    model.eval()
    x, target, base, eligible = data
    pred = model(x)
    result = blend(pred, base, eligible)
    err = lambda p: float((p[eligible]-target[eligible]).abs().mean())
    return {"baseline_mae":err(base), "model_mae":err(result),
            "raw_prediction_mae":err(pred),
            "protected_pixels_changed":int((result[~eligible]!=base[~eligible]).sum()),
            "scenes":len(x), "eligible_pixels":int(eligible.sum())}


def quantize(model):
    out = Sketch()
    state, tensors = {}, {}
    for key, value in model.state_dict().items():
        a = value.detach().numpy()
        scale = max(float(np.abs(a).max())/127, 1e-8)
        packed = np.clip(np.rint(a/scale),-127,127).astype(np.int8)
        state[key] = torch.from_numpy(packed.astype(np.float32)*scale)
        tensors[key] = {"shape":list(a.shape),"scale":scale,
                        "data":base64.b64encode(packed.tobytes()).decode("ascii")}
    out.load_state_dict(state)
    return out, {"version":1,"arch":"sketch-cnn-11","tensors":tensors}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--salida", required=True)
    ap.add_argument("--epocas", type=int, default=12)
    ap.add_argument("--reanudar", help="Trusted local experimental state_dict")
    ap.add_argument("--train-seed", type=int, default=61201)
    ap.add_argument("--guard-seed", type=int, default=61204)
    a = ap.parse_args()
    if not 1 <= a.epocas <= 40:
        ap.error("epocas must be between 1 and 40")
    torch.set_num_threads(2)
    torch.manual_seed(61201)
    if len({a.train_seed, a.guard_seed, 61202, 61203}) != 4:
        ap.error("Training, selection, regression and fixed reference seeds must differ")
    train, val, test = dataset(a.train_seed,128), dataset(61202,32), dataset(61203,48)
    guard = dataset(a.guard_seed,64)
    model = Sketch()
    if a.reanudar:
        model.load_state_dict(torch.load(a.reanudar,map_location="cpu",weights_only=True))
    previous = {k:v.detach().clone() for k,v in model.state_dict().items()}
    prior_quant, _ = quantize(model)
    prior_guard = evaluate(prior_quant,guard)
    prior_fixed = evaluate(prior_quant,test)
    initial = evaluate(model,val)
    best = initial["model_mae"]
    state = {k:v.detach().clone() for k,v in model.state_dict().items()}
    opt = torch.optim.AdamW(model.parameters(),lr=.003)
    x,y,_,m = train
    history = []
    for epoch in range(a.epocas):
        model.train()
        for batch in torch.randperm(len(x)).split(8):
            pred=model(x[batch]); mask=m[batch]
            loss=(pred[mask]-y[batch][mask]).abs().mean()
            if not torch.isfinite(loss):
                raise RuntimeError("nonfinite loss")
            opt.zero_grad(); loss.backward(); opt.step()
        v=evaluate(model,val)
        history.append(v["model_mae"])
        if v["model_mae"] < best:
            best=v["model_mae"]
            state={k:t.detach().clone() for k,t in model.state_dict().items()}
    model.load_state_dict(state)
    quant, pack = quantize(model)
    candidate_guard = evaluate(quant,guard)
    candidate_fixed = evaluate(quant,test)
    # Fixed reference and fresh synthetic regression gate, not human photorealism.
    accepted = (best < initial["model_mae"] - 1e-6 and
                candidate_guard["model_mae"] < candidate_guard["baseline_mae"] and
                candidate_guard["model_mae"] <= prior_guard["model_mae"] and
                candidate_fixed["model_mae"] <= prior_fixed["model_mae"] and
                candidate_guard["protected_pixels_changed"] == 0 and
                candidate_fixed["protected_pixels_changed"] == 0)
    if not accepted:
        state = previous
        model.load_state_dict(state)
        quant, pack = quantize(model)
    result=evaluate(model,test)
    quantized=evaluate(quant,test)
    assert result["protected_pixels_changed"]==quantized["protected_pixels_changed"]==0
    root=Path(a.salida);root.mkdir(parents=True,exist_ok=True)
    torch.save(state,root/"render.pt")
    (root/"render-int8.json").write_text(json.dumps(pack),encoding="utf-8")
    report={"status":"synthetic analytic tone benchmark only; not visual quality or photorealism",
            "train_scenes":128,"validation_scenes":32,"test_scenes":48,
            "seeds":[a.train_seed,61202,61203,a.guard_seed],"epochs":a.epocas,"initial_validation":initial,
            "candidate_accepted":accepted,"resumed":bool(a.reanudar),
            "candidate_guard":candidate_guard,"previous_guard":prior_guard,
            "candidate_fixed_reference":candidate_fixed,"previous_fixed_reference":prior_fixed,
            "validation_history":history,"candidate_validation_mae":best,"selected_validation_mae":evaluate(model,val)["model_mae"],"test":result,
            "quantized_test":quantized,"auto_deploy":False,
            "sha256":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in root.iterdir() if p.is_file()}}
    (root/"report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(report,indent=2))


if __name__=="__main__":
    main()
