# Un plano CAD convertido en lámina de color. Lo ejecuta film.py.
OUT=f'styles-{L}'
g.goto(B+f'/styles/?lang={L}',wait_until='domcontentloaded');g.wait_for_selector('#sheet svg',timeout=60000);time.sleep(1.5)
def at(s): return center(g.locator(s))
def pick(i):
    b=g.locator('#styles button').nth(i);b.scroll_into_view_if_needed();time.sleep(.2);R.shot(g);move(g,*center(b),.5);old=R.img;click(g);time.sleep(.5);R.shot(g);fade(old,.3);R.hold(1.1)
R.cur=(W*.6,H*.6);R.shot(g);cap(T('Tu plano DWG o DXF, en color','Your DWG or DXF plan, in colour'),T('Soltalo en la página o abrilo desde el CAD con «Estilos»','Drop it on the page, or open it from the CAD with “Styles”'));R.hold(2.4)
R.mark();cap(T('1. Elegí un estilo','1. Choose a style'),T('Hay 24: el dibujo es el mismo, cambia cómo se ve','There are 24: same drawing, different look'))
for i in (1,2,19,20,22,23): pick(i)
R.mark();cap(T('2. Hoja y escala','2. Page and scale'),T('A0 a A4, ANSI, ARCH y formatos para redes','A0 to A4, ANSI, ARCH and social formats'));g.locator('#page').scroll_into_view_if_needed();time.sleep(.2);R.shot(g);move(g,*at('#page'),.7);R.click=9;old=R.img;g.select_option('#page','a4l');g.select_option('#scale','50');time.sleep(.4);R.shot(g);fade(old,.3);R.hold(1);cap(T('Si el dibujo queda cortado, te avisa','If the drawing is cut off, it tells you'),T('Y propone la hoja donde entra','And offers the page where it fits'));move(g,*center(g.locator('#fit button').first),.8);old=R.img;click(g);time.sleep(.4);R.shot(g);fade(old,.3);R.hold(1.6)
R.mark();cap(T('3. Guardalo','3. Save it'),T('PDF a escala, PNG, SVG, DXF o DWG','PDF to scale, PNG, SVG, DXF or DWG'));g.locator('#pdf').scroll_into_view_if_needed();time.sleep(.2);R.shot(g);move(g,*at('#pdf'),.8);R.hold(2.4)
