"""Experimental PyTorch span tagger. Literal mentions only; not CAD geometry."""
import argparse,json,random,re,hashlib,unicodedata
from pathlib import Path
from collections import Counter
from functools import lru_cache
import torch
from torch import nn
# label | training phrases | held-out paraphrases | literal values
DATA='''BUILDING|proyectar @;dibuja un @;design a @|plano de @;necesito resolver @;layout for a @|casa;vivienda;hotel;escuela;hospital;oficina;edificio multifamiliar;house;school;office building
SHAPE|planta @;forma @;layout @|huella @;distribución general @;footprint @|en L;en U;en T;en H;rectangular;compacta;longitudinal;con patio central;L-shaped;U-shaped
AREA|superficie de @ m2;@ metros cuadrados;@ square metres|área cubierta @ m2;@ m² de superficie;covered area @ sqm|35;75;120;150;220;350;600;125,5;92.5
BEDROOMS|con @ dormitorios;@ habitaciones;@ bedrooms|prever @ cuartos para dormir;@ dormitorios en total;total of @ bedrooms|1;2;3;4;5;6;dos;tres;cuatro;two;three
BATHROOMS|@ baños;con @ sanitarios;@ bathrooms|incorporar @ baños completos;@ baños en total;provide @ bathrooms|1;2;3;4;5;dos;tres;two;three
FLOORS|@ plantas;en @ niveles;@ storeys|distribuido en @ pisos;@ niveles en total;@ floors|1;2;3;dos;two
CLASSROOMS|@ aulas;@ classrooms|sector docente con @ salones de clase;total of @ classrooms|3;6;8;12;24
GUEST_ROOMS|@ habitaciones de hotel;@ guest rooms|alojamiento para @ habitaciones de huéspedes;total of @ guest rooms|6;12;20;40;80
OFFICES|@ oficinas privadas;@ private offices|sector administrativo con @ despachos;total of @ offices|1;2;4;8;12
GARAGE|agregar @;incluir @;with @|reservar espacio para @;provide @|garage;garaje;cochera;parking
NO_GARAGE|@;debe quedar @|expresamente @;the brief specifies @|sin garage;sin cochera;without parking
KITCHEN_OPEN|con @;incluir @;with @|el estar tendrá @;provide @|cocina integrada;cocina abierta;open kitchen
KITCHEN_CLOSED|con @;incluir @;with @|área de cocinar con @;provide @|cocina independiente;cocina cerrada;separate kitchen
LAUNDRY|con @;agregar @;with @|reservar un local para @;service area for @|lavadero;laundry room
NO_LAUNDRY|@;debe ser @|expresamente @;the brief specifies @|sin lavadero;without laundry room
SUITE|con @;incluir @;with @|dormitorio principal con @;master bedroom requires @|baño privado;baño en suite;ensuite bathroom
PATIO|con @;incluir @;with @|organizar alrededor de @;outdoor space @|patio interior;patio central;jardín;courtyard
SITE_WIDTH|lote de @ m de frente;ancho del terreno @ m;site width @ m|frente disponible de @ metros;plot frontage @ metres|5;8;10;12;15;20;12,5
SITE_DEPTH|fondo del lote @ m;profundidad del terreno @ m;site depth @ m|parcela con @ metros de fondo;rear dimension @ m|15;20;25;30;40;35,5
RELATION|@;dejar @;with @|es fundamental que quede @;ensure @|cocina junto al comedor;baño cerca de dormitorios;acceso desde el living;dormitorios al fondo;living al frente;kitchen next to dining room;bedrooms at the rear
UNSUPPORTED|además @;también @;and @|se solicita adicionalmente @;additionally @|cálculo estructural;certificación normativa;dimensionar vigas;structural calculation'''
SLOTS={p[0]:[x.split(';') for x in p[1:]] for p in (l.split('|') for l in DATA.splitlines())};LABELS=['O']+list(SLOTS)
RX=re.compile(r'\d+(?:[.,]\d+)?|[\w²]+|[^\w\s]')
def toks(s):return RX.findall(s)
def generate(n,seed,held=False):
    rng=random.Random(seed);out=[];common=['AREA','SHAPE','BATHROOMS','FLOORS','SITE_WIDTH','SITE_DEPTH','RELATION','PATIO'];groups=[(['casa','vivienda','house','edificio multifamiliar'],['BEDROOMS','GARAGE','KITCHEN_OPEN','LAUNDRY','SUITE']),(['escuela','school'],['CLASSROOMS','OFFICES']),(['hotel'],['GUEST_ROOMS','LAUNDRY']),(['hospital','oficina','office building'],['OFFICES','GARAGE'])]
    for _ in range(n):
        buildings,extras=rng.choice(groups);pool=common+extras;chosen=rng.sample(pool,rng.randint(3,min(9,len(pool))))+['BUILDING']
        if rng.random()<.3:chosen.append('UNSUPPORTED')
        if rng.random()<.3:chosen=[{'GARAGE':'NO_GARAGE','LAUNDRY':'NO_LAUNDRY','KITCHEN_OPEN':'KITCHEN_CLOSED'}.get(k,k) for k in chosen]
        rng.shuffle(chosen);tt=[];yy=[]
        for k in chosen:
            a,b=rng.choice(SLOTS[k][int(held)]).split('@');v=rng.choice(buildings if k=='BUILDING' else SLOTS[k][2]);pre,span,post=map(toks,(a,v,b))
            if tt:tt.append(rng.choice([',',';','.','y','and']));yy.append(0)
            tt+=pre+span+post;yy += [0]*len(pre)+[LABELS.index(k)]*len(span)+[0]*len(post)
        out.append((tt,yy))
    return out
