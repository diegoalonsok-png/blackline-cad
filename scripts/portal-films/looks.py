# Los estilos nuevos sobre una casa de tres dormitorios, desde el CAD. Lo ejecuta film.py.
OUT=f'looks-{L}'
g.goto(B+f'/?mode=workspace&stay=1&lang={L}',wait_until='domcontentloaded');g.wait_for_function('!!window.CAD2D_CORE',timeout=60000);time.sleep(4)
g.add_style_tag(content='.toast,#toast{opacity:0!important}')
g.set_input_files('#fileInput',str(next((ROOT/'assets'/'arq-tipologias').rglob('T-3D-125a.dwg'))));time.sleep(9)
R.cur=(W*.5,H*.6);R.shot(g);cap(T('Tu plano, abierto en el CAD','Your plan, open in the CAD'),T('Una casa de tres dormitorios','A three-bedroom house'));R.hold(2)
R.mark();b_=g.locator('#cadStylesOpen');x,y=center(b_);cap(T('1. Tocá «Estilos»','1. Press “Styles”'),T('Para una sola planta, elegila antes','For a single plan, select it first'));camto(.7,(max(450,min(W-450,x)),y+250,900));move(g,x,y,.8)
with c.expect_page() as q_: click(g)
s=q_.value;s.set_viewport_size({'width':W,'height':H});s.wait_for_selector('#sheet svg',timeout=60000);time.sleep(2.5);s.select_option('#page','a3l');s.fill('#title',T('Vivienda','House'));s.fill('#subtitle',T('125 m² - 3 dormitorios','125 m² - 3 bedrooms'));time.sleep(.6)
old=R.img;R.cam=(W/2,H/2,W) if hasattr(R,'cam') else None;R.shot(s);fade(old,.4);camto(.4,(W/2,H/2,W));R.hold(.8)
def pick(i,a,b):
    n=s.locator('#styles button').nth(i);n.scroll_into_view_if_needed();time.sleep(.2);R.shot(s);cap(a,b);move(s,*center(n),.45);old=R.img;click(s);time.sleep(.6);R.shot(s);fade(old,.35);R.hold(1.7)
R.mark();pick(20,T('Maqueta con sombra','Model with long shadow'),T('Muros negros y sombra en diagonal','Black walls and a diagonal shadow'));pick(19,T('Jardín jade','Jade garden'),T('Con personas, árboles y lista de ambientes','With people, trees and a room list'));pick(18,T('Tinta índigo','Indigo ink'),T('Césped a trazos y personas en naranja','Drawn grass and people in orange'));pick(22,T('Topografía','Topographic'),T('Curvas de nivel de fondo','Contour lines in the background'));pick(23,T('Luz cálida','Warm light'),T('La luz sale de las ventanas','Light comes from the windows'));pick(6,T('Color por ambiente','Colour by room'),T('Baños, dormitorios y cocina, cada uno con su color','Bathrooms, bedrooms and kitchen, each in its colour'))
R.mark();cap(T('2. Sumá lo que quieras','2. Add what you want'),T('Personas, árboles o ejes, en cualquier estilo','People, trees or axes, in any style'))
for t in (T('Personas','People'),T('Ejes con sus círculos','Axes with bubbles')):
    n=s.locator('#show label',has_text=t).locator('input');n.scroll_into_view_if_needed();time.sleep(.2);R.shot(s);move(s,*center(n),.5);old=R.img;click(s);time.sleep(.4);R.shot(s);fade(old,.3);R.hold(1.2)
R.mark();cap(T('3. Corregí un nombre','3. Correct a name'),T('En «Nombres de ambientes». Vacío no se rotula','Under “Room names”. Empty means no label'));n=s.locator('#rooms summary');n.scroll_into_view_if_needed();time.sleep(.2);R.shot(s);move(s,*center(n),.5);old=R.img;click(s);time.sleep(.4);R.shot(s);fade(old,.3)
n=s.locator('#roomlist input').last;n.scroll_into_view_if_needed();time.sleep(.2);R.shot(s);move(s,*center(n),.4);click(s);n.fill(T('Cocina comedor','Kitchen and dining'));time.sleep(.4);old=R.img;R.shot(s);fade(old,.3);R.hold(1.8)
n=s.locator('#pdf');n.scroll_into_view_if_needed();time.sleep(.2);R.shot(s);cap(T('Guardala en PDF, PNG o DWG','Save it as PDF, PNG or DWG'),T('El dibujo original no cambia','The original drawing does not change'));move(s,*center(n),.7);R.hold(2.4)
