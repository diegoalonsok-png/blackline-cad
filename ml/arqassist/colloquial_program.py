"""Colloquial Spanish fine-tuning; separate synthetic challenge and manual examples."""
import argparse,json,random,re,copy
from pathlib import Path
import torch
from torch import nn
import train_program_language as L
# training frames / challenge frames / extra values
DATA='''BUILDING|haceme una @;quiero una @;armame un @|me podes hacer una planta de @;me gustaría tener una @|casita;edificio de departamentos
SHAPE|que sea @;hacela @;tipo @|me sirve una planta @;la quiero @|cuadrada;alargada
AREA|de @ m2;unos @ mts2;@ m² cubiertos|que ronde los @ metros cuadrados;aprox @ m2|85;125,5
BEDROOMS|@ dorm;@ hab;@ dormis;@ cuartos|necesito @ piezas;que entren @ dormitorios|una;cinco
BATHROOMS|@ banos;@ wc;@ baños|poneme @ sanitarios;que tenga @ baños|una
FLOORS|todo en @ planta;@ pisos|repartido en @ plantas;que sea de @ piso|una
CLASSROOMS|@ aulas;@ salones|que entren @ aulas;necesito @ salones de clase|
GUEST_ROOMS|@ hab de hotel;@ cuartos de hotel|que entren @ habitaciones de huéspedes;necesito @ habitaciones de hotel|
OFFICES|@ oficinas;@ despachos|poneme @ oficinas privadas;un sector con @ despachos|
GARAGE|sumale @;dejame lugar para @|metele @;quiero que entre @|estacionamiento
NO_GARAGE|pero @;dejalo @|mejor que quede @;prefiero @|sin estacionamiento
KITCHEN_OPEN|ponele @;quiero @|dejame @;que el estar tenga @|cocina americana
KITCHEN_CLOSED|ponele @;quiero @|mejor que tenga @;dejame @|cocina separada
LAUNDRY|sumale @;agregame @|dejame un lugar para @;quiero un @|lavadero aparte
NO_LAUNDRY|pero @;dejalo @|no me hace falta, hacelo @;mejor @|
SUITE|el principal con @;poneme @|el cuarto grande tiene que tener @;quiero que el principal tenga @|baño propio
PATIO|dejame @;ponele @|que todo de a un @;quiero un @|patio interno;patio
SITE_WIDTH|terreno de @ mts de frente;frente @ m;el lote tiene @ de ancho|tengo un lote de @ metros de ancho;me dan @ m de frente|8,66
SITE_DEPTH|@ mts de fondo;fondo @ m;el terreno tiene @ de largo|el lote mide @ metros de profundidad;me quedan @ m de fondo|35,5
RELATION|@;dejame @;quiero @|me gustaría que quede @;fijate que queden @|cocina al lado del comedor;cuartos atrás;baño cerca de los cuartos
UNSUPPORTED|tambien necesito @;y hace @|de paso quiero @;me falta @|calculo de vigas'''
MANUAL=['haceme una [BUILDING:casa] de [AREA:120] m2 con [BEDROOMS:3] dorm y [BATHROOMS:2] baños, [NO_GARAGE:sin garage]','quiero una [BUILDING:casita] [SHAPE:en L] de [AREA:85] mts2 [BEDROOMS:dos] cuartos y [PATIO:patio interno]','dibujame una [BUILDING:vivienda] de [AREA:150] m2','un [BUILDING:hotel] con [GUEST_ROOMS:20] hab de hotel y [FLOORS:2] pisos','en el lote tengo [SITE_WIDTH:8,66] metros de frente y [SITE_DEPTH:30] de fondo, quiero una [BUILDING:casa]','quiero [KITCHEN_OPEN:cocina integrada], [LAUNDRY:lavadero aparte], [RELATION:dormitorios al fondo]','una [BUILDING:escuela] con [CLASSROOMS:8] aulas y [OFFICES:2] oficinas privadas','armame una [BUILDING:casa] [SHAPE:en U] con [BEDROOMS:4] dormitorios, [BATHROOMS:3] baños, el principal con [SUITE:baño propio]','una [BUILDING:casa] [AREA:90]m2 [BEDROOMS:3] hab [BATHROOMS:1] bano [NO_LAUNDRY:sin lavadero]','para [BUILDING:oficina] necesito [OFFICES:4] despachos y [GARAGE:cochera]']
def manual():
 out=[]
 for s in MANUAL:
  t=[];y=[];last=0
  for m in re.finditer(r'\[([A-Z_]+):([^\]]+)\]',s):
   a=L.toks(s[last:m.start()]);b=L.toks(m[2]);t+=a+b;y += [0]*len(a)+[L.LABELS.index(m[1])]*len(b);last=m.end()
  a=L.toks(s[last:]);out.append((t+a,y+[0]*len(a)))
 return out
