# Sumar bloques 3D a una casa: primero en Axo, después en el CAD 3D. Lo ejecuta film.py.
OUT=f'bloques-casa-{L}'
import base64
D=base64.b64encode((ROOT/'styles'/'example.dxf').read_bytes()).decode()
c.add_init_script(f"localStorage.setItem('axo-lang','{L}');localStorage.setItem('axo-rich','1')")
a=c.new_page();quiet(a);a.goto(B+f'/axo/?lang={L}',wait_until='domcontentloaded');a.wait_for_function('window.AXO?.ready',timeout=90000);time.sleep(2)
a.set_input_files('#project',str(ROOT/'styles'/'example.dxf'));a.wait_for_function("[...document.querySelectorAll('#say button')].some(b=>/Levantar|Raise/.test(b.textContent))",timeout=90000);a.evaluate("[...document.querySelectorAll('#say button')].find(b=>/Levantar|Raise/.test(b.textContent)).click()");a.wait_for_function("AXO.spec.extra?.some(e=>e.o==='wall')",timeout=120000);time.sleep(4)
for i in range(3):
    q=a.locator('#asks button',has_text=T('Vano libre','Opening'))
    if not q.count():break
    q.first.click();time.sleep(1)
a.evaluate("()=>{const c=document.getElementById('cut');c.value=70;c.dispatchEvent(new Event('input',{bubbles:true}))}")
a.evaluate("()=>{if(document.getElementById('fold').getAttribute('aria-expanded')==='true')document.getElementById('fold').click()}");time.sleep(1)
a.add_style_tag(content='#marks,#asks,#ideas{display:none!important}')
a.evaluate("()=>{const s=AXO.stage;s.zoom=1.9;s.pan=[150,0];AXO.ask?.()}");time.sleep(1.5)
scr=lambda x,y,z=0:a.evaluate("([x,y,z])=>{const r=AXO.stage.canvas?.getBoundingClientRect?.()||{left:0,top:0},p=AXO.stage.screen(x,y,z);return [r.left+p[0],r.top+p[1]]}",[x,y,z])
R.cur=(W*.6,H*.5);R.shot(a);cap(T('Sumá bloques 3D a tu casa','Add 3D blocks to your house'),T('Primero en Axo, después en el CAD 3D','First in Axo, then in the 3D CAD'));R.hold(2.2)
R.mark();cap(T('1. Tocá «Bloques 3D»','1. Press “3D blocks”'),T('En la solapa Insertar o en la barra Paleta','In the Insert tab or in the palette'));b3=a.locator('#blocks3d');
if not b3.is_visible():a.evaluate("document.getElementById('fold').click()");time.sleep(.6);R.shot(a)
move(a,*center(b3),1);R.hold(.3);old=R.img;click(a);time.sleep(3.5);R.shot(a);fade(old);R.hold(.8)
def tile(word,x,y,first):
    s=a.locator('#shelf input[type=search]');move(a,*center(s),.6);click(a);s.fill('');typ(a,s,word);time.sleep(1.2);R.shot(a);R.hold(.5)
    t=a.locator('#shelf .grid button').first;tx,ty=center(t);cap(T('2. Arrastralo hasta su lugar','2. Drag it to its place'),T('Entra a medida real; un clic también lo coloca','It enters at real size; one click places it too'));move(a,tx,ty,.6);R.hold(.25)
    X,Y=scr(x,y);a.mouse.down();a.mouse.move(tx+12,ty+6);move(a,X,Y,1.2);old=R.img;a.mouse.up();time.sleep(2.2);R.shot(a);fade(old,.25);R.hold(1.1)
R.mark();tile(T('bicicleta con','bicycle with'),-2.2,-5.7,True)
R.mark();tile(T('planta de interior','indoor plant'),3.5,-3.6,False)
cap(T('3. Movelo, giralo o cambialo','3. Move it, turn it or change it'),T('Cada bloque es una pieza que se elige con un clic','Each block is a piece you pick with a click'))
x=a.locator('#shelf header button').first;move(a,*center(x),.6);old=R.img;click(a);time.sleep(.8);R.shot(a);fade(old,.3)
for i in range(44):
    a.evaluate("([d])=>{const s=AXO.stage;s.az+=d;AXO.goal.az=s.az;AXO.ask()}",[1.1]);time.sleep(.09);R.shot(a);R.put();R.put()
R.hold(.6)
# —— CAD 3D
d=c.new_page();quiet(d);d.goto(B+f'/?mode=3d&lang={L}',wait_until='domcontentloaded');d.wait_for_function("window.BlacklineCAD3DCore&&window.BlacklinePlan3D",timeout=120000);time.sleep(6);d.add_style_tag(content='.toast,#toast,.p3ask{opacity:0!important}.p3ask{display:none!important}')
d.evaluate("d=>BlacklinePlan3D.read(new File([Uint8Array.from(atob(d),c=>c.charCodeAt(0))],'casa.dxf'))",D);time.sleep(9)
d.evaluate("()=>{const C=BlacklineCAD3DCore;C.orbit.az=-.75;C.orbit.el=.82;C.orbit.dist=11.5;C.target.set(1.9,-2.5,.6);C.apply();C.shadows?.()}");time.sleep(1.5)
q=c.new_page();quiet(q);q.goto(B+f'/blocks/?lang={L}&dimension=3D',wait_until='domcontentloaded');time.sleep(9);q.evaluate("document.getElementById('status').textContent=''")
R.mark();d.bring_to_front();time.sleep(1);old=R.img;R.show=False;R.shot(d);cap(T('La misma casa, en el CAD 3D','The same house, in the 3D CAD'),T('Levantada de la planta, con todo editable','Raised from the plan, everything editable'));fade(old,.5);R.hold(2)
q.bring_to_front();time.sleep(.6);s=q.locator('#search');s.fill(T('Sillón de madera','Wooden lounge chair'));time.sleep(2.2);q.evaluate("document.querySelector('#grid').scrollIntoView({block:'center'})");time.sleep(1);old=R.img;R.shot(q);R.show=True;R.cur=(W*.7,H*.7)
cap(T('4. En Blackline Blocks, «Insertar en CAD»','4. In Blackline Blocks, “Insert in CAD”'),T('Cientos de modelos 3D reales, gratis','Hundreds of real 3D models, free'));fade(old,.4);R.hold(1.2);b=q.locator('article').first.get_by_role('button',name=T('Insertar en CAD','Insert in CAD'));move(q,*center(b),.9);R.hold(.3);click(q);time.sleep(5);R.shot(q);R.hold(.5)
R.mark();d.bring_to_front();time.sleep(1.5);old=R.img;R.show=False;R.shot(d);cap(T('5. Aparece en el modelo','5. It appears in the model'),T('A medida real, listo para mover y girar','At real size, ready to move and rotate'));fade(old,.4);R.hold(1.4)
for i in range(40):
    d.evaluate("()=>{const C=BlacklineCAD3DCore;C.orbit.az+=.014;C.orbit.dist*=.994;C.apply()}");time.sleep(.09);R.shot(d);R.put();R.put()
R.hold(1.4)
