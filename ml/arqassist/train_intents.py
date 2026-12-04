"""Small offline PyTorch intent baseline. Numerical constraints remain with the CAD brief parser."""
import argparse, hashlib, json, random, re, unicodedata
from pathlib import Path
import torch
from torch import nn
LABELS=['house','suite','bedroom','bathroom','kitchen','living','catalogue','unsupported']
TRAIN={
'house':['casa de {a} m2 con {n} dormitorios y {b} baños cocina living','vivienda de {a} metros cuadrados con {n} habitaciones y {b} baños','house of {a} sqm with {n} bedrooms {b} bathrooms kitchen living','planta de una casa con {n} habitaciones {b} baños y comedor','dibuja una casa de {a} m² con {n} dormitorios','proyectar vivienda de {a} m2 con cocina y living'],
'suite':['habitacion de {w}x{d} con baño privado','dormitorio {w} x {d} + baño','{n} habitaciones cada una con su baño','bedroom {w} by {d} with ensuite bathroom','hacer un cuarto de {w} por {d} y un baño al fondo','dormitorio en suite con baño de {w}x{d}'],
'bedroom':['habitacion de {w}x{d} con cama y placard','dibuja {n} dormitorios de {w} por {d}','bedroom {w} by {d} with wardrobe','armar cuarto con cama doble','hacer dormitorio de {w} mts por {d} mts','cuarto {w}x{d}','necesito cuarto de {w} por {d}'],
'bathroom':['baño de {w}x{d} con inodoro bide y ducha','dibuja un baño con bañadera y lavatorio','bathroom {w} by {d} with toilet and basin','hacer toilette con inodoro y bacha','baño completo de {w} por {d}'],
'kitchen':['cocina de {w}x{d} con isla','armar cocina con heladera y anafe','kitchen {w} by {d} with island','dibuja cocina en L con mesada','cocina integrada con barra y bacha'],
'living':['living de {w}x{d} con mesa para seis','hacer sala de estar con sillones','living room {w} by {d} with sofa','dibujar estar comedor con mesa y sillas','armar salon con sofa y mesa'],
'catalogue':['buscar casas de {a} m2','mostrar plantas de vivienda','ver modelos de baños','insertar un bloque de inodoro','find house plans','buscar bloques de ventanas','mostrar cocinas del catálogo','ver casas','casa','casas','house','baño','cocina','dormitorio','living'],
'unsupported':['calcular estructura de puente','render de fachada brutalista','exportar archivo dwg','diseñar torre de 30 pisos','hacer presupuesto de obra','calcular viento en edificio alto','renderizar perspectiva exterior']}
TEST={
'house':['necesito una vivienda de {a} m², {n} cuartos, {b} baños y cocina comedor','hacerme una casa {a} m2 {n} dormitorios + {b} baños','design a {a} square metre house with {n} bedrooms and {b} bathrooms'],
'suite':['dibujame una habitacion {w}x{d} mas baño','quiero dormitorio con baño en suite','make a bedroom and its own bathroom'],
'bedroom':['necesito un dormitorio con placar de {w}x{d}','create a bedroom with a double bed','dibujar un cuarto {w} x {d}'],
'bathroom':['quiero un sanitario con inodoro y bidet','make a bathroom with a bathtub','dibujame un baño de {w}x{d}'],
'kitchen':['necesito cocina con barra central','make a kitchen with sink and stove','dibujame una cocina {w} por {d}'],
'living':['quiero un living comedor con sillones','design a living room with a dining table','dibujame sala de estar de {w}x{d}'],
'catalogue':['mostrame planos de casas de {a} metros','buscar una cocina en la galeria','show bathroom models from catalogue'],
'unsupported':['calcular una viga de hormigon','hacer una imagen de la fachada','convertir plano pdf a dxf']}
def normalize(s):
    s=''.join(c for c in unicodedata.normalize('NFD',s.lower()) if not unicodedata.combining(c))
    return re.sub(r'\d+(?:[.,]\d+)?','0',s)
