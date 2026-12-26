"""Arma las miniaturas de Blocks y la lámina de la paleta de Axo. python3 scripts/casa3d-fotos.py <carpeta de casa3d-fotos.cjs>"""
import sys,json
from pathlib import Path
from PIL import Image,ImageChops
R=Path(__file__).resolve().parent.parent;F=Path(sys.argv[1]);J=json.load(open(R/'axo/blocks3d/index.json'));A=R/'assets/casa3d/v1';I=json.load(open(A/'index.json'))['items']
def fit(im,w,h,m=.08):
    bg=Image.new('RGB',im.size,im.getpixel((2,2)));b=ImageChops.difference(im,bg).convert('L').point(lambda v:255 if v>12 else 0).getbbox();c=im.crop(b);k=min(w*(1-2*m)/c.width,h*(1-2*m)/c.height);c=c.resize((max(1,round(c.width*k)),max(1,round(c.height*k))),Image.LANCZOS);o=Image.new('RGB',(w,h),im.getpixel((2,2)));o.paste(c,((w-c.width)//2,(h-c.height)//2));return o
H=[i for i in J['items'] if i['cat']=='home'];S=Image.new('RGB',(1200,150*J['rows']['home']),'white')
for i in H:
    im=Image.open(F/(i['id'][5:]+'.png')).convert('RGB');S.paste(fit(im,200,150),(i['s']%6*200,i['s']//6*150));fit(im,560,420).save(A/(i['id'][5:]+'.webp'),quality=84,method=6)
S.save(R/'axo/blocks3d/home.webp',quality=84,method=6)
for i in I:
    if i.get('kit'):fit(Image.open(F/('auto-'+i['kit']+'.png')).convert('RGB'),560,420).save(A/(i['id']+'.webp'),quality=84,method=6)
