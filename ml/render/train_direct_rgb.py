"""Direct RGB-to-RGB render research. Procedural targets, not human-rated photorealism."""
import argparse, base64, hashlib, json, struct, zlib
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F
S=64
STYLES=('graphite','watercolor','ink','clear_color')
CAP=.85
class Net(nn.Module):
    def __init__(self):
        super().__init__(); self.net=nn.Sequential(nn.Conv2d(7,8,3,padding=1,padding_mode='replicate'),nn.ReLU(),nn.Conv2d(8,8,3,padding=1,padding_mode='replicate'),nn.ReLU(),nn.Conv2d(8,3,1))
        nn.init.zeros_(self.net[-1].weight);nn.init.zeros_(self.net[-1].bias)
    def forward(self,x):return (x[:,:3]+CAP*torch.tanh(self.net(x))).clamp(0,1)
def gray(x):return (x*x.new_tensor([.2126,.7152,.0722])[None,:,None,None]).sum(1,keepdim=True)
def blur(x,k):return F.avg_pool2d(F.pad(x,(k//2,)*4,mode='replicate'),k,1)
def scene(rng,f):
    y,x=np.mgrid[:S,:S]; img=np.broadcast_to(np.array([.76,.82,.86]),(S,S,3)).copy(); img[y>38]=[.69,.66,.60]
    def poly(points,c):
        inside=np.zeros((S,S),bool)
        for a,b in zip(points,points[1:]+points[:1]):
            if a[1]!=b[1]:inside^=((a[1]>y)!=(b[1]>y))&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])
        img[inside]=c
    l=int(rng.integers(6,13)); r=int(rng.integers(35,44)); t=int(rng.integers(15,24)); b=int(rng.integers(45,52)); dx=int(rng.integers(10,17));dy=int(rng.integers(5,10)); c=rng.uniform(.42,.88,3)
    poly([(l,b),(r,b),(r+dx+4,b-dy+7),(r+dx+4,b-dy+10),(l+10,b+6)], [.35,.36,.34]);poly([(l,t),(r,t),(r+dx,t-dy),(l+dx,t-dy)],np.minimum(c*1.12,1));poly([(r,t),(r+dx,t-dy),(r+dx,b-dy),(r,b)],c*.68);poly([(l,t),(r,t),(r,b),(l,b)],c)
    for k in range(2 if f%2==0 else 3):
        a=l+3+k*(r-l-4)//(2 if f%2==0 else 3); e=min(a+6,r-1); top=t+5;bottom=min(b-3,top+10)
        poly([(a,top),(e,top),(e,bottom),(a,bottom)],[.22,.32,.38]);poly([(a+1,top+1),(e-1,top+1),(e-1,top+3),(a+1,top+5)],[.48,.59,.65])
    if f>=2:poly([(l+2,t-7),(r-5,t-7),(r+dx-5,t-dy-7),(r+dx-5,t-dy),(r-5,t),(l+2,t)],c*.8)
    if f>=4:poly([(l+1,b-9),(l+9,b-9),(l+9,b),(l+1,b)],[.29,.23,.18])
    if f%2:img=img[:,::-1].copy()
    return torch.from_numpy(np.clip(img*rng.uniform(.85,1.13)+rng.uniform(-.04,.04),0,1).astype('float32')).permute(2,0,1)
def teacher(x,style):
    l=gray(x);local=(l-blur(l,3));edge=local.abs().mul(5).clamp(0,.68);paper=x.new_tensor([.98,.965,.925])[None,:,None,None]
    if style==0:out=paper*(.52+.48*l)-.63*edge+.08*local
    elif style==1:out=paper-(1-x).pow(1.35)*.70-.23*edge+.08*local
    elif style==2:out=paper*(.75+.25*l)-.90*edge
    else:out=(x-l)*1.12+.76*l+.24-.35*edge
    return (x+(out.clamp(0,1)-x).clamp(-CAP,CAP)).clamp(0,1)
def dataset(seed,families,n):
    rng=np.random.default_rng(seed);xs=[];ys=[]
    for j in range(n):
        x=scene(rng,families[j%len(families)]);st=j//len(families)%4;code=torch.zeros(4,S,S);code[st]=1;xs.append(torch.cat((x,code)));ys.append(teacher(x[None],st)[0])
    return torch.stack(xs),torch.stack(ys)
def edge_mae(p,y,source):
    # Measure errors on both sides of visible architectural boundaries.
    g=gray(source);dx=(g[:,:,:,1:]-g[:,:,:,:-1]).abs();dy=(g[:,:,1:,:]-g[:,:,:-1,:]).abs()
    mask=(F.pad(dx,(0,1,0,0))+F.pad(dx,(1,0,0,0))+F.pad(dy,(0,0,0,1))+F.pad(dy,(0,0,1,0))>.06).to(p.dtype)
    return ((p-y).abs()*mask).sum()/(mask.sum()*p.shape[1]).clamp_min(1)
def grad(a,b):
    a,b=gray(a),gray(b);return ((a[:,:,:,1:]-a[:,:,:,:-1])-(b[:,:,:,1:]-b[:,:,:,:-1])).abs().mean()+((a[:,:,1:,:]-a[:,:,:-1,:])-(b[:,:,1:,:]-b[:,:,:-1,:])).abs().mean()
@torch.no_grad()
def evaluate(m,data):
    x,y=data;p=torch.cat([m(z) for z in x.split(16)]);assert torch.isfinite(p).all();return {'mae':float((p-y).abs().mean()),'base_mae':float((x[:,:3]-y).abs().mean()),'gradient_error':float(grad(p,y)),'edge_mae':float(edge_mae(p,y,x[:,:3])),'styles':{name:float((p[x[:,i+3,0,0]>.5]-y[x[:,i+3,0,0]>.5]).abs().mean()) for i,name in enumerate(STYLES)}}
def pack(m):
    layers=[];q=Net();state={}
    for i in (0,2,4):
        w=m.state_dict()[f'net.{i}.weight'];b=m.state_dict()[f'net.{i}.bias'];scale=round(max(float(w.abs().max())/127,1e-8),9);v=(w/scale).round().clamp(-127,127).to(torch.int8);bias=[round(float(z),7) for z in b];state[f'net.{i}.weight']=v.float()*scale;state[f'net.{i}.bias']=torch.tensor(bias,dtype=b.dtype);layers.append({'shape':list(w.shape),'scale':scale,'weights':base64.b64encode(v.numpy().tobytes()).decode(),'bias':bias})
    q.load_state_dict(state);return q,{'format':'blackline-direct-rgb-v1','cap':CAP,'layers':layers,'styles':list(STYLES)}
def load_bundled(model,path):
    raw=Path(path).read_text().strip();prefix='self.BlacklineDirectModel='
    assert raw.startswith(prefix) and raw.endswith(';')
    data=json.loads(raw[len(prefix):-1]);assert data['format']=='blackline-direct-rgb-v1' and data['cap']==CAP
    state={}
    for i,l,shape in zip((0,2,4),data['layers'],((8,7,3,3),(8,8,3,3),(3,8,1,1))):
        assert tuple(l['shape'])==shape
        w=np.frombuffer(base64.b64decode(l['weights'],validate=True),np.int8).copy().reshape(shape)
        state[f'net.{i}.weight']=torch.from_numpy(w).float()*float(l['scale'])
        state[f'net.{i}.bias']=torch.tensor(l['bias'])
    assert all(torch.isfinite(t).all() for t in state.values());model.load_state_dict(state)
@torch.no_grad()
def diagnostic(m,data,path):
    x,y=data;p=m(x);rows=[]
    for style in range(4):
        j=next(j for j in range(len(x)) if x[j,style+3,0,0]>.5)
        panels=[x[j,:3],p[j],y[j],(p[j]-y[j]).abs().mul(4).clamp(0,1)]
        rows.append(np.concatenate([np.repeat(np.repeat(np.rint(z.permute(1,2,0).numpy()*255).astype(np.uint8),3,0),3,1) for z in panels],1))
    img=np.concatenate(rows,0)
    def chunk(k,p):return struct.pack('>I',len(p))+k+p+struct.pack('>I',zlib.crc32(k+p)&0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',img.shape[1],img.shape[0],8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\x00'+r.tobytes() for r in img)))+chunk(b'IEND',b''))
