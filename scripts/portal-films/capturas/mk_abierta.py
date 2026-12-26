import json,sys
L=sys.argv[1];ES=L=='es';T=lambda a,b:a if ES else b
src=json.load(open(f'abierta_{L}.json'));K=[s[0] for s in src['shots']];A=[s[1] for s in src['shots']]
CS=[560,500,1100];SHEET=[800,460,1000];VP=[930,450,800];FULL=[672,448,1344]
caps=[
 dict(cap=(T('Casa abierta en Axo','Open house in Axo'),T('Las paredes que tapan se apagan solas','The walls in the way switch off by themselves')),hold=2.4,mark=T('Casa','House')),
 dict(cap=(T('1. Tocá «Casa abierta»','1. Press “Open house”'),T('En la barra de vistas','In the views bar')),hold=2.2,mark=T('Abrir','Open')),
 dict(cap=(T('2. Girala y elegí la altura','2. Turn it and set the height'),T('Al girar, se apagan otros muros','As it turns, other walls switch off')),hold=1.2,cam=CS,mark=T('Giro','Turn')),
 dict(hold=1.2),dict(hold=1.5),
 dict(cap=(T('3. Elegí el estilo visual','3. Choose the visual style'),T('«Estilos» muestra las 24 tintas','“Styles” shows all 24 inks')),hold=1.4,mark=T('Estilo','Style')),
 dict(cap=(T('Piedra y madera','Stone and timber'),T('La casa es la misma; cambia cómo se ve','Same house, different look')),hold=1.5),
 dict(cap=(T('Línea azul','Blue line'),T('La casa es la misma; cambia cómo se ve','Same house, different look')),hold=1.5),
 dict(cap=(T('Terracota','Terracotta'),T('Uno de los 12 estilos nuevos, tomados de Styles','One of the 12 new styles, taken from Styles')),hold=1.5),
 dict(cap=(T('Hormigón','Concrete'),T('Uno de los 12 estilos nuevos, tomados de Styles','One of the 12 new styles, taken from Styles')),hold=1.5),
 dict(cap=(T('Maqueta blanca, corte negro','White model, black cut'),T('Uno de los 12 estilos nuevos, tomados de Styles','One of the 12 new styles, taken from Styles')),hold=1.5),
 dict(cap=(T('Papel antiguo','Old paper'),T('Uno de los 12 estilos nuevos, tomados de Styles','One of the 12 new styles, taken from Styles')),hold=1.6),
 dict(cap=(T('1. Tocá «Láminas con rótulo»','1. Press “Sheets with title block”'),T('En la solapa Modelo','In the Model tab')),hold=2.0,cam=FULL,mark=T('Lámina','Sheet')),
 dict(cap=(T('2. Tocá la axonometría','2. Click the axonometric view'),T('Se abre su viewport','Its viewport opens')),hold=1.6,cam=SHEET),
 dict(cap=(T('Tipo de vista: «Casa abierta»','View type: “Open house”'),T('La casa sin muros exteriores, en la lámina','The house without outer walls, on the sheet')),hold=2.2,cam=VP),
 dict(cap=(T('3. Elegí la escala','3. Choose the scale'),T('1:100: la vista se rearma más chica','1:100: the view redraws smaller')),hold=1.8,mark=T('Escala','Scale')),
 dict(cap=(T('3. Elegí la escala','3. Choose the scale'),T('1:75: rótulo y tamaño, a escala exacta','1:75: label and size, exactly to scale')),hold=1.8),
 dict(cap=(T('Y su propio estilo','And its own style'),T('Cada viewport puede tener otro','Each viewport can have another one')),hold=2.0),
]
shots=[]
for k,a,c in zip(K,A,caps):
    d={'img':k,'at':a,'move':.55,**{x:y for x,y in c.items() if y is not None}};shots.append(d)
for d in shots[6:12]: d['hold']=1.25;d['capafter']=1
for d in shots[15:18]: d['capafter']=1
shots[3]['hold']=.9;shots[2]['hold']=.9
A_=shots[:12];A_.append(None)
endA=dict(cap=(T('Seguí probando: son 24','Keep trying: there are 24'),T('El estilo queda guardado con el modelo','The style is saved with the model')),hold=2.0)
B_=[dict(img=K[11],at=None,cap=(T('La casa abierta, a escala','The open house, to scale'),T('En una lámina con plantas, cortes y fachadas','On a sheet with plans, sections and elevations')),hold=2.2,mark=T('Casa','House'))]+[dict(s) for s in shots[12:]]
endB=dict(cap=(T('Guardala en PDF o SVG','Save it as PDF or SVG'),T('A escala exacta','Exactly to scale')),at=src.get('pdf',[1096,788]),cam=SHEET,hold=2.2)
json.dump({'dir':src['dir'],'shots':A_[:12],'end':endA,'crf':25},open(f'r_estilo_{L}.json','w'),ensure_ascii=False,indent=0)
json.dump({'dir':src['dir'],'shots':B_,'end':endB,'crf':25},open(f'r_escala_{L}.json','w'),ensure_ascii=False,indent=0)
