# De un DWG a las láminas: CAD2D3D (el capataz ordena capas y bloques) → Axo → láminas → lámina eléctrica. Lo ejecuta film.py.
# PLANO=/ruta/casa.dwg elige el dibujo; por defecto, una casa de la biblioteca.
OUT=f'dwg-axo-{L}'
PLANO=os.environ.get('PLANO',str(ROOT/'assets/ambientes/v1/amb-casa-2p-02.dwg'))
c.add_init_script(f"localStorage.setItem('axo-language','{L}');localStorage.setItem('axo-lang','{L}')")
VP={}
def frame(*ids,air=1.12):
    """Encuadre (centro y ancho) que abarca esas vistas, estén donde estén en la hoja."""
    L=[VP[i] for i in ids if i in VP];assert L,(ids,list(VP));x0,y0=min(q[0] for q in L),min(q[1] for q in L);x1,y1=max(q[0]+q[2] for q in L),max(q[1]+q[3] for q in L)
    return ((x0+x1)/2,(y0+y1)/2,min(1.05,max(x1-x0,(y1-y0)*(BIG.shape[0]/BIG.shape[1])*(W/H))*air))
def big(page,sel=None):
    """La lámina entera en un cuadro grande, para acercarse sin perder nitidez."""
    global BIG
    svg=page.evaluate("document.querySelector('#sheets').sheet().svg");h=c.new_page();h.set_viewport_size({'width':3600,'height':round(3600/1.4142)});h.set_content('<style>body{margin:0;background:#fff}svg{width:3600px!important;height:%dpx!important;display:block}</style>'%round(3600/1.4142)+svg);time.sleep(3);BIG=cv2.imdecode(np.frombuffer(h.screenshot(type='jpeg',quality=95),np.uint8),1);VP.clear();VP.update(h.evaluate("""()=>Object.fromEntries([...document.querySelectorAll('[data-vp-border]')].map(r=>{const b=r.getBoundingClientRect();return [r.dataset.vpBorder,[b.x/innerWidth,b.y/innerHeight,b.width/innerWidth,b.height/innerHeight]]}))"""));h.close()
def sheet(u,v,w):
    k=BIG.shape[1];ww=k*w;M=np.float32([[W*DPR/ww,0,W*DPR/2-u*k*W*DPR/ww],[0,W*DPR/ww,H*DPR/2-v*BIG.shape[0]*W*DPR/ww]]);return cv2.warpAffine(BIG,M,(int(W*DPR),int(H*DPR)),flags=cv2.INTER_AREA if ww>W*DPR else cv2.INTER_CUBIC,borderValue=(255,255,255))
def go(a,b_,sec):
    n=round(sec*FPS)
    for i in range(1,n+1): t=E(i/n);R.img=sheet(*[p_+(q_-p_)*t for p_,q_ in zip(a,b_)]);R.put()
def press(page,loc,sec=.9,wait=1.5,hold=.4):
    move(page,*center(loc),sec);old=R.img;click(page);time.sleep(wait);R.shot(page);fade(old);R.hold(hold)
# 1. Abrir
R.cur=(W*.5,H*.5);R.shot(g);R.mark();cap(T('1. Abrí tu DWG o DXF','1. Open your DWG or DXF'),T('Arrastralo a la pantalla o usá Abrir','Drop it on the screen or use Open'));R.hold(1.6)
move(g,W*.36,H*.5,.7);old=R.img;g.locator('#fileInput').set_input_files(PLANO);g.wait_for_function("CAD2D_CORE.state.entities.length>50",timeout=40000);time.sleep(4)
for s in ['No findings','Sin hallazgos']:
    q=g.get_by_text(s).first
    if q.count() and q.is_visible(): q.locator('xpath=ancestor::*[.//button][1]').locator('button').last.click();time.sleep(.5)
R.shot(g);fade(old,.5);R.hold(1.2)
R.mark();cap(T('2. El capataz lo ordena','2. The foreman tidies it up'),T('Cada objeto queda en su capa y en su bloque','Every object goes to its layer and its block'));camto(1,(W*.36,H*.55,W*.7));R.hold(2);camto(.9,(W/2,H/2,W));R.hold(.3)
# 2. Axo
R.mark();cap(T('3. Pasalo a Axo','3. Send it to Axo'),T('Un clic, sin guardar archivos','One click, no files to save'));q=g.locator('#cadAxoOpen');move(g,*center(q),1)
with c.expect_page() as pi: click(g)
R.hold(.4);a=pi.value;quiet(a);a.wait_for_load_state();a.wait_for_function('window.AXO?.ready',timeout=60000);time.sleep(5)
q=a.get_by_text(T('Levantar los muros','Raise the walls')).first
if q.count() and q.is_visible() and not a.evaluate("AXO.model.parts.some(p=>p.t==='wall')"):
    x=a.locator('button[aria-label*="errar"],button[aria-label*="lose"]');old=R.img;R.shot(a);fade(old);R.hold(.6);press(a,q,.9,1,0)
a.wait_for_function("AXO.model.parts.filter(p=>p.t==='wall').length>8",timeout=90000);time.sleep(4)
for _ in range(6):
    q=a.get_by_role('button',name=T('Vano libre','Opening'),exact=True)
    if a.get_by_text(T('Qué va en este hueco','What goes in this')).count()==0: break
    q.last.click();time.sleep(1.5)
