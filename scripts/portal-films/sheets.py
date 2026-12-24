# Axo: del modelo a la lámina con rótulo, plantas, fachadas y cortes. Lo ejecuta film.py.
OUT=f'section-axo-{L}'
c.add_init_script(f"localStorage.setItem('axo-language','{L}');localStorage.setItem('axo-lang','{L}')")
g.goto(B+f'/axo/?lang={L}',wait_until='domcontentloaded');g.wait_for_function('window.AXO?.ready',timeout=60000);time.sleep(3)
if g.locator('html').get_attribute('lang')!=L: g.get_by_role('button',name='Cambiar a español' if ES else 'Switch to English').click();time.sleep(1)
g.evaluate("AXO.put({type:'house',p:{roof:true,gable:false,floors:1}})");time.sleep(3)
R.cur=(W*.5,H*.6);R.shot(g);cap(T('El modelo en Axo','The model in Axo'),T('Con el techo a la vista','With the roof shown'));R.hold(2)
R.mark();cap(T('1. Mirá el corte','1. Look at the cut'),T('«Corte» en la barra de vistas abre la casa','“Section” in the view bar opens the house'));q=g.get_by_role('button',name=T('Corte','Section'),exact=True).first;move(g,*center(q),1);old=R.img;click(g);time.sleep(2.5);R.shot(g);fade(old);R.hold(2)
q=g.get_by_role('button',name=T('Modelo','Model'),exact=True).last;move(g,*center(q),.7);old=R.img;click(g);time.sleep(1.5);R.shot(g);fade(old);R.hold(.4)
R.mark();cap(T('2. «Láminas con rótulo»','2. “Sheets with title block”'),T('Está en la solapa Modelo','It is in the Model tab'));move(g,*center(g.locator('#sheet')),.9);old=R.img;click(g);g.wait_for_selector('#sheets svg image',timeout=120000);time.sleep(4);R.shot(g);fade(old);R.hold(1.4)
R.mark();cap(T('3. Elegí las vistas','3. Tick the views'),T('Plantas, fachadas, cortes y axonometría','Plans, elevations, sections and axonometric'))
q=g.locator('#sheets label').filter(has_text=T('Corte B–B','Section B–B'));move(g,*center(q.locator('input')),.9);old=R.img;click(g);time.sleep(4);R.shot(g);fade(old);R.hold(1.8)
svg=g.locator('#sheets svg').last.evaluate("e=>e.outerHTML");h=c.new_page();h.set_viewport_size({'width':W*2,'height':round(W*2/1.4142)});h.set_content('<style>body{margin:0;background:#fff}svg{width:%dpx!important;height:%dpx!important;display:block}</style>'%(W*2,round(W*2/1.4142))+svg);time.sleep(2);BIG=cv2.imdecode(np.frombuffer(h.screenshot(type='png'),np.uint8),1);h.close();cv2.imwrite('/tmp/big-axo.png',cv2.resize(BIG,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
def sheet(u,v,w):
    k=BIG.shape[1];ww=k*w;M=np.float32([[W*DPR/ww,0,W*DPR/2-u*k*W*DPR/ww],[0,W*DPR/ww,H*DPR/2-v*BIG.shape[0]*W*DPR/ww]]);return cv2.warpAffine(BIG,M,(int(W*DPR),int(H*DPR)),flags=cv2.INTER_AREA if ww>W*DPR else cv2.INTER_CUBIC,borderValue=(255,255,255))
def go(a,b_,sec):
    n=round(sec*FPS)
    for i in range(1,n+1): t=E(i/n);R.img=sheet(*[p+(q_-p)*t for p,q_ in zip(a,b_)]);R.put()
R.show=False;R.mark();A0=(.5,.5,1.06);old=R.img;R.img=sheet(*A0);cap(T('La lámina, a escala','The sheet, to scale'),T('Con cotas, marco y rótulo','With dimensions, frame and title block'));fade(old);R.hold(1.8)
A1=(.22,.18,.36);go(A0,A1,1.4);cap(T('El alero, en línea de trazos','The eaves, in dashed line'),T('Proyección del techo que queda arriba del corte','Projection of the roof above the cut'));R.hold(2.4);cap(T('Ambientes acotados','Rooms with dimensions'),T('Se prenden y se apagan en «Cotas»','Turn them on and off under “Dimensions”'));R.hold(2.4);go(A1,A0,1.2)
cap(T('Imprimila o guardala en PDF','Print it or save it as PDF'),T('La planta también sale en DWG y DXF, por capas','The plan also exports to DWG and DXF, by layers'));R.hold(2.2)
