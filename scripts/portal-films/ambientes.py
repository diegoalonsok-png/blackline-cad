# Trabajar con los ambientes de baño y cocina en el CAD: elegir, insertar, mover y girar. Lo ejecuta film.py.
OUT=f'ambientes-{L}'
AGARRE=(.52,.5);GIRO=(11,-11)
g.wait_for_selector('#cadRoomsBar',timeout=60000);time.sleep(2)
def tab(k): return g.locator(f'#cadRoomsBar [data-k={k}]')
def card(t): return g.locator('#cadRoomsStrip .c',has_text=t).first.locator('.im')
def abre(k,cam):
    move(g,*center(tab(k)),.7,cam);old=R.img;click(g);time.sleep(1.8);R.shot(g);fade(old,.3)
def pone(t,cam):
    move(g,*center(card(t)),.8,cam);R.hold(.35);old=R.img;click(g);time.sleep(2);g.evaluate("document.querySelectorAll('[role=tooltip],.cad-tip').forEach(e=>e.style.display='none')");R.shot(g);fade(old,.35)
def caja(i):
    """rectángulo en pantalla del bloque i"""
    return g.evaluate("""i=>{const C=CAD2D_CORE,b=C.boundsEntity(C.state.entities[i]),v=C.state.view,r=C.canvas.getBoundingClientRect();return [r.left+v.ox+b.minX*v.scale,r.top+v.oy-b.maxY*v.scale,r.left+v.ox+b.maxX*v.scale,r.top+v.oy-b.minY*v.scale]}""",i)
ZONA=(592,500,1184);CERCA=(540,330,1010)
R.cur=(W*.45,H*.6);R.cam=ZONA;R.shot(g);cap(T('Baños y cocinas listos para tu plano','Bathrooms and kitchens ready for your plan'),T('Dibujados a escala, con cotas y capas','Drawn to scale, with dimensions and layers'));R.hold(2)
R.mark();cap(T('1. Tocá «Baños» o «Cocinas»','1. Press “Bathrooms” or “Kitchens”'),T('Se abre una franja con las plantas','A strip opens with the floor plans'));abre('bathroom',CERCA);R.hold(1.5)
R.mark();cap(T('2. Un clic y entra al dibujo','2. One click and it is in the drawing'),T('Como bloque, a escala 1:1','As a block, at 1:1 scale'));pone(T('Baño alargado','Long bathroom'),ZONA);R.hold(1.6)
abre('kitchen',ZONA);R.hold(.5);cap(T('Sumá la cocina','Add the kitchen'),T('Queda al lado de lo que ya dibujaste','It lands beside what you already drew'));pone(T('Cocina con isla','Kitchen with island'),ZONA);R.hold(1.5)
R.mark();cap(T('3. Arrastralo a su lugar','3. Drag it to its place'),T('El bloque se mueve entero','The whole block moves'));move(g,*center(g.locator('#cadRoomsStrip .head button')),.6);old=R.img;click(g);time.sleep(.5);R.shot(g);fade(old,.25)
a=caja(0);k=caja(1);x=k[0]+(k[2]-k[0])*AGARRE[0];y=k[1]+(k[3]-k[1])*AGARRE[1];move(g,x,y,.7);R.hold(.25);g.mouse.down();move(g,x-70,y-90,1.2,live=True);g.mouse.up();time.sleep(.3);R.shot(g);R.hold(1.2)
print('antes',k,'después',caja(1))
R.mark();cap(T('4. Tocá el círculo y gira','4. Press the circle to rotate it'),T('EXPLOTAR lo separa para editar cada parte','EXPLODE separates it so you can edit each part'))
def circulo(): return g.evaluate("(()=>{const C=CAD2D_CORE,r=C.canvas.getBoundingClientRect(),b=C.boundsEntity(C.state.entities[1]),v=C.state.view;return [r.left+v.ox+b.maxX*v.scale,r.top+v.oy-b.maxY*v.scale]})()")
x,y=circulo();move(g,x+GIRO[0],y+GIRO[1],.7);R.hold(.3);old=R.img;click(g);time.sleep(.5);R.shot(g);fade(old,.35);R.hold(2.4);print('giro',g.evaluate("CAD2D_CORE.state.entities[1].rotation"))
