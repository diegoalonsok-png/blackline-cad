"""Offline exploratory PyTorch model: predict area fractions, never generate geometry.
Use only reviewed or authorized reference geometry. Run from repository root:
python ml/arqassist/train_catalogue_areas.py
"""
import argparse, json
from pathlib import Path
import torch
from torch import nn
ROOT=Path(__file__).resolve().parents[2]/'assets/arq-catalogue/v1'
PILOT=['065','066','070','074','075','078','086','092','096','904','088','094']
TEST={'078','092','096'}
def sample(meta,p):
    rooms=p['rooms']; area=float(meta['area'])
    n=sum(r['kind']=='bedroom' for r in rooms); b=sum(r['kind']=='bathroom' for r in rooms)
    integrated=not any(r['kind']=='kitchen' for r in rooms) and any(x.get('role') in ('sink','range','fridge') for x in p['blocks'])
    a=[0.,0.,0.,0.]
    for r in rooms:
        k=r['kind']; i=0 if k=='bedroom' else 1 if k=='bathroom' else 2 if k in ('living','dining','kitchen') else 3 if k=='circulation' else None
        if i is not None: a[i]+=r['clearBounds'][2]*r['clearBounds'][3]
    return [area/200,n/6,b/6,float(integrated)],[round(v,5)/area for v in a]
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--output',type=Path);args=ap.parse_args()
    index={m['id']:m for m in json.loads((ROOT/'index.json').read_text())}
    X,Y=[],[]
    for i in PILOT:
        key='plan-'+i;x,y=sample(index[key],json.loads((ROOT/(key+'.json')).read_text()));X.append(x);Y.append(y)
    X,Y=torch.tensor(X),torch.tensor(Y)
    train=[i for i,k in enumerate(PILOT) if k not in TEST];valid=[i for i,k in enumerate(PILOT) if k in TEST]
    torch.manual_seed(17);torch.set_num_threads(1)
    model=nn.Sequential(nn.Linear(4,12),nn.Tanh(),nn.Linear(12,4),nn.Sigmoid())
    opt=torch.optim.AdamW(model.parameters(),lr=.015,weight_decay=.01)
    for _ in range(300):
        opt.zero_grad();loss=nn.functional.mse_loss(model(X[train]),Y[train]);loss.backward();opt.step()
    with torch.no_grad():
        pred=model(X[valid]);base=Y[train].mean(0).expand_as(pred)
        mae=lambda p:float((p-Y[valid]).abs().mean())
        report={'torch':torch.__version__,'epochs':300,'seed':17,'train_ids':[PILOT[i] for i in train],'test_ids':[PILOT[i] for i in valid],'model_mae_fraction_of_gross_area':mae(pred),'mean_baseline_mae_fraction_of_gross_area':mae(base),'predictions':[{'id':PILOT[i],'target':Y[i].tolist(),'predicted':pred[j].tolist()} for j,i in enumerate(valid)],'limitations':'Small exploratory split, no production promotion, no geometry generation; monoambiente prediction violates zero-bedroom constraint.'}
    print(json.dumps(report,indent=2))
    if args.output: args.output.write_text(json.dumps(report,indent=2))
if __name__=='__main__': main()
