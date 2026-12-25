"""Entrena el cuerpo calloso (PyTorch) y deja sus pesos para la versión en Rust.

    ml/mind/build.sh && python3 ml/mind/train.py --out mind [--seed 7]

Lee cada frase con la misma biblioteca de Rust que usa el navegador. La prueba son 98 frases escritas aparte, más una quinta parte de las del modelo abierto.
"""
import argparse,ctypes,json,random,re,struct,unicodedata
from pathlib import Path
import torch
from torch import nn
from phrases import KINDS,TRAIN,TEST,T_ES,T_EN,O_ES,O_EN,C

D=4096;lib=ctypes.CDLL('/tmp/libcallosum.so');lib.input.restype=ctypes.POINTER(ctypes.c_ubyte);lib.features.restype=ctypes.POINTER(ctypes.c_float);lib.embed.argtypes=[ctypes.c_size_t]
# Igual que plain() en mind/callosum.mjs.
def plain(s):return re.sub('[¡¿«»“”‘’–—…·]',' ',''.join(c for c in unicodedata.normalize('NFKD',s.lower()) if not unicodedata.combining(c)))
def vec(s):
    b=plain(s).encode()[:1200];ctypes.memmove(lib.input(),b,len(b));lib.embed(len(b));return torch.tensor(lib.features()[:D])
def fill(f,es,r):
    out=f
    while '{t}' in out:out=out.replace('{t}',r.choice(T_ES if es else T_EN),1)
    while '{n}' in out:out=out.replace('{n}',str(r.choice([2,3,4,5,8,12,20,36,75,90,120,250])),1)
    return out.replace('{o}',r.choice(O_ES if es else O_EN)).replace('{c}',r.choice(C))
