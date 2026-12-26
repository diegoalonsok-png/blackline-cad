"""Miniaturas de «Casa completa» sin navegador (26 dic 2026), con el motor plano de Axo: la casilla de la paleta de Axo
   (axo/blocks3d/home.webp, 200 × 150) y la vista de Blocks (assets/casa3d/v1/<id>.webp, 560 × 420). Las demás casillas quedan como están.
   python3 scripts/casa3d-miniaturas.py <id…>   (ids sin «casa-»)"""
import sys,json,subprocess,tempfile,pathlib
from PIL import Image
root=pathlib.Path(__file__).resolve().parent.parent;ids=sys.argv[1:];J=json.load(open(root/'axo/blocks3d/index.json'));by={i['id']:i for i in J['items']}
def shots(w,h):
    d=tempfile.mkdtemp();subprocess.run(['node',str(root/'scripts/axo-plano.mjs'),d,str(w),str(h),*['casa-'+i for i in ids]],check=True)
    for i in ids:
        W,H=json.load(open(f'{d}/casa-{i}.json'));yield i,Image.frombytes('RGBA',(W,H),open(f'{d}/casa-{i}.rgba','rb').read()).convert('RGB')
sp=root/'axo/blocks3d/home.webp';old=Image.open(sp).convert('RGB');rows=J['rows']['home'];S=Image.new('RGB',(1200,150*rows),'white');S.paste(old,(0,0))
for i,im in shots(400,300):s=by['casa-'+i]['s'];S.paste(im.resize((200,150),Image.LANCZOS),(s%6*200,s//6*150))
S.save(sp,quality=82,method=6)
for i,im in shots(560,420):im.resize((560,420),Image.LANCZOS).save(root/f'assets/casa3d/v1/{i}.webp',quality=82,method=6)
print(len(ids),'miniaturas')
