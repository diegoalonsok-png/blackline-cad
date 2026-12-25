q=c.new_page();quiet(q);q.goto(B+f'/plans/?lang={L}',wait_until='domcontentloaded');time.sleep(8)
LIB=(W/2,H/2,W);R.shot(q);R.cam=LIB;R.mark()
cap(T('1 · Buscá la planta','1 · Find the floor plan'),T('Blackline Plans · biblioteca de plantas','Blackline Plans · floor plan library'));R.hold(.7)
s=q.locator('#search');x,y=center(s);move(q,x-240,y+8,.8,(x,y+80,1060));click(q);typ(q,s,T('vivienda 120 m2 3 dormitorios','3-bedroom house 120 m2'));time.sleep(2);R.shot(q);R.hold(.8)
card=q.locator('.plan-card').filter(has=q.get_by_role('button',name=T('Insertar en CAD 2D','Insert in CAD 2D'))).filter(has_text='120 m²').first
print('ficha',card.inner_text()[:90].replace('\n',' '))
btn=card.get_by_role('button',name=T('Insertar en CAD 2D','Insert in CAD 2D'));y0=q.evaluate("scrollY");bb=card.bounding_box();goal=y0+bb['y']-150;c0=R.cam;n=20
for i in range(1,n+1):
    q.evaluate("y=>scrollTo(0,y)",y0+(goal-y0)*E(i/n));R.cam=tuple(a+(b2-a)*E(i/n) for a,b2 in zip(c0,LIB));R.shot(q);R.put()
time.sleep(1.2);R.shot(q);bb=card.bounding_box();cap(T('2 · Tocá «Insertar en CAD 2D»','2 · Press “Insert in CAD 2D”'),T('También se puede arrastrar al dibujo','You can also drag it into the drawing'))
x,y=center(btn);move(q,x,y+4,1.0,(bb['x']+bb['width']/2+60,min(y-150,H-300),880));R.hold(.3);click(q);time.sleep(2.5);R.shot(q);R.hold(1.0)
R.mark();old=R.img;g.bring_to_front();xy=coords(g)
x,y=300,770
g.mouse.move(x+260,y-160);R.cur=(x+260,y-160);time.sleep(.5);R.shot(g);R.cam=(620,560,1240);fade(old);R.show=False
cap(T('3 · Hacé clic para ubicar la planta','3 · Click to place the plan'),T('Muros, puertas, artefactos y cotas a escala 1:1','Walls, doors, fixtures and dimensions at 1:1 scale'))
move(g,x,y,1.1,live=True);click(g);time.sleep(3);R.shot(g);R.hold(.5);g.keyboard.press('Escape');time.sleep(.6);R.shot(g);R.hold(.3)
z=g.locator('#zoomExtents');zx,zy=center(z);R.show=True;move(g,zx,zy+3,.7,(640,560,1150));click(g);time.sleep(1.2);R.shot(g);R.hold(1.3)
R.mark();R.show=False;xy=coords(g);cap(T('4 · Editala como si la hubieras dibujado','4 · Edit it as if you had drawn it'),T('Muros, muebles y artefactos editables, por capas','Editable walls, furniture and fixtures, on layers'))
wheel(g,430,430,3);R.hold(.3);camto(1.0,(480,470,760));R.hold(1.8);camto(1.0,(640,540,1180));R.hold(1.0)