# Maneras de pedir que no cambian qué se pide.
PRE=['','','','','che, ','por favor ','podes ayudarme? ','necesito ayuda: ','please ','can you help? ','hey, ','bueno ']
def typo(s,r):
    """Como se escribe de verdad: letras salteadas, cambiadas o sin espacio."""
    c=list(s)
    for _ in range(1+len(c)//28):
        i=r.randrange(max(1,len(c)-1));k=r.random()
        if k<.4:del c[i]
        elif k<.7 and i+1<len(c):c[i],c[i+1]=c[i+1],c[i]
        elif k<.85:c.insert(i,c[i])
        elif c[i]==' ':del c[i]
    return ''.join(c)
def meaning(name,texts):
    """Vectores de significado de un modelo semántico multilingüe. Sólo se usa al entrenar; el navegador no lo carga."""
    from transformers import AutoModel,AutoTokenizer
    K=AutoTokenizer.from_pretrained(name);M=AutoModel.from_pretrained(name).eval();out=[]
    with torch.no_grad():
        for i in range(0,len(texts),64):
            t=K(['query: '+x for x in texts[i:i+64]],padding=True,truncation=True,max_length=64,return_tensors='pt');h=M(**t).last_hidden_state*t['attention_mask'][...,None];v=h.sum(1)/t['attention_mask'].sum(1,keepdim=True);out.append(nn.functional.normalize(v,dim=1))
    return torch.cat(out)
def main():
    a=argparse.ArgumentParser();a.add_argument('--out',type=Path,default=Path('mind'));a.add_argument('--seed',type=int,default=7);a.add_argument('--epochs',type=int,default=25);a.add_argument('--topics',type=Path);a.add_argument('--teacher',help='modelo semántico abierto que enseña, por ejemplo intfloat/multilingual-e5-small');o=a.parse_args()
    if o.topics and o.topics.exists():
        # Temas leídos de internet: cada hora la red practica con nombres que no había visto.
        more_=json.loads(o.topics.read_text());rr=random.Random(o.seed)
        for T_,l in ((T_ES,'es'),(T_EN,'en')):T_.extend(rr.sample(more_[l],min(400,len(more_[l]))))
    r=random.Random(o.seed);torch.manual_seed(o.seed);torch.set_num_threads(2);rows=[]
    for k,name in enumerate(KINDS):
        F=TRAIN[name];half=len(F)//2
        for i,f in enumerate(F):
            for _ in range(10 if '{' in f else 5):rows.append(((r.choice(PRE) if name!='talk' else '')+fill(f,i<half,r),k))
    # Frases variadas escritas por un modelo abierto (Gemma 4) para enseñarle a éste: 4/5 entrenan, 1/5 prueba.
    more=json.loads(Path(__file__).with_name('open-phrases.json').read_text());T2=[]
    for k,name in enumerate(KINDS):
        for i,q in enumerate(more[name]):
            if i%5==0:T2.append((q,k))
            else:rows+=[(q,k)]*3
    X=torch.stack([vec(q) for q,_ in rows]);Y=torch.tensor([k for _,k in rows]);T=[(q,k) for k,n in enumerate(KINDS) for q in TEST[n]];V=torch.stack([vec(q) for q,_ in T]);Z=torch.tensor([k for _,k in T])
    S=(slice(0,D//2),slice(D//2,D));m=nn.Linear(D,len(KINDS));op=torch.optim.AdamW(m.parameters(),lr=.03,weight_decay=.03);w=1/torch.bincount(Y).float();w=w/w.mean()
    soft=nn.functional.one_hot(Y,len(KINDS)).float();taught={}
    if o.teacher:
        # El maestro aprende de las frases con respuesta, y después responde variantes nuevas con errores de tipeo para que la red chica las aprenda.
        base=list(dict.fromkeys(rows));extra=[typo(q,r) for q,_ in base]+[typo(r.choice(PRE)+q,r) for q,_ in r.sample(base,len(base)//2)];E=meaning(o.teacher,[q for q,_ in base]+extra+[q for q,_ in T]);n=len(base);B=torch.tensor([k for _,k in base]);h=nn.Linear(E.shape[1],len(KINDS));oh=torch.optim.AdamW(h.parameters(),lr=.02,weight_decay=.01)
        for _ in range(400):oh.zero_grad();nn.functional.cross_entropy(h(E[:n])*4,B,label_smoothing=.03).backward();oh.step()
        with torch.no_grad():
            p=(h(E[n:n+len(extra)])*4).softmax(1);keep=p.max(1).values>.7;taught={'teacher':o.teacher,'teacher_accuracy':round(float((h(E[n+len(extra):]).argmax(1)==Z).float().mean()),4),'taught_phrases':int(keep.sum())}
        X=torch.cat((X,torch.stack([vec(q) for q,k in zip(extra,keep.tolist()) if k])));soft=torch.cat((soft,p[keep]));Y=torch.cat((Y,p[keep].argmax(1)))
    for _ in range(o.epochs):
        for b in torch.randperm(len(Y)).split(128):
            x=nn.functional.dropout(X[b],.25);z=[x[:,s]@m.weight[:,s].T+m.bias/2 for s in S];loss=lambda z:(-(soft[b]*.95+.05/len(KINDS))*z.log_softmax(1)*w).sum(1).mean()
            # Los dos juntos, y cada uno tiene que saber responder solo.
            op.zero_grad();(loss(z[0]+z[1])+.35*loss(z[0])+.35*loss(z[1])).backward();op.step()
    V2=torch.stack([vec(q) for q,_ in T2]);Z2=torch.tensor([k for _,k in T2]);W=m.weight.detach();s=float(W.abs().max()/127);q=(W/s).round().clamp(-127,127);z=V@(q*s).T+m.bias.detach();P=z.softmax(1);g=z.argmax(1);A=[(V[:,h]@(q*s)[:,h].T+m.bias.detach()/2).argmax(1) for h in S];same=A[0]==A[1];ok=(P.max(1).values>.6)&same|(P.max(1).values>.85)
    R={'kinds':KINDS,'seed':o.seed,**taught,'trained_on':len(rows),'patterns':sum(map(len,TRAIN.values())),'test_phrases':len(T),'test_accuracy':round(float((g==Z).float().mean()),4),
       'by_kind':{n:round(float((g[Z==k]==k).float().mean()),3) for k,n in enumerate(KINDS)},'left_alone':round(float((A[0]==Z).float().mean()),4),'right_alone':round(float((A[1]==Z).float().mean()),4),'agree':round(float(same.float().mean()),3),'sure':round(float(ok.float().mean()),3),'accuracy_when_sure':round(float((g==Z)[ok].float().mean()),4),
       'open_test_phrases':len(T2),'open_test_accuracy':round(float(((V2@(q*s).T+m.bias.detach()).argmax(1)==Z2).float().mean()),4),
       'errors':[[t,KINDS[k],KINDS[int(j)]] for (t,k),j in zip(T,g) if k!=int(j)]}
    o.out.mkdir(parents=True,exist_ok=True);(o.out/'callosum.bin').write_bytes(struct.pack('<f',s)+struct.pack(f'<{len(KINDS)}f',*m.bias.tolist())+struct.pack(f'{q.numel()}b',*q.int().flatten().tolist()))
    (Path(__file__).with_name('report.json') if o.out==Path('mind') else o.out/'report.json').write_text(json.dumps(R,indent=1,ensure_ascii=False)+'\n');print(json.dumps(R,ensure_ascii=False,indent=1))
if __name__=='__main__':main()
