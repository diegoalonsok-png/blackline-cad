# El capataz revisa una planta abierta en el CAD y corrige puertas y artefactos sobre el dibujo. Lo ejecuta film.py.
OUT=f'capataz-{L}'
exec(open(HERE/'_mesa.py').read())
abrir('T-3D-B-100a',T('Casa 100 m2.dxf','House 100 m2.dxf'))
R.shot(g);R.cur=(W*.7,H*.4);cap(T('Abrí tu planta en el CAD','Open your plan in the CAD'),T('Propia o de la biblioteca, en DWG o DXF','Your own or from the library, DWG or DXF'));R.hold(1.8)
R.mark();casco();cap(T('1. Tocá el casco: el capataz la revisa','1. Press the helmet: the foreman checks it'),T('Puertas, pasos, baños y muebles, con números sobre la planta','Doors, passages, bathrooms and furniture, numbered on the plan'));R.hold(2.6)
d=g.locator('dialog.fmn');li=d.locator('.side li').first;x,y=center(li);move(g,x,y,.7,(980,440,980));R.hold(2.4)
R.mark();cap(T('2. Corregí una por una o todas juntas','2. Fix them one by one or all at once'),T('Lo que cambia se ve en verde; todavía no tocó tu dibujo','Changes show in green; your drawing is still untouched'))
bt=d.locator('.side li button.do, .side li .do button').first;move(g,*center(bt),.6);old=R.img;click(g);time.sleep(.5);R.shot(g);fade(old,.25);R.hold(1.2)
bt=todas();move(g,*center(bt),.7,(W/2,H/2,W));old=R.img;click(g);time.sleep(.6);R.shot(g);fade(old,.25);R.hold(2)
R.mark();cap(T('3. Aplicá: corrige el dibujo original','3. Apply: it corrects the original drawing'),T('Los objetos siguen editables y Ctrl+Z lo deshace','Objects stay editable and Ctrl+Z undoes it'));aplicar();R.hold(3)
