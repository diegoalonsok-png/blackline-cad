"""Experimental RGB-to-RGB artistic finishing. No CAD, geometry or G-buffer inputs.
Procedural image-only teacher is a surrogate, not a human artwork ground truth.
"""
import argparse
import base64
import hashlib
import json
import struct
import subprocess
import zlib
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

STYLES=("graphite","watercolor","ink","clear_color")
CAP=.18

class Finish(nn.Module):
    def __init__(self):
        super().__init__()
        self.net=nn.Sequential(nn.Conv2d(7,24,3,padding=1,padding_mode="replicate"),nn.ReLU(),
            nn.Conv2d(24,24,3,padding=1,padding_mode="replicate"),nn.ReLU(),
            nn.Conv2d(24,16,3,padding=1,padding_mode="replicate"),nn.ReLU(),nn.Conv2d(16,3,1))
        nn.init.zeros_(self.net[-1].weight)
        nn.init.zeros_(self.net[-1].bias)

    def forward(self,x):
        return (x[:,:3]+CAP*torch.tanh(self.net(x))).clamp(0,1)

def gray(x):
    return (x*x.new_tensor([.2126,.7152,.0722])[None,:,None,None]).sum(1,keepdim=True)

def blur(x,k):
    return F.avg_pool2d(F.pad(x,(k//2,)*4,mode="replicate"),k,stride=1)

def teacher(x,style):
    # Original image-space recipes: tonal curves, pigment diffusion and warm paper.
    l=gray(x)
    smooth=blur(x,5)
    local=l-blur(l,5)
    warm=x.new_tensor([1.,.97,.90])[None,:,None,None]
    paper=x.new_tensor([.99,.975,.94])[None,:,None,None]
    if style==0:
        target=(.82*l+.18*x)*warm
        target=(target-.5)*1.13+.54 + .22*local
    elif style==1:
        pigment=.72*x+.28*smooth
        target=paper-(paper-pigment).clamp_min(0).pow(1.12)*.88
        target=target+.08*local
    elif style==2:
        target=(.96*l+.04*x)*paper
        target=(target-.5)*1.24+.53+.18*local
    else:
        target=(x-l)*1.16+l+.035*(1-l)+.10*local
    # Bound corrections and reserve highlights, without moving pixels.
    target=target.clamp(0,1)
    return (x+(target-x).clamp(-CAP,CAP)*(.75+.25*(1-l))).clamp(0,1)

def load_images():
    path=Path(__file__).with_name("rgb_fixtures.cjs")
    d=json.loads(subprocess.check_output(["node",str(path)],text=True))
    assert d["schema"]=="rgb-only-croquis-v1" and len(d["rows"])==32
    return d["rows"]

def dataset(rows,families,seed,repeats):
    rng=np.random.default_rng(seed)
    inputs=[];targets=[]
    for r in rows:
        if r["family"] not in families: continue
        im=np.frombuffer(base64.b64decode(r["rgb"]),np.uint8).reshape(r["h"],r["w"],3).copy()
        for j in range(repeats):
            x=torch.from_numpy(im).permute(2,0,1).float()/255
            if rng.random()<.5: x=x.flip(-1)
            x=(x*float(rng.uniform(.88,1.12))+float(rng.uniform(-.045,.045))).clamp(0,1)
            x=(x*torch.tensor(rng.uniform(.96,1.04,3),dtype=torch.float32)[:,None,None]).clamp(0,1)
            style=r["style"]
            y=teacher(x[None],style)[0]
            # The network receives RGB plus four constant style selectors only.
            codes=torch.zeros((4,*x.shape[1:]));codes[style]=1.
            inputs.append(torch.cat((x,codes)));targets.append(y)
    return torch.stack(inputs),torch.stack(targets)

def gradient_error(a,b):
    # Image-only structural consistency, not CAD edge processing.
    a,b=gray(a),gray(b)
    return ((a[:,:,:,1:]-a[:,:,:,:-1])-(b[:,:,:,1:]-b[:,:,:,:-1])).abs().mean()+((a[:,:,1:,:]-a[:,:,:-1,:])-(b[:,:,1:,:]-b[:,:,:-1,:])).abs().mean()

@torch.no_grad()
def evaluate(model,data):
    model.eval();x,y=data
    p=torch.cat([model(z) for z in x.split(16)])
    assert torch.isfinite(p).all() and p.shape==y.shape
    base=x[:,:3]
    style={}
    for i,name in enumerate(STYLES):
        m=x[:,3+i,0,0]>.5
        style[name]=float((p[m]-y[m]).abs().mean())
    return {"mae":float((p-y).abs().mean()),"identity_mae":float((base-y).abs().mean()),
       "structure_delta":float(gradient_error(p,base)),"target_structure_delta":float(gradient_error(y,base)),
       "max_rgb_delta":float((p-base).abs().max()),"styles":style,"images":len(x)}

def png(path,img):
    img=np.asarray(img,dtype=np.uint8)
    def chunk(k,p):return struct.pack(">I",len(p))+k+p+struct.pack(">I",zlib.crc32(k+p)&0xffffffff)
    raw=b"".join(b"\x00"+r.tobytes() for r in img)
    path.write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",img.shape[1],img.shape[0],8,2,0,0,0))+chunk(b"IDAT",zlib.compress(raw))+chunk(b"IEND",b""))

@torch.no_grad()
def sheet(model,data,path):
    x,y=data
    p=model(x)
    rows=[]
    for i in range(4):
        j=next(j for j in range(len(x)) if x[j,3+i,0,0]>.5)
        panels=[x[j,:3],p[j],y[j],(p[j]-y[j]).abs().mul(4).clamp(0,1)]
        panels=[np.repeat(np.repeat(np.rint(v.permute(1,2,0).numpy()*255).astype(np.uint8),3,0),3,1) for v in panels]
        rows.append(np.concatenate(panels,axis=1))
    png(path,np.concatenate(rows,axis=0))

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--salida",required=True);ap.add_argument("--seed",type=int,required=True)
    ap.add_argument("--reanudar");ap.add_argument("--epocas",type=int,default=12)
    a=ap.parse_args()
    if not 1<=a.epocas<=40 or a.seed<10000:ap.error("Invalid epoch count or seed")
    torch.set_num_threads(2);torch.manual_seed(a.seed)
    rows=load_images()
    # Split by geometry family, not random copies of the same image.
    train=dataset(rows,[0,1],a.seed,12)
    val=dataset(rows,[2],7401,6)
    fixed=dataset(rows,[3],7402,8)
    fresh=dataset(rows,[3],a.seed+2000000003,8)
    model=Finish()
    if a.reanudar:model.load_state_dict(torch.load(a.reanudar,map_location="cpu",weights_only=True))
    snap=lambda:{k:v.detach().clone() for k,v in model.state_dict().items()}
    previous=snap()
    initial=evaluate(model,val);prior=evaluate(model,fixed);prior_fresh=evaluate(model,fresh)
    best=initial["mae"];state=previous;history=[]
    opt=torch.optim.AdamW(model.parameters(),lr=.0005 if a.reanudar else .002)
    sched=torch.optim.lr_scheduler.ReduceLROnPlateau(opt,factor=.5,patience=2,min_lr=1e-5)
    x,y=train
    for epoch in range(a.epocas):
        with torch.no_grad():
            errors=torch.cat([(model(z)-t).abs().flatten(1).mean(1) for z,t in zip(x.split(16),y.split(16))])
            weights=(errors/errors.mean().clamp_min(1e-6)).clamp(.5,2.)
        model.train()
        order=torch.cat((torch.randperm(len(x)),torch.multinomial(weights,len(x)//4,replacement=True)))
        for ix in order.split(8):
            p=model(x[ix]);loss=(p-y[ix]).abs().mean()+.15*gradient_error(p,y[ix])
            if not torch.isfinite(loss):raise RuntimeError("nonfinite image loss")
            opt.zero_grad();loss.backward();nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True);opt.step()
        m=evaluate(model,val);history.append(m["mae"]);sched.step(m["mae"])
        if m["mae"]<best:best=m["mae"];state=snap()
    model.load_state_dict(state)
    candidate=evaluate(model,fixed);candidate_fresh=evaluate(model,fresh)
    def safe(c,p):
        return c["mae"]<c["identity_mae"] and c["mae"]<=p["mae"] and c["max_rgb_delta"]<=CAP+1e-6 and c["structure_delta"]<=c["target_structure_delta"]+.015 and all(c["styles"][k]<=v+.0001 for k,v in p["styles"].items())
    accepted=best<initial["mae"]-1e-6 and safe(candidate,prior) and safe(candidate_fresh,prior_fresh)
    if not accepted:model.load_state_dict(previous)
    selected=evaluate(model,fixed)
    root=Path(a.salida);root.mkdir(parents=True,exist_ok=True)
    torch.save(model.state_dict(),root/"rgb-finish.pt")
    sheet(model,fixed,root/"rgb-comparison.png")
    report={"status":"RGB-only synthetic artistic finishing; no human quality rating","seed":a.seed,
       "resumed":bool(a.reanudar),"accepted":accepted,"epochs":a.epocas,"train_images":len(x),
       "validation_images":len(val[0]),"fixed_images":len(fixed[0]),"fresh_images":len(fresh[0]),
       "family_split":{"train":[0,1],"validation":[2],"guard":[3]},
       "previous":prior,"candidate":candidate,"previous_fresh":prior_fresh,"candidate_fresh":candidate_fresh,
       "selected":selected,"validation_history":history,"image_inputs":"RGB + style selector only",
       "comparison_columns":["source","selected","procedural teacher","error x4"],
       "production_deployed":False,"checkpoint_sha256":hashlib.sha256((root/"rgb-finish.pt").read_bytes()).hexdigest()}
    (root/"rgb-report.json").write_text(json.dumps(report,indent=2,allow_nan=False),encoding="utf-8")
    print(json.dumps(report,indent=2,allow_nan=False))
if __name__=="__main__":main()
