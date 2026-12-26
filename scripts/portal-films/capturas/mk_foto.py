import json,sys
L=sys.argv[1];ES=L=='es';T=lambda a,b:a if ES else b
D='/tmp/claude-tool-results/b2d8ab40-c1af-5796-8cb4-80df53768c5d'
M=[645,470,820]  # cámara sobre el modelo
shots=[
 dict(img='wu5jhk',cap=(T('Fotogrametría en CAD2D3D','Photogrammetry in CAD2D3D'),T('De fotos a un modelo 3D, en el navegador','From photos to a 3D model, in the browser')),hold=1.8,mark=T('Fotos','Photos')),
 dict(img='lbhi9x',at=[82,210],cap=(T('1. Tocá «Crear 3D con fotos»','1. Press “Create 3D from photos”'),T('Agregá tus fotos o probá con las de ejemplo','Add your photos or try the sample set')),hold=1.4),
 dict(img='lwyeze',at=[618,417],cap=(T('16 tomas de dron de una casa','16 drone shots of a house'),T('Misma cámara, dando la vuelta alrededor','Same camera, circling around it')),hold=2.4),
 dict(img='x7wd7q',at=[450,641],cap=(T('2. Tocá «Crear modelo 3D»','2. Press “Create 3D model”'),T('Todo se calcula en tu equipo: nada se sube','Everything runs on your computer: nothing is uploaded')),hold=1.4,mark=T('Calcular','Compute')),
 dict(img='qndb48',cap=(T('Busca puntos en cada foto','It finds points in each photo'),T('Y los compara entre todas','And matches them across all of them')),hold=1.0),
 dict(img='emqcn6',hold=1.0),
 dict(img='rkmf3z',cap=(T('Orienta las 16 cámaras','It orients all 16 cameras'),T('Después arma la nube densa en color','Then it builds the dense color cloud')),hold=1.0),
 dict(img='vha9qt',hold=1.0),
 dict(img='yz22he',at=[1200,300],cap=(T('3. El modelo, en 3 minutos','3. The model, in 3 minutes'),T('16 de 16 fotos orientadas · 448.350 puntos','16 of 16 photos oriented · 448,350 points')),hold=2.4,mark=T('Modelo','Model')),
 dict(img='o0flo9',at=[645,470],cam=M,cap=(T('4. Recorrelo: arrastrá para girar','4. Walk around it: drag to orbit'),T('Rueda: zoom · botón derecho: paneo','Wheel: zoom · right button: pan')),hold=.9,mark=T('Recorrido','Walkthrough')),
]
x=565
for k in ['iifdyx','fji82z','mu9fw8','3r6fhc','msuim1']:
    shots.append(dict(img=k,at=[x+80,470],move=.55,fade=.45,hold=.5));x=x
    shots.append(dict(img=k,at=[x,470],move=.25,fade=.01,hold=.05))
shots.pop()
shots.append(dict(img='vc5c95',at=[577,98],cam=[672,448,1344],cap=(T('Vista superior','Top view'),T('Seguí con escala, corte a DXF u ortofoto','Then scale it, cut it to DXF or make an orthophoto')),cam2=[645,480,900],hold=2.4,mark=T('Vistas','Views')))
end=dict(cap=(T('Fotogrametría: blackline-cad.org/reality','Photogrammetry: blackline-cad.org/reality'),T('Fotos de ejemplo: Piero Toffanin, CC BY-SA 4.0','Sample photos: Piero Toffanin, CC BY-SA 4.0')),at=[660,470],hold=2.6)
json.dump({'dir':D,'shots':shots,'end':end,'crf':26},open(f'r_foto_{L}.json','w'),ensure_ascii=False,indent=0)
