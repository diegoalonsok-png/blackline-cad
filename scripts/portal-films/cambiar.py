# Tocar un bloque de la planta y cambiarlo por otro desde la paleta. Lo ejecuta film.py.
OUT=f'cambiar-{L}'
exec(open(HERE/'_mesa.py').read())
abrir('T-3D-B-100a',T('Casa 100 m2.dxf','House 100 m2.dxf'))
def bloque(re_):
    return g.evaluate("""r=>{const C=CAD2D_CORE,v=C.state.view,q=C.canvas.getBoundingClientRect(),e=C.state.entities.filter(e=>e.type==='blockRef'&&new RegExp(r,'i').test(e.blockName)).at(-1),b=C.boundsEntity(e);return [q.left+v.ox+b.minX*v.scale,q.top+v.oy-(b.minY+b.maxY)/2*v.scale]}""",re_)
def cambia(re_,n,cam):
    x,y=bloque(re_);move(g,x,y,.8,cam);R.hold(.2);old=R.img;click(g);g.wait_for_selector('#cadReplacePalette',timeout=30000);time.sleep(1.6);R.shot(g);fade(old,.3);R.hold(1.3)
    m=g.locator('#cadReplacePalette button:has(img),#cadReplacePalette button:has(svg)').nth(n);R.mark();cap(T('2. Elegí otro en la paleta','2. Choose another one in the palette'),T('Muestra los del mismo tipo, con su medida','It shows the same type, with its size'))
    move(g,*center(m),.9,(W/2,H/2,W));R.hold(.3);old=R.img;click(g);time.sleep(1.8);R.shot(g);fade(old,.35);R.hold(1.2)
VER=(560,560,1000)
R.cur=(W*.5,H*.45);R.shot(g);cap(T('Cambiá los muebles de tu plano','Change the furniture in your plan'),T('Sin borrar ni volver a dibujar','Without erasing or drawing again'));R.hold(1.8)
R.mark();cap(T('1. Tocá el mueble','1. Press the piece of furniture'),T('A la derecha se abre la paleta de bloques','The block palette opens on the right'));cambia('SOFA',1,(W/2,H/2,W))
R.mark();cap(T('3. Queda en el mismo lugar','3. It stays in the same place'),T('Con la misma posición y el mismo giro','Same position, same rotation'));camto(.8,VER);R.hold(1.8)