def main():
    p=argparse.ArgumentParser();p.add_argument('--salida',required=True);p.add_argument('--seed',type=int,default=61200);p.add_argument('--epocas',type=int,default=24);p.add_argument('--reanudar');p.add_argument('--initial-js');a=p.parse_args();assert 1<=a.epocas<=40 and a.seed>=0 and a.seed not in (801,802,803);torch.set_num_threads(2);torch.manual_seed(61200)
    train=dataset(a.seed,[0,1,2,3],192);val=dataset(801,[4],48);test=dataset(802,[5],64);fresh=dataset(a.seed+1000000007,[5],64)
    m=Net()
    if a.reanudar:m.load_state_dict(torch.load(a.reanudar,map_location='cpu',weights_only=True))
    elif a.initial_js:load_bundled(m,a.initial_js)
    snap=lambda:{k:v.detach().clone() for k,v in m.state_dict().items()};prev=snap();prior,_=pack(m);base=evaluate(prior,test);basefresh=evaluate(prior,fresh);best=evaluate(prior,val)['mae'];initial=best;state=prev;opt=torch.optim.AdamW(m.parameters(),lr=.001 if a.reanudar or a.initial_js else .004);x,y=train
    history=[]
    for epoch in range(a.epocas):
        for j in torch.randperm(len(x)).split(8):
            z=m(x[j]);loss=(z-y[j]).abs().mean()+.3*grad(z,y[j])+.2*edge_mae(z,y[j],x[j,:3]);assert torch.isfinite(loss);opt.zero_grad();loss.backward();nn.utils.clip_grad_norm_(m.parameters(),1.);opt.step()
        q,_=pack(m);v=evaluate(q,val)['mae'];history.append(v)
        if v<best:best=v;state=snap()
    m.load_state_dict(state);q,payload=pack(m);candidate=evaluate(q,test);cf=evaluate(q,fresh)
    safe=lambda c,b:c['mae']<c['base_mae'] and c['mae']<=b['mae'] and all(c['styles'][k]<=v+.0001 for k,v in b['styles'].items()) and c['gradient_error']<=b['gradient_error']+.001 and c['edge_mae']<=b['edge_mae']+.0001
    accepted=best<initial-1e-6 and safe(candidate,base) and safe(cf,basefresh)
    if not accepted:m.load_state_dict(prev);q,payload=pack(m)
    root=Path(a.salida);root.mkdir(parents=True,exist_ok=True);torch.save(m.state_dict(),root/'direct.pt');report={'accepted':accepted,'resumed':bool(a.reanudar or a.initial_js),'resume_source':'checkpoint' if a.reanudar else 'bundled' if a.initial_js else 'new','previous':base,'candidate':candidate,'selected':evaluate(q,test),'fresh_candidate':cf,'previous_fresh':basefresh,'selected_fresh':evaluate(q,fresh),'edge_guard_tolerance':.0001,'train_images':len(x),'epochs':a.epocas,'seed':a.seed,'validation_history':history,'synthetic_only':True,'production_approved':False};payload['checkpoint_sha256']=hashlib.sha256((root/'direct.pt').read_bytes()).hexdigest();(root/'direct-model.json').write_text(json.dumps(payload,separators=(',',':')));(root/'direct-report.json').write_text(json.dumps(report,indent=2,allow_nan=False));diagnostic(q,test,root/'direct-comparison.png');print(json.dumps(report))
if __name__=='__main__':main()
