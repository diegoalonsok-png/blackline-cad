"""Experimental predictor of existing solver success, not a geometry generator."""
import argparse,json,hashlib
from pathlib import Path
import torch
from torch import nn

def main():
    p=argparse.ArgumentParser();p.add_argument('--input',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
    data=json.loads(a.input.read_text()); rows=data['rows']+[{**r,'eligible':False,'score':None} for r in data['failures']]
    assert len(rows)==168
    torch.set_num_threads(1);torch.manual_seed(17)
    x=torch.tensor([[r['beds']/6,r['baths']/4,r['area']/300] for r in rows],dtype=torch.float32)
    y=torch.tensor([[float(r['eligible']),float(r['score'] or 0)/100] for r in rows],dtype=torch.float32)
    # Hold out entire area groups, not random paraphrases of the same program.
    tr=[i for i,r in enumerate(rows) if r['area'] not in (90,180)]
    te=[i for i,r in enumerate(rows) if r['area'] in (90,180)]
    assert len(te)==48 and len(tr)==120
    model=nn.Sequential(nn.Linear(3,32),nn.ReLU(),nn.Linear(32,32),nn.ReLU(),nn.Linear(32,2))
    opt=torch.optim.AdamW(model.parameters(),lr=.008)
    for _ in range(250):
        opt.zero_grad();z=model(x[tr]);valid=y[tr,0]>0
        loss=nn.functional.binary_cross_entropy_with_logits(z[:,0],y[tr,0])
        if valid.any():loss=loss+nn.functional.mse_loss(z[valid,1].sigmoid(),y[tr,1][valid])
        loss.backward();opt.step()
    with torch.no_grad():
        pred=model(x[te]).sigmoid();actual=y[te];valid=actual[:,0]>0
        accuracy=float(((pred[:,0]>=.5)==valid).float().mean());baseline=float(max(valid.float().mean(),1-valid.float().mean()))
        mae=float((pred[valid,1]-actual[valid,1]).abs().mean()) if valid.any() else None
        mean_train=y[tr,1][y[tr,0]>0].mean()
        baseline_mae=float((mean_train-actual[valid,1]).abs().mean()) if valid.any() else None
    result={'train':len(tr),'heldout':len(te),'heldout_areas':[90,180],'accuracy':accuracy,'majority_baseline':baseline,'score_mae':mae,'mean_score_baseline_mae':baseline_mae,'input_sha256':hashlib.sha256(a.input.read_bytes()).hexdigest(),'production_promoted':False,'limitation':'Predicts heuristic quality of the existing generator from program only; does not generate plans or establish real-world architectural quality.'}
    a.output.mkdir(parents=True,exist_ok=True)
    (a.output/'house-quality-report.json').write_text(json.dumps(result,indent=2))
    torch.save({'model':model.state_dict(),'report':result},a.output/'house-quality.pt')
    print(json.dumps(result))
if __name__=='__main__':main()
