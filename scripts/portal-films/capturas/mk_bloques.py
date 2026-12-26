import json,sys,glob
from PIL import Image
L=sys.argv[1];ES=L=='es';T=lambda a,b:a if ES else b
D='/tmp/claude-tool-results/b2d8ab40-c1af-5796-8cb4-80df53768c5d'
K=dict(es=['7u1gww','yh4ii8','udrn4n','dl65bv','pgy91k','i4cf87','v8w8g8'],en=['brjgaq','e7xk49','j8sudw','qwlu12','9aptn3','wj1dnz','ovaojc'])[L]
# borrar el aviso inferior de los tres primeros cuadros (queda de la acción anterior)
for k in K[:3]:
    p=glob.glob(f'{D}/*{k}*.jpg')[0];im=Image.open(p).convert('RGB');bg=im.getpixel((1000,754))
    x0=405 if k!=K[0] else 150
    im.paste(bg,(x0,733,1000,773));im.save(f'{D}/clean-{k}.jpg',quality=95)
K=[f'clean-{k}' for k in K[:3]]+K[3:]
FULL=[672,448,1344];YARD=[640,470,1000]
shots=[
 dict(img=K[0],at=None,cap=(T('Bloques 3D en Axo','3D blocks in Axo'),T('373 dibujados, muchos de ellos nuevos','373 drawn ones, many of them new')),hold=2.4,mark=T('Casa','House')),
 dict(img=K[1],at=[1246,462],cap=(T('1. Tocá «Bloques 3D»','1. Press “3D blocks”'),T('Está en la solapa Modelo','It is in the Model tab')),hold=2.2,mark=T('Abrir','Open')),
 dict(img=K[2],at=[116,166],cap=(T('2. Buscalo por nombre','2. Search it by name'),T('Modelo nuevo: parrilla de ladrillo','New model: brick barbecue grill')),hold=1.6,mark=T('Buscar','Search')),
 dict(img=K[2],at=[86,288],cap=(T('3. Arrastralo hasta su lugar','3. Drag it into place'),T('Entra a medida real','It goes in at real size')),hold=.2,fade=.05,move=.6,mark=T('Colocar','Place')),
 dict(img=K[3],at=[825,540],move=1.0,cap=(T('Parrilla en el jardín','Barbecue grill in the garden'),T('Queda elegida: movela o girala en Editar','It stays picked: move or turn it in Edit')),capafter=1,hold=2.0),
 dict(img=K[4],at=[116,166],cap=(T('Otro nuevo: hamaca paraguaya','Another new one: a hammock'),T('Living, baño, cocina y jardín','Living room, bath, kitchen and garden')),hold=1.4),
 dict(img=K[4],at=[86,288],hold=.2,fade=.05,move=.6),
 dict(img=K[5],at=[915,490],move=1.0,cap=(T('Hamaca con su soporte','Hammock on its stand'),T('A medida real: 3,2 m de largo','At real size: 3.2 m long')),capafter=1,hold=1.8),
 dict(img=K[6],at=[381,78],cap=(T('Cerrá el estante','Close the shelf'),T('Los bloques son piezas del modelo','Blocks are pieces of the model')),capafter=1,hold=1.6),
]
end=dict(cap=(T('373 dibujados y 492 detallados','373 drawn blocks and 492 detailed ones'),T('Elegí la pestaña arriba del buscador','Pick the tab above the search box')),at=[860,515],hold=2.4)
json.dump({'dir':D,'shots':shots,'end':end,'crf':25},open(f'r_bloques_{L}.json','w'),ensure_ascii=False,indent=0)
