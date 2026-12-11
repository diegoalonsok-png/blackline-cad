"""Stateless PyTorch agent: numerical ranking and optional pairwise feedback only."""
import math
import torch
from torch import nn

torch.set_num_threads(1)
BASE = (0.45, 0.35, 0.15, 0.05)

def vector(value, n=4):
    if not isinstance(value, list) or len(value) != n:
        raise ValueError("invalid vector")
    if any(type(x) not in (int, float) or not math.isfinite(x) or not 0 <= x <= 1 for x in value):
        raise ValueError("invalid feature")
    return value

def model(weights=None):
    w = list(BASE) if weights is None else vector(weights)
    if not .99 <= sum(w) <= 1.01:
        raise ValueError("invalid weights")
    m = nn.Linear(4, 1, bias=False)
    with torch.no_grad():
        m.weight.copy_(torch.tensor([w], dtype=torch.float32))
    return m

def dispatch(body):
    if not isinstance(body, dict):
        raise ValueError("invalid request")
    action = body.get("action")
    if action == "rank":
        if set(body) - {"action", "features", "weights"}:
            raise ValueError("unexpected fields")
        rows = body.get("features")
        if not isinstance(rows, list) or not 1 <= len(rows) <= 60:
            raise ValueError("invalid rows")
        features = torch.tensor([vector(v) for v in rows], dtype=torch.float32)
        m = model(body.get("weights"))
        with torch.no_grad():
            scores = m(features).flatten()
        order = torch.argsort(scores, descending=True, stable=True).tolist()
        return {"order": order, "engine": "pytorch-rank-v1"}
    if action == "learn":
        if set(body) - {"action", "preferred", "alternative", "weights"}:
            raise ValueError("unexpected fields")
        a = torch.tensor(vector(body.get("preferred")), dtype=torch.float32)
        b = torch.tensor(vector(body.get("alternative")), dtype=torch.float32)
        m = model(body.get("weights"))
        optimizer = torch.optim.SGD(m.parameters(), lr=0.08)
        optimizer.zero_grad()
        loss = nn.functional.softplus(-(m(a) - m(b))).mean()
        loss.backward()
        optimizer.step()
        with torch.no_grad():
            w = m.weight.flatten().clamp(.02, .9)
            w = w / w.sum()
        return {"weights": w.tolist(), "engine": "pytorch-feedback-v1"}
    raise ValueError("invalid action")