D=1024;G=8
@lru_cache(maxsize=10000)
def feat(s):
    s=''.join(c for c in unicodedata.normalize('NFD',s.lower()) if not unicodedata.combining(c));s='<num>' if re.fullmatch(r'\d+(?:[.,]\d+)?',s) else s;grams=['w:'+s]+['g:'+s[i:i+3] for i in range(max(0,len(s)-2))];ids=[1+int.from_bytes(hashlib.blake2s(g.encode(),digest_size=4).digest(),'little')%(D-1) for g in grams[:G]];return ids+[0]*(G-len(ids))
def batch(rows):
    l=max(len(t) for t,y in rows);x=torch.zeros(len(rows),l,G,dtype=torch.long);y=torch.full((len(rows),l),-100,dtype=torch.long)
    for i,(t,z) in enumerate(rows):x[i,:len(t)]=torch.tensor([feat(v) for v in t]);y[i,:len(z)]=torch.tensor(z)
    return x,y
class Tagger(nn.Module):
    def __init__(self):
        super().__init__();self.emb=nn.Embedding(D,24,padding_idx=0);self.net=nn.Sequential(nn.Conv1d(24,48,5,padding=2),nn.ReLU(),nn.Conv1d(48,48,5,padding=2),nn.ReLU(),nn.Conv1d(48,len(LABELS),1))
    def forward(self,x):
        v=self.emb(x).sum(2)/x.ne(0).sum(2,keepdim=True).clamp(min=1).sqrt();return self.net(v.transpose(1,2)).transpose(1,2)
def spans(tags):
    out=set();i=0
    while i<len(tags):
        t=tags[i];j=i+1
        while j<len(tags) and tags[j]==t:j+=1
        if t:out.add((i,j,LABELS[t]))
        i=j
    return out
def evaluate(m,rows):
    gold=Counter();pred=Counter();hit=Counter();exact=0;errors=[];m.eval()
    with torch.no_grad():
        for i in range(0,len(rows),64):
            part=rows[i:i+64];x,y=batch(part);p=m(x).argmax(-1).tolist()
            for (t,z),g in zip(part,p):
                a,b=spans(z),spans(g[:len(z)]);exact+=a==b
                for _,_,k in a:gold[k]+=1
                for _,_,k in b:pred[k]+=1
                for _,_,k in a&b:hit[k]+=1
                if len(errors)<5 and a!=b:errors.append({'text':' '.join(t),'missing':[(k,' '.join(t[i:j])) for i,j,k in sorted(a-b)],'extra':[(k,' '.join(t[i:j])) for i,j,k in sorted(b-a)]})
    def score(g,p,h):return {'precision':h/max(1,p),'recall':h/max(1,g),'f1':2*h/max(1,g+p),'gold':g}
    return {'examples':len(rows),'exact_brief_accuracy':exact/len(rows),'span':score(sum(gold.values()),sum(pred.values()),sum(hit.values())),'per_slot':{k:score(gold[k],pred[k],hit[k]) for k in SLOTS},'errors':errors}
def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--epochs',type=int,default=12);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);torch.manual_seed(20261204);torch.set_num_threads(2)
    train=generate(2400,17);dev=generate(240,31);test=generate(400,91,True);m=Tagger();opt=torch.optim.AdamW(m.parameters(),lr=.004);rng=random.Random(22);history=[];rng.shuffle(train);bs=[batch(train[i:i+64]) for i in range(0,len(train),64)]
    for epoch in range(a.epochs):
        m.train();rng.shuffle(bs);losses=[]
        for x,y in bs:
            opt.zero_grad();z=m(x);loss=nn.functional.cross_entropy(z.reshape(-1,len(LABELS)),y.reshape(-1),ignore_index=-100);loss.backward();nn.utils.clip_grad_norm_(m.parameters(),2);opt.step();losses.append(float(loss.detach()))
        history.append(sum(losses)/len(losses));print(epoch+1,round(history[-1],4),flush=True)
    r={'torch':torch.__version__,'train_briefs':len(train),'dev_briefs':len(dev),'test_briefs':len(test),'epochs':a.epochs,'labels':LABELS,'loss':history,'dev':evaluate(m,dev),'heldout_templates':evaluate(m,test),'limitations':['Synthetic mixed Spanish/English compositions, shared vocabulary; not independently authored natural briefs.','Mention extraction only; no complete program, topology, geometry or production integration.','Exact values, contradictions, negation and spatial relations require validation.']};(a.out/'report.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n');torch.save({'state_dict':m.state_dict(),'optimizer':opt.state_dict(),'labels':LABELS,'epochs':a.epochs},a.out/'checkpoint.pt');print(json.dumps({k:r['heldout_templates'][k] for k in ['examples','exact_brief_accuracy','span']}))
if __name__=='__main__':main()
