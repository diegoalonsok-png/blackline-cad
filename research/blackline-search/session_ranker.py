"""Experimental session-only PyTorch ranking. No query strings or persistent state."""
import torch
from torch import nn

class SessionRanker:
    """Features: upstream rank quality, source diversity, snippet coverage (0..1)."""
    def __init__(self):
        self.reset()

    def reset(self):
        self.model = nn.Linear(3, 1, bias=False)
        with torch.no_grad():
            self.model.weight.copy_(torch.tensor([[1.0, 0.2, 0.1]]))
        self.optimizer = torch.optim.SGD(self.model.parameters(), lr=0.05)

    @staticmethod
    def features(x):
        t = torch.as_tensor(x, dtype=torch.float32)
        if t.ndim != 2 or t.shape[1] != 3 or not torch.isfinite(t).all():
            raise ValueError("Expected finite N x 3 features")
        return t.clamp(0, 1)

    @torch.no_grad()
    def scores(self, features):
        return self.model(self.features(features)).flatten().tolist()

    def feedback(self, preferred, alternative):
        a, b = self.features([preferred, alternative])
        self.optimizer.zero_grad()
        loss = nn.functional.softplus(-(self.model(a) - self.model(b))).mean()
        loss.backward()
        self.optimizer.step()
        with torch.no_grad():
            self.model.weight.clamp_(-2, 2)
        return float(loss.detach())
