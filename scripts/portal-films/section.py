# De la planta DXF a la lámina: levantar, cortar, capataz y hoja con rótulo. Lo ejecuta film.py.
OUT=f'section-cad-{L}'
import base64
g.goto(B+f'/?mode=3d&lang={L}',wait_until='domcontentloaded');g.wait_for_function("window.BlacklineCAD3DCore&&window.BlacklineCAD3DSheet&&window.BlacklinePlan3D",timeout=90000);time.sleep(6)
g.add_style_tag(content='.toast,#toast{opacity:0!important}')
g.evaluate("d=>{BlacklinePlan3D.read(new File([Uint8Array.from(atob(d),c=>c.charCodeAt(0))],'casa.dxf'))}",base64.b64encode((ROOT/'styles'/'example.dxf').read_bytes()).decode());time.sleep(9)
R.cur=(W*.55,H*.6);R.shot(g);cap(T('Una planta DXF, ya en 3D','A DXF plan, now in 3D'),T('El programa levantó muros, puertas, ventanas y muebles','The program raised walls, doors, windows and furniture'));R.hold(2.4)
q=g.locator('.p3ask button',has_text=T('Vano libre','Opening'))
if q.count(): R.mark();cap(T('Pregunta lo que el plano no dice','It asks what the plan does not say'),T('Acá hay un paso sin puerta: «Vano libre»','A passage with no door here: “Opening”'));move(g,*center(q.first),1);old=R.img;click(g);time.sleep(3.5);R.shot(g);fade(old);R.hold(1)
R.mark();cap(T('1. Tocá «Corte»','1. Press “Section”'),T('El plano se pone en el medio del ambiente principal','The plane goes through the middle of the main room'));move(g,*center(g.locator('.v3dBar [data-v=cut]')),1);old=R.img;click(g);time.sleep(4);R.shot(g);fade(old);R.hold(2)
R.mark();cap(T('2. «Lámina: corte y plantas»','2. “Sheet: section and plans”'),T('Antes de dibujar, el capataz revisa la casa','Before drawing, the foreman checks the house'));move(g,*center(g.locator('.v3dPanel [data-sheet]')),.9);old=R.img;click(g);g.wait_for_selector('dialog.foreman',timeout=60000);time.sleep(1);R.shot(g);fade(old);R.hold(1.2)
R.mark();cap(T('3. El capataz encontró errores','3. The foreman found errors'),T('Baño mal distribuido y camas metidas en el muro','A badly laid out bathroom and beds inside the wall'));R.hold(3);cap(T('«Corregir y dibujar»','“Fix and draw”'),T('Los corrige, vuelve a revisar y arma la hoja. Ctrl+Z lo deshace','It fixes them, checks again and lays out the sheet. Ctrl+Z undoes it'));move(g,*center(g.locator('dialog.foreman [data-do=fix]')),.9);old=R.img;click(g);R.hold(.5);g.wait_for_function("document.getElementById('cad3dLab').hidden",timeout=120000);time.sleep(4);R.shot(g);fade(old,.5);R.show=False;R.hold(1)
def big():
    svg=g.evaluate("CAD2D_CORE.layout.svg({...CAD2D_CORE.layout.options(),style:'mono'})");h=c.new_page();h.set_viewport_size({'width':W*2,'height':round(W*2/1.4142)});h.set_content('<style>body{margin:0;background:#fff}svg{width:%dpx!important;height:%dpx!important;display:block}</style>'%(W*2,round(W*2/1.4142))+svg[svg.index('<svg'):]);time.sleep(1.5);m=cv2.imdecode(np.frombuffer(h.screenshot(type='png'),np.uint8),1);h.close();return m
BIG=big();cv2.imwrite(f'/tmp/big-{OUT}.png',BIG);g.evaluate("cadSheetDims('all',false)");g.evaluate("cadSheetDims('room',false)");time.sleep(1);BARE=big();g.evaluate("cadSheetDims('all',true)");g.evaluate("cadSheetDims('room',true)")
def sheet(u,v,w):
    k=BIG.shape[1];ww=k*w;M=np.float32([[W*DPR/ww,0,W*DPR/2-u*k*W*DPR/ww],[0,W*DPR/ww,H*DPR/2-v*BIG.shape[0]*W*DPR/ww]]);return cv2.warpAffine(BIG,M,(int(W*DPR),int(H*DPR)),flags=cv2.INTER_AREA if ww>W*DPR else cv2.INTER_CUBIC,borderValue=(255,255,255))
def go(a,b_,sec):
    n=round(sec*FPS)
    for i in range(1,n+1): t=E(i/n);R.img=sheet(*[p+(q_-p)*t for p,q_ in zip(a,b_)]);R.put()
R.mark();A0=(.5,.5,1.04);old=R.img;R.img=sheet(*A0);cap(T('Una hoja completa, a escala','A full sheet, to scale'),T('Dos cortes, planta, fachada, planillas y rótulo','Two sections, plan, elevation, schedules and title block'));fade(old);R.hold(2.4)
A1=(.21,.17,.36);go(A0,A1,1.3);cap(T('El corte A–A','Section A–A'),T('Con niveles, alturas y distancias entre ejes','With levels, heights and distances between axes'));R.hold(2.6)
R.mark();A2=(.2,.46,.36);go(A1,A2,1.2);cap(T('La planta','The plan'),T('Baño corregido, puertas hacia adentro, códigos y superficies','Bathroom fixed, doors opening inwards, codes and areas'));R.hold(3)
R.mark();FULL=BIG;old=R.img;BIG=BARE;R.img=sheet(*A2);cap(T('Las cotas se prenden y se apagan','Turn dimensions on and off'),T('En la barra de la lámina, o con COTASLAMINA','In the sheet bar, or with SHEETDIMS'));fade(old,.5);R.hold(1.4);old=R.img;BIG=FULL;R.img=sheet(*A2);fade(old,.5);R.hold(.8)
R.mark();A3=(.68,.115,.6);go(A2,A3,1.4);cap(T('Las planillas salen solas','The schedules fill themselves in'),T('Puertas y ventanas, locales con sus m² y datos de la casa','Doors and windows, rooms with their m² and house data'));R.hold(3)
R.mark();A4=(.52,.52,.36);go(A3,A4,1.3);cap(T('Corte B–B y fachada','Section B–B and elevation'),T('Todo sale del mismo modelo','Everything comes from the same model'));R.hold(2.4);go(A4,A0,1.2);cap(T('Lista para imprimir o seguir dibujando','Ready to print or keep drawing'),T('Son objetos CAD: se editan y salen a DWG, DXF y PDF','They are CAD objects: edit them, export DWG, DXF and PDF'));R.hold(2.4)
