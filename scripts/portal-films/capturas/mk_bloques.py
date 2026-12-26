import json,sys,glob
from PIL import Image
L=sys.argv[1];ES=L=='es';T=lambda a,b:a if ES else b
D='/tmp/claude-tool-results/b2d8ab40-c1af-5796-8cb4-80df53768c5d'
K=dict(es=['w63lje','299c01','f6v7ow','07jlf1','lwh31a','njm57d','scs37m'],en=['l75e8i','tlzs1b','ycooi5','h8krfj','klx2se','7ojgcb','4si2sq'])[L]
# borrar el aviso inferior de los tres primeros cuadros (queda de la acción anterior)
for k in K[:3]:
    p=glob.glob(f'{D}/*{k}*.jpg')[0];im=Image.open(p).convert('RGB');bg=im.getpixel((1000,754))
    x0=405 if k!=K[0] else 150
    im.paste(bg,(x0,733,1000,773));im.save(f'{D}/clean-{k}.jpg',quality=95)
K=[f'clean-{k}' for k in K[:3]]+K[3:]
FULL=[672,448,1344];YARD=[640,470,1000]
shots=[
 dict(img=K[0],at=None,cap=(T('Bloques 3D en Axo','3D blocks in Axo'),T('Muebles, autos y árboles a medida real','Furniture, cars and trees at real size')),hold=2.4,mark=T('Casa','House')),
 dict(img=K[1],at=[1246,462],cap=(T('1. Tocá «Bloques 3D»','1. Press “3D blocks”'),T('En la solapa Modelo: 310 bloques dibujados','In the Model tab: 310 drawn blocks')),hold=2.2,mark=T('Abrir','Open')),
 dict(img=K[2],at=[116,166],cap=(T('2. Buscalo por nombre','2. Search it by name'),T('O elegí una categoría','Or pick a category')),hold=1.4,mark=T('Buscar','Search')),
 dict(img=K[2],at=[86,288],cap=(T('3. Arrastralo hasta su lugar','3. Drag it into place'),T('Entra a medida real','It goes in at real size')),hold=.2,fade=.05,move=.6,mark=T('Colocar','Place')),
 dict(img=K[3],at=[560,580],move=1.0,cap=(T('Auto eléctrico en la cochera','Electric car on the driveway'),T('Queda elegido: movelo o giralo en Editar','It stays picked: move or turn it in Edit')),capafter=1,hold=2.0),
 dict(img=K[4],at=[116,166],cap=(T('Otro: un lapacho amarillo','Another: a yellow lapacho'),T('Árboles, personas, animales, calle…','Trees, people, animals, street…')),hold=1.3),
 dict(img=K[4],at=[86,288],hold=.2,fade=.05,move=.6),
 dict(img=K[5],at=[930,600],move=1.0,cap=(T('Lapacho en el jardín','Lapacho in the garden'),T('La vista se reencuadra sola','The view reframes by itself')),capafter=1,hold=1.8),
 dict(img=K[6],at=[381,78],cap=(T('Cerrá el estante','Close the shelf'),T('Los bloques son piezas del modelo','Blocks are pieces of the model')),capafter=1,hold=1.6),
]
end=dict(cap=(T('Hay 310 dibujados y 492 detallados','310 drawn blocks and 492 detailed ones'),T('Elegí la pestaña arriba del buscador','Pick the tab above the search box')),at=[830,520],hold=2.4)
json.dump({'dir':D,'shots':shots,'end':end,'crf':25},open(f'r_bloques_{L}.json','w'),ensure_ascii=False,indent=0)