CONCEPTS=[r'\b(?:casa|casas|house|houses|vivienda|viviendas|home)\b',r'\b(?:cuarto|cuartos|habitacion|habitaciones|dormitorio|dormitorios|bedroom|bedrooms)\b',r'\b(?:bano|banos|bath|bathroom|bathrooms|toilette|sanitario)\b',r'\b(?:suite|ensuite|privado|privada|propio|propia|own)\b',r'\b(?:cocina|cocinas|kitchen|kitchens)\b',r'\b(?:living|comedor|salon|estar|sofa)\b',r'\b(?:buscar|busca|ver|mostrar|mostrame|find|show|catalogo|catalogue|galeria|bloque|bloques|modelos)\b',r'\b(?:calcular|calculo|render|renderizar|fachada|exportar|convertir|estructura|viga|presupuesto|torre)\b',r'\b(?:cama|placard|placar|armario|wardrobe|bed)\b',r'\b(?:inodoro|bide|bidet|ducha|banadera|bathtub|toilet|basin)\b',r'\b(?:isla|island|anafe|heladera|mesada|sink|stove|bacha)\b',r'\b(?:m2|sqm|metros cuadrados|square metre|superficie)\b|m²',r'\b(?:planta|planos|plan|plans|floor)\b']
def features(s,dim=512):
    s=normalize(s); v=torch.zeros(dim); grams=re.findall(r'\w+|\+',s)+[s[i:i+n] for n in (3,4) for i in range(len(s)-n+1)]
    for g in grams:
        i=int.from_bytes(hashlib.blake2s(g.encode(),digest_size=4).digest(),'little')%dim;v[i]+=1
    return torch.cat((v/v.norm().clamp(min=1),torch.tensor([float(bool(re.search(p,s))) for p in CONCEPTS])))
def examples(templates,repeat,seed):
    rng=random.Random(seed); out=[]
    for label,forms in templates.items():
        for form in forms:
            for _ in range(repeat):
                q=form.format(a=rng.choice([70,90,120,150,180,250]),n=rng.randint(2,5),b=rng.randint(1,4),w=rng.randint(2,5),d=rng.randint(3,7));out.append((q,LABELS.index(label)))
    rng.shuffle(out);return out
def main():
    p=argparse.ArgumentParser();p.add_argument('--output',default='intent-model.json');p.add_argument('--epochs',type=int,default=100);p.add_argument('--colloquial-count',type=int,default=0);args=p.parse_args()
    torch.manual_seed(17);torch.set_num_threads(1)
    train=examples(TRAIN,12,17);test=examples(TEST,4,31)
    colloquial_test=[]
    if args.colloquial_count:
        from colloquial_corpus import generate, TRAIN as C_TRAIN, HOLDOUT as C_TEST
        train += [(r['prompt'],LABELS.index(r['label'])) for r in generate(C_TRAIN,args.colloquial_count,17,'train')]
        colloquial_test = [(r['prompt'],LABELS.index(r['label'])) for r in generate(C_TEST,500,31,'holdout')]
    def tensor(rows):return torch.stack([features(q) for q,_ in rows]),torch.tensor([y for _,y in rows])
    X,Y=tensor(train);V,Z=tensor(test);m=nn.Sequential(nn.Linear(512+len(CONCEPTS),48),nn.ReLU(),nn.Linear(48,len(LABELS)));opt=torch.optim.AdamW(m.parameters(),lr=.012)
    for _ in range(args.epochs):
        opt.zero_grad();loss=nn.functional.cross_entropy(m(X),Y);loss.backward();opt.step()
    with torch.no_grad():
        pred=m(V).argmax(1);acc=float((pred==Z).float().mean());wrong=[{'prompt':q,'expected':LABELS[y],'predicted':LABELS[int(k)]} for (q,y),k in zip(test,pred) if y!=int(k)]
        report={'train_examples':len(train),'heldout_examples':len(test),'train_templates':sum(map(len,TRAIN.values())),'heldout_templates':sum(map(len,TEST.values())),'epochs':args.epochs,'heldout_accuracy':acc,'errors':wrong,'labels':LABELS,'features':'hashed character/word grams plus architectural vocabulary'}
        if colloquial_test:
            C,T=tensor(colloquial_test); cp=m(C).argmax(1)
            report['colloquial_holdout_accuracy']=float((cp==T).float().mean())
            report['colloquial_holdout_examples']=len(colloquial_test)
            report['colloquial_train_examples']=args.colloquial_count
            report['colloquial_by_label']={label: {'correct':int(((cp==T)&(T==i)).sum()),'total':int((T==i).sum())} for i,label in enumerate(LABELS)}
        Path(args.output).write_text(json.dumps({'model':{k:v.tolist() for k,v in m.state_dict().items()},'report':report},ensure_ascii=False));print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
