# CAD 3D: poner el corte, moverlo y sacar la lámina con corte y plantas. Lo ejecuta film.py.
OUT=f'section-cad-{L}'
g.goto(B+f'/?mode=3d&example=casa-pilar&lang={L}',wait_until='domcontentloaded');g.wait_for_function("window.BlacklineCAD3DCore?.records.length>5&&window.BlacklineCAD3DSheet",timeout=90000);time.sleep(8)
g.add_style_tag(content='.toast,#toast{opacity:0!important}')
R.cur=(W*.55,H*.6);R.shot(g);cap(T('El modelo en el CAD 3D','The model in the 3D CAD'),T('Casa de ejemplo incluida','Example house included'));R.hold(2)
R.mark();cap(T('1. Tocá «Corte»','1. Press “Section”'),T('Un plano vertical corta la casa','A vertical plane cuts the house'));move(g,*center(g.locator('.v3dBar [data-v=cut]')),1);old=R.img;click(g);time.sleep(5);R.shot(g);fade(old);R.hold(1.6)
R.mark();cap(T('2. Mové el plano','2. Move the plane'),T('Corré la barra hasta el lugar que querés ver','Drag the slider to the place you want to see'))
s=g.locator('.v3dPanel input[type=range]').first;bb=s.bounding_box();y=bb['y']+bb['height']/2;v=float(s.input_value());lo,hi=float(s.get_attribute('min')),float(s.get_attribute('max'));px=lambda q:bb['x']+8+(bb['width']-16)*(q-lo)/(hi-lo)
move(g,px(v),y,.8);g.mouse.down()
for a,b_ in ((v,v-(hi-lo)*.16),(v-(hi-lo)*.16,v)):
    for i in range(1,13):
        q=a+(b_-a)*E(i/12);R.cur=(px(q),y);g.mouse.move(*R.cur);time.sleep(.35);R.shot(g);R.put();R.put();R.put()
g.mouse.up();time.sleep(2.5);R.shot(g);R.hold(1)
R.mark();cap(T('3. «Lámina: corte y plantas»','3. “Sheet: section and plans”'),T('Arma la hoja sola, a escala','It lays out the sheet by itself, to scale'));move(g,*center(g.locator('.v3dPanel [data-sheet]')),.9);old=R.img;click(g);R.hold(.5);g.wait_for_function("document.getElementById('cad3dLab').hidden",timeout=120000);time.sleep(4);R.shot(g);fade(old,.5);R.show=False;R.hold(1.2)
P=g.locator('#cadLayoutPage').bounding_box();pt=lambda u,v:(P['x']+P['width']*u,P['y']+P['height']*v)
# La hoja se vuelve a fotografiar en grande para que se lea al acercarse.
def big():
    svg=g.evaluate("CAD2D_CORE.layout.svg({...CAD2D_CORE.layout.options(),style:'mono'})");h=c.new_page();h.set_viewport_size({'width':W*2,'height':round(W*2/1.4142)});h.set_content('<style>body{margin:0;background:#fff}svg{width:%dpx;height:%dpx;display:block}</style>'%(W*2,round(W*2/1.4142))+svg[svg.index('<svg'):]);time.sleep(1.5);m=cv2.imdecode(np.frombuffer(h.screenshot(type='png'),np.uint8),1);h.close();return m
BIG=big();g.evaluate("cadSheetDims('room',false)");time.sleep(1);BARE=big();g.evaluate("cadSheetDims('room',true)")
def sheet(u,v,w):
    """encuadre de la hoja: centro u,v y ancho w en fracción"""
    k=BIG.shape[1];ww=k*w;hh=ww*H/W;M=np.float32([[W*DPR/ww,0,W*DPR/2-u*k*W*DPR/ww],[0,W*DPR/ww,H*DPR/2-v*BIG.shape[0]*W*DPR/ww]]);return cv2.warpAffine(BIG,M,(int(W*DPR),int(H*DPR)),flags=cv2.INTER_AREA if ww>W*DPR else cv2.INTER_CUBIC,borderValue=(255,255,255))
def go(a,b_,sec):
    n=round(sec*FPS)
    for i in range(1,n+1): t=E(i/n);R.img=sheet(*[p+(q-p)*t for p,q in zip(a,b_)]);R.put()
R.mark();old=R.img;A0=(.5,.5,1.06);R.img=sheet(*A0);cap(T('Corte y planta en una hoja','Section and plan on one sheet'),T('Ejes, niveles, cotas, ambientes y materiales','Axes, levels, dimensions, rooms and materials'));fade(old);R.hold(1.6)
A1=(.42,.11,.56);go(A0,A1,1.3);cap(T('El corte','The section'),T('Hormigón y mampostería con su trama; armadura esquemática','Concrete and masonry hatched; schematic reinforcement'));R.hold(2.2)
R.mark();A2=(.6,.42,.44);go(A1,A2,1.5);cap(T('El alero, en línea de trazos','The eaves, in dashed line'),T('Proyección del techo que queda arriba del corte','Projection of the roof above the cut'));R.hold(3)
A3=(.36,.4,.4);go(A2,A3,1.2)
R.mark();cap(T('Cotas de los ambientes','Room dimensions'),T('Los espacios principales salen acotados de muro a muro','The main rooms are measured from wall to wall'));R.hold(2.2);FULL=BIG;old=R.img;BIG=BARE;R.img=sheet(*A3);cap(T('Se prenden y se apagan','Turn them on and off'),T('Con «Cotas de ambientes» y «Cotas generales»','With “Room dimensions” and “Overall dimensions”'));fade(old,.5);R.hold(1.4);old=R.img;BIG=FULL;R.img=sheet(*A3);fade(old,.5);R.hold(1);go(A3,A0,1.2);cap(T('Listo para imprimir o seguir dibujando','Ready to print or keep drawing'),T('Son objetos CAD: se editan y salen a DWG, DXF y PDF','They are CAD objects: edit them, export DWG, DXF and PDF'));R.hold(2.4)
