"""Second experiment; original held-out phrases become development material.
Fresh challenge phrase frames are NOT used for training. Still synthetic, not real-world evaluation.
"""
import json,random
from pathlib import Path
import torch
from torch import nn
import train_program_language as L
ROOT=Path(__file__).parent
FRESH={
'BUILDING':'anteproyecto de @;crear una planta para @;propuesta arquitectónica de @',
'SHAPE':'la planta se organiza @;morfología @;overall plan @',
'AREA':'disponer de @ m2 cubiertos;total cubierto de @ metros cuadrados;@ sqm usable space',
'BEDROOMS':'sector privado compuesto por @ dormitorios;se necesitan @ habitaciones para dormir',
'BATHROOMS':'prever un total de @ baños;se precisan @ sanitarios',
'FLOORS':'resolver la construcción en @ niveles;el edificio consta de @ pisos',
'CLASSROOMS':'el programa escolar requiere @ aulas;@ teaching classrooms',
'GUEST_ROOMS':'sector de alojamiento compuesto por @ habitaciones de hotel;@ rooms for guests',
'OFFICES':'administración con @ despachos privados;@ offices for staff',
'GARAGE':'dejar un lugar para @;incorporar un sector de @',
'NO_GARAGE':'dejar el proyecto @;la vivienda quedará @',
'KITCHEN_OPEN':'solicito @;el programa debe incluir @',
'KITCHEN_CLOSED':'solicito @;el programa debe incluir @',
'LAUNDRY':'espacio de servicio destinado a @;prever @',
'NO_LAUNDRY':'resolver el programa @;dejarlo @',
'SUITE':'el dormitorio principal tendrá @;prever acceso a @',
'PATIO':'la propuesta incluye @;se pide un @',
'SITE_WIDTH':'el ancho útil de la parcela es @ m;@ metros de frente disponible',
'SITE_DEPTH':'la longitud del lote es @ m;@ metros de profundidad disponible',
'RELATION':'la condición espacial es @;la prioridad consiste en @',
'UNSUPPORTED':'también hay que realizar @;se requiere que incluya @'}
def main():
    torch.set_num_threads(2);torch.manual_seed(20261205);rng=random.Random(901)
    challenge_frames={k:v[1][:] for k,v in L.SLOTS.items()}
    for k,v in L.SLOTS.items():v[1]=FRESH[k].split(';')
    fresh=L.generate(400,2027,True)
    for k,v in L.SLOTS.items():v[1]=challenge_frames[k]
    base=L.Tagger();base.load_state_dict(torch.load(ROOT/'initial-checkpoint.pt',weights_only=True)['state_dict']);before=L.evaluate(base,fresh)
    # Previously inspected test frames are now training/development material. Never train on fresh.
    for k,v in L.SLOTS.items():v[0]=v[0]+v[1]
    train=L.generate(3600,227);rng.shuffle(train);bs=[L.batch(train[i:i+64]) for i in range(0,len(train),64)]
    model=L.Tagger();model.load_state_dict(base.state_dict());opt=torch.optim.AdamW(model.parameters(),lr=.0015);history=[]
    for ep in range(10):
        model.train();rng.shuffle(bs);losses=[]
        for x,y in bs:
            # Drop out some *context* token features, preserve every annotated value.
            mask=(torch.rand(y.shape)<.08)&(y==0);x1=x.masked_fill(mask.unsqueeze(-1),0)
            opt.zero_grad();z=model(x1);loss=nn.functional.cross_entropy(z.reshape(-1,len(L.LABELS)),y.reshape(-1),ignore_index=-100);loss.backward();nn.utils.clip_grad_norm_(model.parameters(),2);opt.step();losses.append(float(loss.detach()))
        history.append(sum(losses)/len(losses));print(ep+1,round(history[-1],4),flush=True)
    after=L.evaluate(model,fresh)
    report={'torch':torch.__version__,'new_train_briefs':len(train),'epochs':10,'challenge_briefs':len(fresh),'before':before,'after':after,'loss':history,'limitations':['Fresh held-out phrase frames but shared synthetic vocabulary and compositional generator.','Training includes previously inspected holdout, which is no longer a test.','Mention extraction only; no automatic generation or integration.']}
    (ROOT/'refinement-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');torch.save({'state_dict':model.state_dict(),'optimizer':opt.state_dict(),'labels':L.LABELS,'epochs':22},ROOT/'refined-checkpoint.pt')
    print(json.dumps({k:{'f1':report[k]['span']['f1'],'exact':report[k]['exact_brief_accuracy']} for k in ['before','after']}))
if __name__=='__main__':main()
