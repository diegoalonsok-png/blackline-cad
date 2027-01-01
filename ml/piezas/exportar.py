"""Pesos de la red → un archivo para el navegador. python3 exportar.py red.pt piezas.bin"""
import sys,json,struct,numpy as np,torch,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import entrenar as T
q=torch.load(sys.argv[1]);n=q['h.weight'].shape[0]-6;T.NC=n;CLS=T.P.CL[:n];net=T.Net();net.load_state_dict(q);net.eval();L=[];B=bytearray()
def put(a):
    while len(B)%4:B.append(0)
    o=len(B);B.extend(a.tobytes());return o
def add(id,c,bn=None):
    w=c.weight.detach().numpy().copy();b=c.bias.detach().numpy().copy() if c.bias is not None else np.zeros(w.shape[0],np.float32)
    if bn is not None:
        g=(bn.weight/torch.sqrt(bn.running_var+bn.eps)).detach().numpy();w*=g[:,None,None,None];b=b*g+bn.bias.detach().numpy()-bn.running_mean.numpy()*g
    f=w.reshape(w.shape[0],-1);s=np.maximum(np.abs(f).max(1),1e-9)/127;q=np.round(f/s[:,None]).astype(np.int8);L.append(dict(id=id,k=c.kernel_size[0],st=c.stride[0],g=c.groups,o=w.shape[0],n=int(q.size),w=put(q),s=put(s.astype(np.float32)),b=put(b.astype(np.float32))))
add('i',net.i[0],net.i[1])
def ds(n,m): add(n+'.d',m.d,m.n);add(n+'.p',m.p,m.m)
for n in 'abcd':
    for i,m in enumerate(getattr(net,n)): ds(f'{n}.{i}',m)
for n in('u1','u2','u3','u4'): ds(n,getattr(net,n))
for n in('ld','lc','lb','la','h'): add(n,getattr(net,n))
h=json.dumps(dict(clases=CLS,capas=L),separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4);open(sys.argv[2],'wb').write(struct.pack('<I',len(h))+h+B);print(len(B)+len(h))
