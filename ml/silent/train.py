"""Entrena juntos los dos motores que piensan sin palabras: forma (C++) y relaciones (Rust).

    node ml/silent/dataset.mjs /tmp/silent.json
    python3 ml/silent/train.py /tmp/silent.json --out ml/silent [--seed 24]

Cada vivienda, con todas sus variantes, es juzgada por una red que nunca la vio (validación cruzada de 5 partes); eso es lo que se informa.
La que se publica se entrena después con todo. Se mide también qué acierta sin consultarse (vuelta 0), para saber si pensar sirve de algo.
"""
import argparse,hashlib,json
from pathlib import Path
import torch
from torch import nn
F,H,D,K,T=20,32,24,6,6
soft=nn.functional.softsign
class Net(nn.Module):
    def __init__(s):
        super().__init__();s.a,s.b=nn.Linear(F,H),nn.Linear(H,D);L=lambda:nn.Linear(D,D,bias=False);s.own,s.form,s.door,s.wall,s.all=L(),L(),L(),L(),L()
        s.bias=nn.Parameter(torch.zeros(D));s.gate=nn.Parameter(torch.zeros(D));s.out=nn.Linear(D,K);s.drop=nn.Dropout(.15)
    def forward(s,x,a,w,m):
        h=e=s.drop(soft(s.b(soft(s.a(x)))))*m;r=[s.out(h)];n=m.sum(1,keepdim=True)
        for _ in range(T):
            v=s.own(h)+s.form(e)+s.door(a@h)+s.wall(w@h)+s.all(h.sum(1,keepdim=True)/n)+s.bias
            h=(h+s.gate.sigmoid()*(soft(v)-h))*m;r.append(s.out(h))
        return torch.stack(r)
