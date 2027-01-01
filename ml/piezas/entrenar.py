"""Entrena el reconocedor de piezas en planta. python3 entrenar.py salida.pt minutos [inicio.pt]"""
import sys,time,math,random,os
import numpy as np,cv2,torch,torch.nn as nn,torch.nn.functional as F
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import plantas as P
NC=len(P.CL)
class DS(nn.Module):
    def __init__(s,a,b,st=1,k=3):
        super().__init__();s.d=nn.Conv2d(a,a,k,st,k//2,groups=a,bias=False);s.n=nn.BatchNorm2d(a);s.p=nn.Conv2d(a,b,1,bias=False);s.m=nn.BatchNorm2d(b);s.r=a==b and st==1
    def forward(s,x): y=F.relu(s.m(s.p(F.relu(s.n(s.d(x))))));return x+y if s.r else y
class Net(nn.Module):
    def __init__(s,c=(16,32,64,112,160),q=64):
        super().__init__();s.i=nn.Sequential(nn.Conv2d(2,c[0],5,2,2,bias=False),nn.BatchNorm2d(c[0]),nn.ReLU())
        s.a=nn.Sequential(DS(c[0],c[1],2),DS(c[1],c[1]),DS(c[1],c[1]));s.b=nn.Sequential(DS(c[1],c[2],2,5),DS(c[2],c[2],1,5),DS(c[2],c[2],1,5));s.c=nn.Sequential(DS(c[2],c[3],2,5),*[DS(c[3],c[3],1,5) for _ in range(3)]);s.d=nn.Sequential(DS(c[3],c[4],2,5),DS(c[4],c[4],1,5),DS(c[4],c[4],1,5))
        s.ld=nn.Conv2d(c[4],q,1);s.lc=nn.Conv2d(c[3],q,1);s.lb=nn.Conv2d(c[2],q,1);s.la=nn.Conv2d(c[1],q,1);s.u1=DS(q,q,1,5);s.u2=DS(q,q,1,5);s.u3=DS(q,q,1,3);s.u4=DS(q,q,1,3);s.h=nn.Conv2d(q,NC+6,1)
        with torch.no_grad(): s.h.bias.zero_();s.h.bias[:NC]=-4.
    def forward(s,x):
        a=s.a(s.i(x));b=s.b(a);c=s.c(b);d=s.d(c);up=lambda t:F.interpolate(t,scale_factor=2,mode='nearest')
        y=s.u1(up(s.ld(d))+s.lc(c));y=s.u2(up(y)+s.lb(b));y=s.u4(s.u3(up(y)+s.la(a)));return s.h(y)
S=320;G=S//4
def sample(seed):
    R=P.R;R.seed(seed);np.random.seed(seed%2**32);z=R.uniform(.86,1.16);n=int(round(S*z/32)*32);z=n/S;s=P.scene(n);x,m=P.render(s,n);t=[list(q) for q in P.targets(s,n)]
    if n!=S:
        x=cv2.resize(x,(S,S),interpolation=cv2.INTER_AREA if n>S else cv2.INTER_LINEAR);m=cv2.resize(m,(S,S),interpolation=cv2.INTER_AREA if n>S else cv2.INTER_LINEAR)
        for q in t:
            for i in(1,2,3,4):q[i]/=z
    # imagen: y hacia abajo = y de escena (se usa tal cual: la orientación va en coordenadas de imagen)
    return (x*255).astype(np.uint8),(m*255).astype(np.uint8),np.array(t,np.float32).reshape(-1,8)
def dih(x,m,t,k):
    t=t.copy()
    if k&4: x=x[:,::-1];m=m[:,::-1];t[:,1]=S-t[:,1];t[:,5]*=-1
    for _ in range(k&3): # giro: (x,y)->(y,S-x)
        x=np.rot90(x);m=np.rot90(m);a=t[:,1].copy();t[:,1]=t[:,2];t[:,2]=S-a;a=t[:,3].copy();t[:,3]=t[:,4];t[:,4]=a;a=t[:,5].copy();t[:,5]=t[:,6];t[:,6]=-a
    return x,m,t
def enc(t):
    h=np.zeros((NC,G,G),np.float32);r=np.zeros((6,G,G),np.float32);w=np.zeros((G,G),np.float32);o=np.zeros((G,G),np.float32);yy,xx=np.mgrid[:G,:G]
    for c,x,y,a,b,dx,dy,k in t:
        gx,gy=x/4,y/4;i,j=min(G-1,int(gx)),min(G-1,int(gy));sx=max(.7,a/4*.11);sy=max(.7,b/4*.11);sx,sy=min(sx,3.2),min(sy,3.2);g=np.exp(-((xx-i)**2/(2*sx*sx)+(yy-j)**2/(2*sy*sy)));h[int(c)]=np.maximum(h[int(c)],g);h[int(c),j,i]=1
        for dj in(-1,0,1):
            for di in(-1,0,1):
                u,v=i+di,j+dj
                if 0<=u<G and 0<=v<G:
                    q=1. if di==dj==0 else .35
                    if q>w[v,u]: r[:,v,u]=(gx-u-.5,gy-v-.5,math.log(max(a,4)/32),math.log(max(b,4)/32),dx,dy);w[v,u]=q;o[v,u]=k*q
    return h,r,w,o
class Data(torch.utils.data.IterableDataset):
    def __iter__(s):
        w=torch.utils.data.get_worker_info();cv2.setNumThreads(1);torch.set_num_threads(1);P.load();r=random.Random(time.time_ns()+w.id*977);pool=[]
        while 1:
            try: pool.append(sample(r.randrange(2**31)))
            except Exception as e: continue
            if len(pool)>160: pool.pop(0)
            for _ in range(3):
                x,m,t=dih(*r.choice(pool[-120:]),r.randrange(8));h,g,ww,o=enc(t);yield torch.from_numpy(np.stack([x,m]).copy()),torch.from_numpy(h),torch.from_numpy(g),torch.from_numpy(ww),torch.from_numpy(o)
def loss(y,h,r,w,o):
    p=y[:,:NC];lp,ln=F.logsigmoid(p),F.logsigmoid(-p);q=torch.sigmoid(p);pos=h.eq(1).float();n=pos.sum().clamp(min=1);hm=-(pos*(1-q)**2*lp+(1-pos)*(1-h)**4*q**2*ln).sum()/n
    g=y[:,NC:];W=w.sum().clamp(min=1);l1=lambda a,b:F.smooth_l1_loss(a,b,reduction='none',beta=.1).sum(1);return hm+1.2*(l1(g[:,2:4],r[:,2:4])*w).sum()/W+.6*(l1(g[:,:2],r[:,:2])*w).sum()/W+.8*(l1(g[:,4:],r[:,4:])*o).sum()/o.sum().clamp(min=1),hm.detach()
if __name__=='__main__':
    out,mins=sys.argv[1],float(sys.argv[2]);torch.set_num_threads(2);net=Net().to(memory_format=torch.channels_last);print('par',sum(p.numel() for p in net.parameters()),flush=True)
    if len(sys.argv)>3: 
        q=torch.load(sys.argv[3]);old=q['h.weight'].shape[0]-6;cur=net.state_dict()
        for k in('h.weight','h.bias'):
            n=cur[k].clone();n[:old]=q[k][:old];n[NC:]=q[k][old:];q[k]=n
        net.load_state_dict(q)
    opt=torch.optim.AdamW(net.parameters(),2e-3,weight_decay=1e-3);ema={k:v.clone().float() for k,v in net.state_dict().items()};L=iter(torch.utils.data.DataLoader(Data(),batch_size=12,num_workers=1,prefetch_factor=6));t0=time.time();i=0;A=[];T=mins*60;ts=0;ck=t0
    while time.time()-t0<T:
        f=(time.time()-t0)/T;lr=float(os.environ.get('LR','2.5e-3'))*min(1,(i+1)/200)*(.5+.5*math.cos(math.pi*f))+2e-5
        for g in opt.param_groups:g['lr']=lr
        x,h,r,w,o=next(L);t1=time.time();y=net((x.float()/255).contiguous(memory_format=torch.channels_last));l,hm=loss(y,h,r,w,o);opt.zero_grad();l.backward();nn.utils.clip_grad_norm_(net.parameters(),5);opt.step();A.append((l.item(),hm.item()));i+=1;ts+=time.time()-t1
        d=min(.998,(i+1)/(i+20))
        for k,v in net.state_dict().items(): ema[k].mul_(d).add_(v.float(),alpha=1-d)
        if i%100==0: m=np.mean(A[-100:],0);print(i,round((time.time()-t0)/60,1),'min',m.round(3),'paso',round(ts/i,3),flush=True)
        if time.time()-ck>120: ck=time.time();torch.save({k:v.clone() for k,v in ema.items()},out)
    torch.save(ema,out);print('listo')
