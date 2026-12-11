"""Offline supervised ranking baseline: synthetic feature pairs, no personal data."""
import json, torch
from torch import nn
torch.manual_seed(17)
torch.set_num_threads(1)
PAIRS=[([1,1,1],[0,0,1]),([0,1,1],[0,.3,1]),([0,.8,1],[0,.3,.6]),([0,.7,1],[0,0,1]),([1,1,1],[0,1,1]),([0,.6,1],[0,.6,.6]),([0,.4,1],[0,.4,.8]),([0,.8,.9],[0,.1,.4]),([0,.5,1],[0,.5,.6])]
HOLDOUT=[([1,1,1],[0,.5,1]),([0,.8,1],[0,.2,1]),([0,.6,1],[0,.6,.5]),([0,0,1],[0,0,.4])]
def train():
    x=torch.tensor([a for a,b in PAIRS]); y=torch.tensor([b for a,b in PAIRS]); raw=nn.Parameter(torch.zeros(3)); opt=torch.optim.Adam([raw],lr=.06)
    for _ in range(180):
        w=raw.softmax(0); loss=nn.functional.softplus(-5*((x-y)@w)).mean()+.025*(w*w).sum();opt.zero_grad();loss.backward();opt.step()
    w=raw.softmax(0).detach(); scores=[float(torch.tensor(a,dtype=w.dtype)@w)>float(torch.tensor(b,dtype=w.dtype)@w) for a,b in HOLDOUT]
    return {'weights':[round(float(v),6) for v in w],'train_pairs':len(PAIRS),'holdout_pairs':len(HOLDOUT),'holdout_correct':sum(scores),'dataset':'synthetic editorial feature pairs v1'}
if __name__=='__main__': print(json.dumps(train(),indent=2))
