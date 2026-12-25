g.set_input_files('#fileInput',str(ROOT)+'/examples/plantas/casa-dos-plantas.dxf');time.sleep(7)
xy=coords(g)
for i in range(10):   # acercar a la galeria y la pileta
    x,y=xy(17.2,11.6);x=min(max(x,80),1140);wheel(g,x,y,1,film=False);time.sleep(.5);xy=coords(g)
    if xy(18,0)[0]-xy(17,0)[0]>56:break
print('escala px/m',xy(18,0)[0]-xy(17,0)[0],xy(18,11),xy(18,16))
q=c.new_page();quiet(q);q.goto(B+f'/blocks/?lang={L}',wait_until='domcontentloaded');time.sleep(7)
q.evaluate("document.getElementById('status').textContent=''")
LIB=(W/2,H/2,W)
def pick(term,name,first):
    q.bring_to_front();q.evaluate("scrollTo(0,0)");time.sleep(.3)
    old=R.img;R.shot(q)
    if old is not None: R.cam=LIB;fade(old)
    cap(T('1 · Buscá el bloque','1 · Find the block') if first else T('4 · Seguí con otro','4 · Go on with another one'),T('Blackline Blocks · biblioteca gratuita','Blackline Blocks · free library'));R.show=True
    s=q.locator('#search');x,y=center(s);move(q,x-260,y+8,.7,(x,y+60,1060));click(q);s.fill('');typ(q,s,term);time.sleep(1.2);R.shot(q);R.hold(.6)
    card=q.locator('article,.card').filter(has_text=name).first;btn=card.get_by_role('button',name=T('Insertar en CAD','Insert in CAD'))
    y0=q.evaluate("scrollY");bb=card.bounding_box();goal=y0+bb['y']-170;n=18
    c0=R.cam
    for i in range(1,n+1):
        q.evaluate("y=>scrollTo(0,y)",y0+(goal-y0)*E(i/n));R.cam=tuple(a+(b2-a)*E(i/n) for a,b2 in zip(c0,LIB));R.shot(q);R.put()
    time.sleep(.8);q.evaluate("(()=>{const s=document.getElementById('status');if(/disponib|availab/i.test(s.textContent))s.textContent=''})()");R.shot(q)
    x,y=center(btn);cap(T('2 · Tocá «Insertar en CAD»','2 · Press “Insert in CAD”') if first else T('4 · Seguí con otro','4 · Go on with another one'),name)
    move(q,x,y+4,.8,(x+120,y-120,900));click(q);time.sleep(1.2);R.shot(q);R.hold(1.0)
def place(X,Y,first,name,camc):
    g.bring_to_front();time.sleep(.6);x,y=xy(X,Y);old=R.img;g.mouse.move(x-190,y-70);R.cur=(x-190,y-70);time.sleep(.3);R.shot(g);R.cam=(620,560,1180);fade(old);R.show=False
    cap(T('3 · Hacé clic donde va','3 · Click where it goes') if first else T('5 · Un clic y queda en su lugar','5 · One click and it is in place'),T('Entra a escala 1:1 como bloque editable','It enters at 1:1 scale as an editable block'))
    move(g,x,y,1.1,camc,live=True);click(g);time.sleep(.9);R.shot(g);R.hold(.5);g.keyboard.press('Escape');time.sleep(.4);g.mouse.move(x+60,y+90);R.cur=(x+60,y+90);time.sleep(.3);R.shot(g);R.hold(1.3)
R.shot(q);R.cam=LIB;R.mark()
pick(T('sofá','sofa'),T('Sofá con chaise longue','Sofa with chaise longue'),True);R.mark()
sx,sy=xy(17.6,11.9)
place(16.6,10.65,True,'',(sx,sy,760))
R.mark();pick(T('árbol','tree'),T('Árbol en planta · radial','Tree plan · radial'),False)
place(22.7,9.5,False,'',(xy(22,10.6)[0],xy(22,10.6)[1],820))
camto(1.0,(xy(18.5,11)[0],xy(18.5,11)[1],1000));cap(T('Bloques en el plano, a escala real','Blocks in the drawing, at real scale'),T('Podés moverlos, girarlos y copiarlos','Move, rotate and copy them'));R.hold(2)
