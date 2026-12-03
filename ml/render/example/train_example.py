"""Blackline · Render IA por ejemplo (PyTorch).

(camera image, example painting) -> new painting of the camera image in the example's style.
Image only at inference: no geometry, no vertices, no C++.

Self-improvement: every run resumes the accepted checkpoint, trains on FRESH procedural
pairs, and is accepted only if it beats the previous model on a FIXED control set.
Exports int8 weights as a small JS file the browser worker runs locally (no server).
"""
import argparse, base64, json, math, struct, time, hashlib
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

STYLE_DIM = 64


def load_pairs(path):
    raw = Path(path).read_bytes()
    meta = json.loads(raw[:4096].decode().strip())
    W, H, N = meta["width"], meta["height"], meta["count"]
    a = np.frombuffer(raw, dtype=np.uint8, offset=4096).reshape(N, 3, H, W, 3)
    t = torch.from_numpy(a.copy()).permute(1, 0, 4, 2, 3).float().div(255)  # [3, N, C, H, W]
    return t[0], t[1], t[2]


class StyleEncoder(nn.Module):
    """Reads the example: per-level channel mean/std (texture, palette, line density) -> style code."""
    def __init__(self):
        super().__init__()
        ch = [3, 16, 32, 48, 64]
        self.convs = nn.ModuleList(nn.Conv2d(ch[i], ch[i + 1], 3, stride=2, padding=1) for i in range(4))
        self.head = nn.Sequential(nn.Linear(2 * (3 + 16 + 32 + 48 + 64), 128), nn.LeakyReLU(.2), nn.Linear(128, STYLE_DIM))

    def forward(self, x):
        feats = [torch.cat([x.mean((2, 3)), x.std((2, 3))], 1)]
        for c in self.convs:
            x = F.leaky_relu(c(x), .2)
            feats.append(torch.cat([x.mean((2, 3)), x.std((2, 3))], 1))
        return self.head(torch.cat(feats, 1))


class FiLMConv(nn.Module):
    """3x3 conv whose output is scaled/shifted by the style code."""
    def __init__(self, cin, cout, stride=1):
        super().__init__()
        self.conv = nn.Conv2d(cin, cout, 3, stride=stride, padding=1)
        self.film = nn.Linear(STYLE_DIM, 2 * cout)
        nn.init.zeros_(self.film.weight); nn.init.zeros_(self.film.bias)

    def forward(self, x, s):
        g, b = self.film(s).chunk(2, 1)
        return F.leaky_relu(self.conv(x) * (1 + g[:, :, None, None]) + b[:, :, None, None], .2)


class Painter(nn.Module):
    """Small U-Net, fully convolutional: runs at any resolution in the browser."""
    def __init__(self):
        super().__init__()
        self.e1 = FiLMConv(3, 24)
        self.e2 = FiLMConv(24, 40, 2)
        self.e3 = FiLMConv(40, 56, 2)
        self.e4 = FiLMConv(56, 64, 2)
        self.m1 = FiLMConv(64, 64)
        self.m2 = FiLMConv(64, 64)
        self.d3 = FiLMConv(64 + 56, 56)
        self.d2 = FiLMConv(56 + 40, 40)
        self.d1 = FiLMConv(40 + 24, 24)
        self.out = nn.Conv2d(24 + 3, 3, 3, padding=1)

    def forward(self, x, s):
        e1 = self.e1(x, s); e2 = self.e2(e1, s); e3 = self.e3(e2, s); e4 = self.e4(e3, s)
        m = self.m2(self.m1(e4, s), s) + e4
        up = lambda t, ref: F.interpolate(t, size=ref.shape[2:], mode="bilinear", align_corners=False)
        d3 = self.d3(torch.cat([up(m, e3), e3], 1), s)
        d2 = self.d2(torch.cat([up(d3, e2), e2], 1), s)
        d1 = self.d1(torch.cat([up(d2, e1), e1], 1), s)
        return torch.sigmoid(self.out(torch.cat([d1, x], 1)))


class Model(nn.Module):
    def __init__(self):
        super().__init__()
        self.style = StyleEncoder()
        self.painter = Painter()

    def forward(self, x, example):
        return self.painter(x, self.style(example))


def grad(t):
    return t[..., :, 1:] - t[..., :, :-1], t[..., 1:, :] - t[..., :-1, :]


def line_presence(t):
    """Stroke/texture energy, pooled so a line drawn 1-2 px off still counts as a line."""
    gx, gy = grad(t.mean(1, keepdim=True))
    m = gx[..., :-1, :].abs() + gy[..., :, :-1].abs()
    return F.avg_pool2d(m, 5, stride=1, padding=2)


def loss_fn(y, t):
    l1 = (y - t).abs().mean()
    gx, gy = grad(y); tx, ty = grad(t)
    edge = (gx - tx).abs().mean() + (gy - ty).abs().mean()
    low = (F.avg_pool2d(y, 8) - F.avg_pool2d(t, 8)).abs().mean()
    lines = (line_presence(y) - line_presence(t)).abs().mean()
    return l1 + .4 * edge + .5 * low + 1.5 * lines


