"""Entrena el ojo del capataz: dado un mueble en su lugar, qué tan habitual es ese lugar.

    node ml/foreman/dataset.mjs /tmp/foreman.json
    python3 ml/foreman/train.py /tmp/foreman.json --out ml/foreman [--seed 24] [--champion report.json]

Las viviendas se reparten enteras, con todas sus variantes: 3/5 para entrenar, 1/5 para elegir el umbral y 1/5 selladas,
que solo sirven para informar el resultado. Las plantas de la segunda fuente se miden por validación cruzada: cada una la juzga
una red que nunca la vio. El umbral deja pasar, como mucho, 1 % de falsas alarmas en la biblioteca y 5 % en la segunda fuente.
No genera distribuciones ni certifica nada.
"""
import argparse,hashlib,json
from pathlib import Path
import torch
from torch import nn

N,H1,H2=42,48,24
def auc(p,y):
    o=p.argsort();r=torch.empty_like(p);r[o]=torch.arange(1,len(p)+1,dtype=p.dtype);n1=y.sum();n0=len(y)-n1
    return float((r[y>0].sum()-n1*(n1+1)/2)/(n1*n0))
def main():
    a=argparse.ArgumentParser();a.add_argument('data',type=Path);a.add_argument('--out',type=Path,default=Path('ml/foreman'));a.add_argument('--epochs',type=int,default=15)
    a.add_argument('--seed',type=int,default=24);a.add_argument('--champion',type=Path);o=a.parse_args()
    raw=json.loads(o.data.read_text());rows=raw['rows'];torch.manual_seed(o.seed);torch.set_num_threads(2)
    part=lambda g:int(hashlib.sha256(g.encode()).hexdigest(),16)%5
    X=torch.tensor([r['f'] for r in rows]);y=torch.tensor([float(r['y']) for r in rows]);G=[r['group'] for r in rows];how=[r['how'] for r in rows]
    lib=torch.tensor([r['set']=='lib' for r in rows]);P=torch.tensor([part(g) for g in G]);val=lib&(P==0);sealed=lib&(P==1);ext=sorted({g for g,l in zip(G,lib.tolist()) if not l})
    w=torch.where(y>0,4.7,1.)*torch.where(lib,1.,8.)
    def fit(tr):
        m=nn.Sequential(nn.Linear(N,H1),nn.ReLU(),nn.Dropout(.2),nn.Linear(H1,H2),nn.ReLU(),nn.Dropout(.2),nn.Linear(H2,1))
        op=torch.optim.AdamW(m.parameters(),lr=3e-3,weight_decay=.02);sch=torch.optim.lr_scheduler.CosineAnnealingLR(op,o.epochs);idx=tr.nonzero()[:,0]
        for _ in range(o.epochs):
            for b in idx[torch.randperm(len(idx))].split(512):
                # Un poco de ruido: las medidas de un plano real nunca son exactas.
                x=X[b]+torch.randn(len(b),N)*.06*(X[b]!=0);x[:,:12]=X[b][:,:12]
                op.zero_grad();nn.functional.binary_cross_entropy_with_logits(m(x)[:,0],y[b],weight=w[b]).backward();op.step()
            sch.step()
        return m.eval()
    base=lib&(P>1);cv=torch.zeros(len(rows))
    for i in range(5):
        te=torch.tensor([g in ext[i::5] for g in G]);m=fit(base|(~lib&~te))
        with torch.no_grad():cv[te]=m(X[te])[:,0].sigmoid()
    m=fit(base|~lib)                                   # la que se publica
    with torch.no_grad():p=m(X)[:,0].sigmoid()
    q=lambda v,f:float(v.sort().values[int(len(v)*f)]);cut=min(q(p[val&(y>0)],.01),q(cv[~lib&(y>0)],.05))
    def score(s,p):
        g=s&(y>0);b=s&(y<1);T=[h for h in sorted(set(how)) if h in ('turned','off-wall','moved','other-room','at-door')]
        return {'good':int(g.sum()),'bad':int(b.sum()),'auc':round(auc(p[s],y[s]),4),'false_alarms':round(float((p[g]<cut).float().mean()),4),'caught':round(float((p[b]<cut).float().mean()),4),
                'caught_by_type':{h:round(float((p[torch.tensor([k==h for k in how])&b]<cut).float().mean()),3) for h in T}}
    R={'net':[N,H1,H2,1],'seed':o.seed,'plans':raw['plans'],'trained_on':int((base|~lib).sum()),'threshold':round(cut,5),'validation':score(val,p),'sealed_homes':score(sealed,p),'other_source_cross_validated':score(~lib,cv),'data_sha256':hashlib.sha256(o.data.read_bytes()).hexdigest()}
    # Se compara con validación; las viviendas selladas no eligen nada.
    merit=lambda r:(r['validation']['caught']+r['other_source_cross_validated']['caught'])/2
    if o.champion and o.champion.exists():
        c=json.loads(o.champion.read_text());R['compared_with_seed']=c['seed'];R['better']=merit(R)>merit(c)+.005 or c['data_sha256']!=R['data_sha256']
    o.out.mkdir(parents=True,exist_ok=True)
    v=torch.cat([t.detach().reshape(-1) for t in (m[0].weight,m[0].bias,m[3].weight,m[3].bias,m[6].weight,m[6].bias)]);R['parameters']=len(v)
    lit=lambda x:(s if ('.' in s or 'e' in s) else s+'.')+'f' if (s:=f'{x:.5g}') else ''
    (o.out/'weights.h').write_text('// Generado por ml/foreman/train.py. No editar a mano.\nstatic const float W[]={'+','.join(map(lit,v.tolist()))+f'}};\nstatic const float CUT={cut:.6g}f;\n')
    m.requires_grad_(False);k=[int(i) for i in sealed.nonzero()[:400:20,0]];(o.out/'check.json').write_text(json.dumps([{'f':[round(float(z),4) for z in X[i]],'p':round(float(m.eval()(X[i:i+1].mul(1e4).round().div(1e4)).sigmoid()),6)} for i in k]))
    (o.out/'report.json').write_text(json.dumps(R,indent=1)+'\n');print(json.dumps(R,indent=1))
if __name__=='__main__':main()
