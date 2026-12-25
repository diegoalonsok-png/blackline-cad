"""Lee temas nuevos de internet para el entrenamiento de cada hora, y los acumula.

    python3 ml/mind/read.py temas.json

Fuentes abiertas: títulos al azar de Wikipedia en castellano e inglés (CC BY-SA) y obras y autores de Vitruvius Digital Library.
Guarda sólo nombres de temas, nunca textos ni mensajes de usuarios. Si una fuente no responde, sigue con lo que ya tenía.
"""
import json,re,sys,time,urllib.request
from pathlib import Path
AGENT={'User-Agent':'BlacklineMindTraining/1.0 (https://blackline-cad.org/mind/)'}
# Lee sin parar lo que entra en la hora: hasta 30 tandas por idioma, y recuerda los últimos 200.000 temas.
PASSES,KEEP=30,200000
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u,headers=AGENT),timeout=20) as r:return json.load(r)
def good(t):return 3<=len(t)<=48 and not re.search(r'[:/()\d]|^(?:Anexo|List|Lista)\b',t)
def main():
    p=Path(sys.argv[1]);T=json.loads(p.read_text()) if p.exists() else {'es':[],'en':[]};new=0
    for l in ('es','en'):
        for _ in range(PASSES):
            try:
                L=[x['title'] for x in get(f'https://{l}.wikipedia.org/w/api.php?action=query&list=random&rnnamespace=0&rnlimit=500&format=json')['query']['random'] if good(x['title'])];have=set(T[l]);add=[t for t in L if t not in have];T[l]+=add;new+=len(add)
            except Exception as e:print('wikipedia',l,e)
            time.sleep(1)
    try:
        W=[re.split(r' · |; ?http|, ',str(w.get('title') or ''))[0] for w in get('https://vitruvius-digital-library.org/data/index/classics/manifest.json')['index'] if w['lang'] in ('la','en','es')]
        for l in ('es','en'):T[l]+=[t for t in dict.fromkeys(W) if good(t) and t not in set(T[l])]
    except Exception as e:print('vitruvius',e)
    for l in T:T[l]=T[l][-KEEP:]
    p.write_text(json.dumps(T,ensure_ascii=False));print(f'{new} temas nuevos; {len(T["es"])} en castellano y {len(T["en"])} en inglés')
if __name__=='__main__':main()