def main():
 p=argparse.ArgumentParser();p.add_argument('--base',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--epochs',type=int,default=6);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);torch.set_num_threads(2);torch.manual_seed(71204);rng=random.Random(47)
 original=copy.deepcopy(L.SLOTS);replay=L.generate(400,96)
 for line in DATA.splitlines():
  k,tr,te,values=line.split('|');L.SLOTS[k][0]=tr.split(';');L.SLOTS[k][1]=te.split(';');L.SLOTS[k][2]=[v for v in original[k][2] if not re.search(r'[a-z]',v,re.I) or v in ['dos','tres','cuatro','casa','vivienda','escuela','hotel','hospital','oficina','patio central','patio interior','jardín','garage','garaje','cochera','sin garage','sin cochera','lavadero','sin lavadero','cocina integrada','cocina abierta','cocina independiente','cocina cerrada','baño privado','baño en suite','cocina junto al comedor','baño cerca de dormitorios','acceso desde el living','dormitorios al fondo','living al frente','en L','en U','en T','en H','rectangular','compacta','longitudinal','con patio central','cálculo estructural','certificación normativa','dimensionar vigas']]+[v for v in values.split(';') if v]
  if not L.SLOTS[k][2]:L.SLOTS[k][2]=original[k][2]
 train=L.generate(1800,23);challenge=L.generate(400,301,True);hand=manual()
 # Preserve all labelled spans and numbers; randomly drop punctuation and transpose letters in context.
 for t,y in train:
  for i in range(len(t)-1,-1,-1):
   s=t[i]
   if y[i]==0 and s in [',',';','.'] and rng.random()<.5:t.pop(i);y.pop(i)
   elif y[i]==0 and len(s)>4 and s.isalpha() and rng.random()<.08:
    j=rng.randrange(1,len(s)-1);t[i]=s[:j]+s[j+1]+s[j]+s[j+2:]
 train+=replay;m=L.Tagger();m.load_state_dict(torch.load(a.base,weights_only=True)['state_dict']);before=L.evaluate(m,challenge);manual_before=L.evaluate(m,hand)
 rng.shuffle(train);batches=[L.batch(train[i:i+64]) for i in range(0,len(train),64)];opt=torch.optim.AdamW(m.parameters(),lr=.0015);losses=[]
 for ep in range(a.epochs):
  m.train();rng.shuffle(batches);total=0
  for x,y in batches:
   opt.zero_grad();z=m(x);loss=nn.functional.cross_entropy(z.reshape(-1,len(L.LABELS)),y.reshape(-1),ignore_index=-100);loss.backward();nn.utils.clip_grad_norm_(m.parameters(),2);opt.step();total+=float(loss.detach())
  losses.append(total/len(batches));print('epoch',ep+1,losses[-1],flush=True)
 after=L.evaluate(m,challenge);manual_after=L.evaluate(m,hand);r={'torch':torch.__version__,'train_colloquial':1800,'replay':400,'epochs':a.epochs,'before':before,'after':after,'manual_before':manual_before,'manual_after':manual_after,'loss':losses,'limits':'Synthetic compositions and 10 illustrative hand-written briefs; literal spans only; not arbitrary brief understanding or geometry.'};(a.out/'colloquial-report.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));torch.save({'state_dict':m.state_dict(),'optimizer':opt.state_dict(),'labels':L.LABELS},a.out/'colloquial-checkpoint.pt');print(json.dumps({k:{'f1':r[k]['span']['f1'],'exact':r[k]['exact_brief_accuracy']} for k in ['before','after','manual_before','manual_after']}))
if __name__=='__main__':main()
