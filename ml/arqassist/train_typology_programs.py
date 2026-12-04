"""Offline PyTorch pilot: program-conditioned functional zones, not CAD geometry."""
import argparse, hashlib, json, math
from pathlib import Path
from collections import Counter
import torch
from torch import nn
SCHEMES = ('M','A','B','L','H')
ZONES = ('bedrooms','bathrooms','living','kitchen','circulation','laundry','study')
SOURCE_COMMIT = '795d084a0e3109f0af7b0c024380afc7b19936bf'

def read_samples(path):
    rows=[]
    for line in path.read_text().splitlines():
        t=line.split()
        if not t: continue
        code,scheme=t[:2]; area,beds,baths,opened,w,h=map(float,t[2:8]); y=torch.tensor(list(map(float,t[8:]))).reshape(7,3)
        if scheme not in SCHEMES or not (torch.isfinite(y).all() and (y>=0).all() and y[:,0].sum()<=1.00001 and (y[:,1:]<=1).all()) or min(area,w,h)<=0: raise ValueError(code)
        # Extra-zone flags represent specified program requirements; no target area or centroid is supplied to model.
        laundry,study=(y[5,0]>0).item(),(y[6,0]>0).item()
        x=torch.tensor([area/250,beds/4,baths/3,opened,math.log(w/h),float(laundry),float(study)]+[float(scheme==s) for s in SCHEMES])
        allowed=torch.tensor([beds>0,baths>0,True,True,True,laundry,study,True])
        rows.append((code,scheme,(int(area),int(beds),int(baths)),x,allowed,y))
    if len({r[0] for r in rows})!=len(rows): raise ValueError('Duplicate plan IDs')
    return rows

class Model(nn.Module):
    def __init__(self):
        super().__init__(); self.net=nn.Sequential(nn.Linear(12,48),nn.Tanh(),nn.Linear(48,48),nn.Tanh(),nn.Linear(48,22))
    def forward(self,x,allowed):
        z=self.net(x); shares=z[:,:8].masked_fill(~allowed,-torch.inf).softmax(1)[:,:7]
        centers=z[:,8:].reshape(-1,7,2).sigmoid()*allowed[:,:7,None]
        return torch.cat((shares[:,:,None],centers),2)

def metrics(p,y):
    active=y[:,:,0]>0
    return {'area_mae':float((p[:,:,0]-y[:,:,0]).abs().mean()),'centroid_mae':float((p[:,:,1:]-y[:,:,1:]).abs()[active].mean())}

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--samples',type=Path,default=Path(__file__).with_name('typology_samples.txt')); ap.add_argument('--output',type=Path,default=Path(__file__).with_name('typology-pilot-report.json')); ap.add_argument('--epochs',type=int,default=300); ap.add_argument('--checkpoint-dir',type=Path); args=ap.parse_args()
    if args.epochs<1 or args.epochs>3000: raise ValueError('Invalid epochs')
    if args.checkpoint_dir: args.checkpoint_dir.mkdir(parents=True,exist_ok=True)
    torch.set_num_threads(1); rows=read_samples(args.samples)
    X=torch.stack([r[3] for r in rows]); allowed=torch.stack([r[4] for r in rows]); Y=torch.stack([r[5] for r in rows]); groups=sorted({r[2] for r in rows})
    # Fixed grouped five-fold validation. All shapes of the same size and room counts share a fold.
    ordered=sorted(groups,key=lambda g:hashlib.sha256(str(g).encode()).hexdigest()); fold_of={g:i%5 for i,g in enumerate(ordered)}
    pred=torch.zeros_like(Y); base=torch.zeros_like(Y); folds=[]
    for f in range(5):
        tr=[i for i,r in enumerate(rows) if fold_of[r[2]]!=f]; te=[i for i,r in enumerate(rows) if fold_of[r[2]]==f]
        assert not ({rows[i][2] for i in tr}&{rows[i][2] for i in te})
        torch.manual_seed(170+f); model=Model(); opt=torch.optim.AdamW(model.parameters(),lr=.008,weight_decay=.02)
        target=Y[tr]; active=target[:,:,0]>0
        for _ in range(args.epochs):
            opt.zero_grad(); p=model(X[tr],allowed[tr]); loss=3*nn.functional.mse_loss(p[:,:,0],target[:,:,0])+nn.functional.mse_loss(p[:,:,1:][active],target[:,:,1:][active]); loss.backward(); opt.step()
        with torch.no_grad(): pred[te]=model(X[te],allowed[te])
        if args.checkpoint_dir:
            torch.save({'model':model.state_dict(),'optimizer':opt.state_dict(),'fold':f,'epochs':args.epochs,'source_commit':SOURCE_COMMIT,'train_ids':[rows[i][0] for i in tr],'test_ids':[rows[i][0] for i in te],'samples_sha256':hashlib.sha256(args.samples.read_bytes()).hexdigest()},args.checkpoint_dir/f'fold-{f}.pt')
        # Same-scheme nearest reference, using the same allowed input features.
        for i in te:
            candidates=[j for j in tr if rows[j][1]==rows[i][1]] or tr
            j=min(candidates,key=lambda j:float(((X[i]-X[j])**2).sum()))
            base[i]=Y[j]*allowed[i,:7,None]
        folds.append({'fold':f,'train':len(tr),'test':len(te),'test_ids':[rows[i][0] for i in te], 'model':metrics(pred[te],Y[te]),'nearest':metrics(base[te],Y[te])})
    assert torch.isfinite(pred).all() and (pred[:,:,0]>=0).all() and (pred[:,:,0].sum(1)<=1.000001).all()
    forbidden=int(torch.count_nonzero(pred[:,:,0][~allowed[:,:7]]))
    report={'source_commit':SOURCE_COMMIT,'samples_sha256':hashlib.sha256(args.samples.read_bytes()).hexdigest(),'torch':torch.__version__,'epochs_per_fold':args.epochs,'plans':len(rows),'groups':len(groups),'schemes':dict(Counter(r[1] for r in rows)),'zone_order':ZONES,'method':'grouped 5-fold out-of-fold; one a-variant per selected program/scheme/area; room-clear-bound descriptors','model':metrics(pred,Y),'nearest':metrics(base,Y),'forbidden_area_predictions':forbidden,'folds':folds,'by_scheme':{},'limitations':['Small procedural catalogue, related templates across sizes; not independent real-world generalization.','Centroids of functional zones are not individual room placement or CAD walls.','Counts and extra-room presence are supplied constraints, not inferred by the network.','No verification of furniture, egress, ventilation or regulatory compliance.','No production promotion or weight replacement.']}
    for s in SCHEMES:
        idx=[i for i,r in enumerate(rows) if r[1]==s]; report['by_scheme'][s]={'count':len(idx),'model':metrics(pred[idx],Y[idx]),'nearest':metrics(base[idx],Y[idx])}
    report['examples']=[{'id':r[0],'area':r[2][0],'predicted_areas_m2':[round(float(x)*r[2][0],2) for x in pred[i,:,0]],'reference_areas_m2':[round(float(x)*r[2][0],2) for x in Y[i,:,0]]} for i,r in enumerate(rows) if r[0] in ['T-M-030a','T-3D-120a','T-3D-L-120a','T-3D-B-120a','T-3D-H-150a']]
    args.output.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n'); print(json.dumps({k:v for k,v in report.items() if k!='folds'},indent=2,ensure_ascii=False))
if __name__=='__main__': main()
