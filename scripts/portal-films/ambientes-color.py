# El mismo ambiente, en color, con la página en negro. Lo ejecuta film.py.
OUT=f'ambientes-color-{L}'
g.goto(B+f'/styles/?lang={L}',wait_until='domcontentloaded');g.wait_for_selector('#sheet svg',timeout=60000);g.wait_for_selector('[data-k=kitchen]');time.sleep(1.5)
def at(s): return center(g.locator(s).first)
def toca(s,t=.8,w=.6,f=.3):
    move(g,*(at(s) if isinstance(s,str) else center(s)),t);old=R.img;click(g);time.sleep(w);R.shot(g);fade(old,f)
def baja(sel):
    e=g.locator(sel).first;y=e.evaluate('e=>e.getBoundingClientRect().top+scrollY-20');s0=g.evaluate('scrollY')
    for i in range(1,19): g.evaluate('y=>scrollTo(0,y)',s0+(y-s0)*E(i/18));R.shot(g);R.put()
R.cur=(W*.6,H*.7);R.shot(g);cap(T('Tu cocina, en color','Your kitchen, in colour'),T('Styles trae los mismos baños, cocinas y livings','Styles has the same bathrooms, kitchens and living rooms'));R.hold(1.8)
R.mark();cap(T('1. Elegí una planta y tocá «Usar»','1. Choose a plan and press “Use”'),T('O subí la tuya en DWG o DXF','Or upload your own DWG or DXF'));toca('[data-k=kitchen]',.8,1.6);R.hold(.8)
toca(g.locator('#rooms-strip .c',has_text=T('Cocina con isla','Kitchen with island')).first.locator('.go'),.8,2.6);R.hold(.3);baja('.work');R.hold(1)
R.mark();cap(T('2. Probá los estilos','2. Try the styles'),T('El dibujo es el mismo, cambia cómo se ve','Same drawing, different look'))
for i in (5,11,14,4): toca(g.locator('#styles button').nth(i),.5,.5);R.hold(.9)
R.mark();cap(T('3. Página en blanco o en negro','3. White or black page'),T('El fondo se cambia arriba y queda guardado','Switch it at the top; it is remembered'));g.evaluate('scrollTo(0,0)');time.sleep(.3);old=R.img;R.shot(g);fade(old,.3);toca('#dark',.8,.5,.4);R.hold(1.2);baja('.work');R.hold(1.2)
R.mark();cap(T('4. Guardala','4. Save it'),T('PDF a escala, PNG, SVG, DXF o DWG','PDF to scale, PNG, SVG, DXF or DWG'));move(g,*at('#pdf'),.8);R.hold(2)
