"""Reproduce the small, exported PyTorch ranker. Only synthetic relevance pairs.
Each column is 0..10. Compare a useful document on the left to a poor match.
No user input, network calls, model downloads or query logs.
"""
import json
from pathlib import Path
import torch

# title match, text match, aligned concepts, phrase, intent evidence,
# provider prior, language match, prose rather than catalogue metadata
PAIRS = [
    # on topic despite a low upstream rank
    ([10,9,10,10,8,3,10,10], [4,6,6,0,4,10,10,10]),
    ([7,10,10,0,10,6,10,10], [10,0,10,10,0,8,10,0]),
    ([7,6,9,0,6,2,10,10], [0,3,4,0,0,10,10,10]),
    ([9,4,10,0,4,5,10,0], [0,3,4,0,6,9,10,10]),
    # translations and paraphrases
    ([0,1,10,0,9,7,0,10], [3,4,4,0,3,7,10,10]),
    ([0,0,10,0,0,7,0,10], [0,0,0,0,0,9,10,10]),
    ([6,6,10,0,8,5,10,10], [6,6,6,0,4,7,10,10]),
    ([5,6,10,0,9,3,10,10], [0,0,10,0,9,10,0,10]),
    # direct answers beat mere mentions, prefer substantial results
    ([8,10,10,10,10,7,10,10], [10,2,10,10,0,10,10,0]),
    ([7,9,10,0,10,7,10,10], [7,9,10,0,0,9,10,10]),
    ([10,8,10,10,6,7,10,10], [10,8,10,10,6,10,10,0]),
    ([10,10,10,10,10,9,10,10], [10,10,10,10,10,3,10,10]),
    ([7,9,10,0,10,9,10,10], [7,9,10,0,10,9,0,10]),
    # phrase/title specificity and partial matches
    ([10,7,10,10,0,5,10,10], [8,7,10,0,0,8,10,10]),
    ([10,7,10,10,0,4,10,0], [0,7,8,0,0,9,10,10]),
    ([10,10,10,10,7,5,10,10], [6,5,6,0,10,9,10,10]),
    ([8,8,10,0,6,5,10,10], [2,3,4,0,10,9,10,10]),
    ([8,4,10,0,0,4,10,10], [0,4,10,0,0,8,10,10]),
    ([7,10,10,0,10,7,10,10], [7,0,10,0,10,9,10,10]),
    ([4,10,10,0,7,7,10,10], [0,0,0,0,10,10,10,10]),
]

def fit():
    pairs = torch.tensor(PAIRS, dtype=torch.float64) / 10
    model = torch.nn.Linear(8, 1, bias=False, dtype=torch.float64)
    with torch.no_grad():
        model.weight.zero_()
    opt = torch.optim.SGD(model.parameters(), lr=0.4)
    x = pairs[:, 0] - pairs[:, 1]
    # Avoid learning an inverse upstream rank from deliberately difficult
    # negatives. Mirror the rank of non-tied examples, keep ranking-only pairs.
    mirror = x.clone()
    mirror[:, 5] *= -1
    x = torch.cat([x, mirror[(x[:, :5].abs().sum(1) + x[:, 6:].abs().sum(1)) > 0]])
    for _ in range(320):
        opt.zero_grad()
        loss = torch.nn.functional.softplus(-model(x)).mean() + .01 * model.weight.square().sum()
        loss.backward()
        opt.step()
    w = model.weight.detach().flatten()
    assert torch.all(w > 0)
    return [round(float(v), 6) for v in w / w.sum()]

if __name__ == '__main__':
    weights = fit()
    print('PyTorch', torch.__version__, 'web ranking weights', json.dumps(weights))
    path = Path(__file__).with_name('web-weights.json')
    if path.exists():
        assert weights == json.loads(path.read_text()), 'export out of date'