a.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())");time.sleep(1)
for q in a.locator('button:visible',has_text='×').all()[:2]:
    try:q.click(timeout=800)
    except Exception:pass
time.sleep(1);old=R.img;R.shot(a);R.mark();cap(T('4. La casa, levantada','4. The house, raised'),T('Dos plantas encimadas, con escalera, puertas y muebles','Two floors stacked, with stairs, doors and furniture'));fade(old,.5);R.hold(1.8)
# 3. Láminas
R.mark();cap(T('5. Tocá «Láminas»','5. Press “Sheets”'),T('Arma plantas, vistas y cortes a escala','It lays out plans, elevations and sections to scale'));q=a.locator('header').get_by_role('button',name=T('Láminas','Sheets'),exact=True);move(a,*center(q),1);click(a);R.hold(.4);time.sleep(5)
q=a.get_by_role('button',name=T('Dibujar igual','Draw it as it is'))
if q.count() and q.first.is_visible(): old=R.img;R.shot(a);fade(old);R.hold(1);move(a,*center(q.first),.8);click(a);R.hold(.3)
a.wait_for_function("document.querySelector('#sheets[open]')?.sheet?.()?.svg",timeout=120000);time.sleep(9);old=R.img;R.shot(a);fade(old,.5);R.hold(1.6)
big(a);R.show=False;A0=(.5,.5,1.05);old=R.img;R.img=sheet(*A0);fade(old);cap(T('Plantas acotadas','Dimensioned plans'),T('Baja y alta en la misma línea, con ejes y cotas','Ground and upper floor on the same line, with grid and dimensions'));F1,F2=frame('plan0','plan1'),frame('long','front') if 'front' in VP and frame('long','front')[2]<.6 else frame('long');go(A0,F1,1.3);R.hold(2.2);cap(T('Cortes y fachadas','Sections and elevations'),T('Con niveles, a la misma escala','With levels, at the same scale'));go(F1,F2,1.1);R.hold(1.9);go(F2,A0,.9)
# 4. Eléctrica
old=R.img;R.shot(a);R.show=True;fade(old);R.mark();cap(T('6. Botón derecho sobre la hoja','6. Right-click the sheet'),T('Agregar instalaciones › Eléctrica','Add services › Electrical'))
s=a.evaluate("(()=>{const s=[...document.querySelectorAll('#sheets svg')].sort((a,b)=>b.clientWidth-a.clientWidth)[0].getBoundingClientRect();return [s.x,s.y,s.width,s.height]})()")
move(a,s[0]+s[2]*.045,s[1]+s[3]*.62,.9);R.click=9;a.mouse.click(*R.cur,button='right');time.sleep(.8);R.shot(a);R.hold(.7)
q=a.locator('.vpContextMenu button').filter(has_text=T('instalaciones o planillas','installation or schedule sheet')).first
if q.count()==0: q=a.locator('.vpContextMenu button').first
move(a,*center(q),.6);click(a);time.sleep(.7);R.shot(a);R.hold(.6)
q=a.locator('.vpContextMenu button:visible').filter(has_text=T('Instalación eléctrica','Electrical')).first;move(a,*center(q),.6);click(a);R.hold(.3)
a.wait_for_function("/data-electric-circuit/.test(document.querySelector('#sheets').sheet().svg)",timeout=90000);time.sleep(8);old=R.img;R.shot(a);R.mark();cap(T('7. La lámina eléctrica','7. The electrical sheet'),T('Bocas, llaves, tomas, circuitos y tablero','Lights, switches, outlets, circuits and panel'));fade(old,.5);R.hold(1.5)
# 5. Agregar una toma
vp=a.evaluate("(()=>{const r=[...document.querySelectorAll('#sheets [data-vp^=rmE]')].map(e=>e.getBoundingClientRect()).sort((a,b)=>b.width*b.height-a.width*a.height)[0];return [r.x,r.y,r.width,r.height]})()")
R.mark();cap(T('8. Agregá o sacá una toma','8. Add or remove an outlet'),T('Botón derecho en el lugar, sobre la planta','Right-click the spot on the plan'));move(a,vp[0]+vp[2]*.6,vp[1]+vp[3]*.38,.9);R.click=9;a.mouse.click(*R.cur,button='right');time.sleep(.8);R.shot(a);R.hold(.6)
q=a.locator('.vpContextMenu button:visible').filter(has_text=T('Agregar toma','Add outlet')).first
print('toma',q.count());n0=a.evaluate("document.querySelector('#sheets').sheet().svg.length")
if q.count(): move(a,*center(q),.6);click(a);R.hold(.3);time.sleep(6);print('cambio',a.evaluate("document.querySelector('#sheets').sheet().svg.length")-n0);old=R.img;R.shot(a);fade(old);R.hold(.8)
big(a);R.show=False;old=R.img;R.img=sheet(*A0);fade(old);u=(vp[0]+vp[2]/2-s[0])/s[2];v=(vp[1]+vp[3]/2-s[1])/s[3];B1=(min(.8,max(.2,u)),min(.8,max(.2,v)),.4);go(A0,B1,1.2);R.hold(2)
R.mark();cap(T('9. Imprimila o seguila en tu CAD','9. Print it or keep drawing in your CAD'),T('Botones «Lámina en DXF» y «Lámina en DWG», con capas y espesores','Buttons “Sheet as DXF” and “Sheet as DWG”, with layers and line weights'));go(B1,A0,1);R.hold(2.6)