def main():
    p=argparse.ArgumentParser();p.add_argument('data',type=Path);p.add_argument('--out',type=Path,default=Path('ml/silent'));p.add_argument('--seed',type=int,default=24);p.add_argument('--epochs',type=int,default=70);o=p.parse_args()
    raw=json.loads(o.data.read_text());P=raw['plans'];torch.manual_seed(o.seed);torch.set_num_threads(2);N=max(q['n'] for q in P);B=len(P)
    X,A,W,M,Y=torch.zeros(B,N,F),torch.zeros(B,N,N),torch.zeros(B,N,N),torch.zeros(B,N,1),torch.full((B,N),-1)
    for i,q in enumerate(P):
        n=q['n'];X[i,:n]=torch.tensor(q['f']).view(n,F);A[i,:n,:n]=torch.tensor(q['door']).view(n,n);W[i,:n,:n]=torch.tensor(q['wall']).view(n,n);M[i,:n]=1;Y[i,:n]=torch.tensor(q['y'])
    fold=torch.tensor([int(hashlib.sha256(q['group'].encode()).hexdigest(),16)%5 if q['set']=='lib' else int(q['group'][-2:])%5 for q in P]);cnt=torch.bincount(Y[Y>=0],minlength=K).float();cw=(cnt.sum()/cnt)**.4;cw/=(cw*cnt).sum()/cnt.sum()
    ws=torch.tensor([6. if q['set']=='ext' else 1. for q in P])   # la segunda fuente es chica: pesa más
    def fit(tr):
        m=Net();op=torch.optim.AdamW(m.parameters(),lr=4e-3,weight_decay=.03);sch=torch.optim.lr_scheduler.CosineAnnealingLR(op,o.epochs);ix=tr.nonzero()[:,0]
        for _ in range(o.epochs):
            for b in ix[torch.randperm(len(ix))].split(16):
                # Ruido en las medidas y alguna puerta que no se leyó: así llegan los planos reales.
                x=X[b]*(1+.08*torch.randn_like(X[b]))+.02*torch.randn_like(X[b])*(X[b]!=0);a=A[b]*(torch.rand_like(A[b])>.05);r=m(x,a,W[b],M[b])
                g=(ws[b][:,None]*(Y[b]>=0)).reshape(-1);ce=lambda z:(nn.functional.cross_entropy(z.reshape(-1,K),Y[b].reshape(-1),ignore_index=-1,weight=cw,label_smoothing=.05,reduction='none')*g).sum()/g.sum()
                loss=ce(r[-1])+.3*sum(ce(z) for z in r[:-1])/T;op.zero_grad();loss.backward();nn.utils.clip_grad_norm_(m.parameters(),1.);op.step()
            sch.step()
        return m.eval()
    cv=torch.zeros(T+1,B,N,K)
    for i in range(5):
        te=fold==i;m=fit(~te)
        with torch.no_grad():cv[:,te]=m(X[te],A[te],W[te],M[te])
    k=Y>=0;pr=cv.softmax(-1);hit=pr.argmax(-1)==Y;ext=torch.tensor([q['set']=='ext' for q in P])[:,None].expand(B,N);conf=pr[-1].max(-1).values;r3=lambda v:round(float(v),4)
    sure={c:{'share':r3((conf[k]>=c).float().mean()),'accuracy':r3(hit[-1][k&(conf>=c)].float().mean())} for c in (.6,.7,.8,.9)}
    R={'net':{'form':[F,H,D],'bonds':D,'rounds':T},'seed':o.seed,'plans':B,'homes':len({q['group'] for q in P}),'rooms':int(k.sum()),'most_common_use':r3(cnt.max()/cnt.sum()),
       'accuracy_by_round':[r3(hit[t][k].float().mean()) for t in range(T+1)],'by_use':{u:{'rooms':int(cnt[j]),'before':r3(hit[0][Y==j].float().mean()),'after':r3(hit[-1][Y==j].float().mean())} for j,u in enumerate(raw['uses'])},
       'when_sure':sure,'other_source':{'rooms':int((k&ext).sum()),'before':r3(hit[0][k&ext].float().mean()),'after':r3(hit[-1][k&ext].float().mean()),'when_sure_0.8':{'share':r3((conf[k&ext]>=.8).float().mean()),'accuracy':r3(hit[-1][k&ext&(conf>=.8)].float().mean())}},'data_sha256':hashlib.sha256(o.data.read_bytes()).hexdigest()}
    m=fit(torch.ones(B,dtype=torch.bool));m.requires_grad_(False);o.out.mkdir(parents=True,exist_ok=True);lit=lambda v:(s if '.' in s or 'e' in s else s+'.0') if (s:=f'{v:.6g}') else ''
    flat=lambda *t:torch.cat([v.reshape(-1) for v in t]).tolist();f=flat(m.a.weight,m.a.bias,m.b.weight,m.b.bias);g=flat(m.own.weight,m.form.weight,m.door.weight,m.wall.weight,m.all.weight,m.bias,m.gate.sigmoid(),m.out.weight,m.out.bias);R['parameters']=len(f)+len(g)
    (o.out/'form.h').write_text('// Generado por ml/silent/train.py. No editar a mano.\nstatic const float FORM[]={'+','.join(lit(v)+'f' for v in f)+'};\n')
    (o.out/'bonds_weights.rs').write_text(f'// Generado por ml/silent/train.py. No editar a mano.\nstatic BONDS: [f32; {len(g)}] = ['+','.join(map(lit,g))+'];\n')
    (o.out/'check.json').write_text(json.dumps([{**{z:P[i][z] for z in ('n','f','door','wall')},'p':[[[round(float(v),5) for v in q] for q in t] for t in m(X[i:i+1],A[i:i+1],W[i:i+1],M[i:i+1])[:,0,:P[i]['n']].softmax(-1)]} for i in (3,150,B-2)]))
    (o.out/'report.json').write_text(json.dumps(R,indent=1)+'\n');print(json.dumps(R,indent=1))
if __name__=='__main__':main()