class Critic(nn.Module):
    """Patch critic (training only, never shipped): real painting vs. AI painting, given the camera image."""
    def __init__(self):
        super().__init__()
        c = lambda i, o, s: nn.utils.spectral_norm(nn.Conv2d(i, o, 4, s, 1))
        self.net = nn.Sequential(c(6, 32, 2), nn.LeakyReLU(.2), c(32, 64, 2), nn.LeakyReLU(.2),
                                 c(64, 96, 2), nn.LeakyReLU(.2), c(96, 1, 1))

    def forward(self, x, y):
        return self.net(torch.cat([x, y], 1))


@torch.no_grad()
def evaluate(model, data, bs=16):
    model.eval(); x, e, t = data; tot = 0.0
    for i in range(0, len(x), bs):
        tot += float(loss_fn(model(x[i:i + bs], e[i:i + bs]), t[i:i + bs])) * len(x[i:i + bs])
    return tot / len(x)


def export_js(model, path, info):
    """Per-tensor symmetric int8 weights, float biases. Same layer order the JS worker expects."""
    layers = []
    for name, p in model.state_dict().items():
        a = p.detach().float().cpu().numpy()
        if a.ndim >= 2:
            scale = float(np.abs(a).max() / 127 or 1e-8)
            q = np.clip(np.round(a / scale), -127, 127).astype(np.int8)
            layers.append({"name": name, "shape": list(a.shape), "scale": scale, "q": base64.b64encode(q.tobytes()).decode()})
        else:
            layers.append({"name": name, "shape": list(a.shape), "f": base64.b64encode(a.astype("<f4").tobytes()).decode()})
    payload = {"format": "blackline-example-render-v1", "styleDim": STYLE_DIM, "info": info, "layers": layers}
    Path(path).write_text("self.BlacklineExampleModel=" + json.dumps(payload, separators=(",", ":")) + ";\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--train", required=True)
    ap.add_argument("--control", required=True, help="fixed control set (same every run)")
    ap.add_argument("--resume")
    ap.add_argument("--minutes", type=float, default=12)
    ap.add_argument("--out", required=True)
    ap.add_argument("--lr", type=float, default=2e-3)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    torch.manual_seed(a.seed); torch.set_num_threads(max(1, torch.get_num_threads()))
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    train, control = load_pairs(a.train), load_pairs(a.control)
    model = Model(); critic = Critic(); resumed = False
    if a.resume and Path(a.resume).exists():
        st = torch.load(a.resume, map_location="cpu", weights_only=True)
        model.load_state_dict(st["model"] if "model" in st else st); resumed = True
        if "critic" in st: critic.load_state_dict(st["critic"])
    opt_c = torch.optim.Adam(critic.parameters(), lr=2e-4, betas=(.5, .99))
    before = evaluate(model, control)
    lr = a.lr * (.35 if resumed else 1)
    opt = torch.optim.Adam(model.parameters(), lr=lr)
    x, e, t = train; N = len(x); bs = 8; step = 0; t0 = time.time(); best = before
    best_state = {k: v.clone() for k, v in model.state_dict().items()}
    deadline = t0 + a.minutes * 60; history = []
    while time.time() < deadline:
        model.train(); perm = torch.randperm(N)
        for i in range(0, N - bs + 1, bs):
            idx = perm[i:i + bs]; xb, eb, tb = x[idx], e[idx], t[idx]
            if torch.rand(()) < .5:  # mirror augmentation keeps architecture plausible
                xb, eb, tb = xb.flip(3), eb.flip(3), tb.flip(3)
            yb = model(xb, eb)
            gan = resumed or step > 400
            if gan:  # critic step (hinge)
                lc = F.relu(1 - critic(xb, tb)).mean() + F.relu(1 + critic(xb, yb.detach())).mean()
                opt_c.zero_grad(); lc.backward(); opt_c.step()
            loss = loss_fn(yb, tb)
            if gan:
                loss = loss - .06 * critic(xb, yb).mean()
            opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(), 1.0); opt.step(); step += 1
            if time.time() > deadline:
                break
        score = evaluate(model, control); history.append(round(score, 6))
        if score < best or not resumed and len(history) > 2 and score < best * 1.03:
            best = min(best, score); best_state = {k: v.clone() for k, v in model.state_dict().items()}
        for g in opt.param_groups:
            g["lr"] *= .9
    model.load_state_dict(best_state)
    accepted = best < before * .995 or not resumed
    report = {"resumed": resumed, "control_before": before, "control_after": best, "accepted": accepted,
              "steps": step, "train_pairs": N, "history": history, "params": sum(p.numel() for p in model.parameters()),
              "minutes": round((time.time() - t0) / 60, 2)}
    (out / "report.json").write_text(json.dumps(report, indent=1))
    if accepted:
        torch.save({"model": best_state, "critic": critic.state_dict()}, out / "model.pt")
        sha = hashlib.sha256((out / "model.pt").read_bytes()).hexdigest()
        export_js(model, out / "cad3d-example-model.js", {"control_l": round(best, 6), "sha256": sha[:16]})
    print(json.dumps(report))


if __name__ == "__main__":
    main()
