# Mind, de una frase a la casa completa: programa editable, planta, libro de Excel, bloques y carátula. Lo ejecuta film.py.
OUT=f'mind-casa-{L}'
g.close();g=c.new_page();quiet(g)
def ready(s=0):g.wait_for_function("!document.body.classList.contains('busy')",timeout=90000);time.sleep(s)
def swap(sec=.35):old=R.img;R.shot(g);fade(old,sec)
def ask(t):q=g.locator('#q');move(g,*center(q),.4);click(g);typ(g,q,t);R.hold(.25);g.locator('#go').click()
def last():g.evaluate("(()=>{const a=[...document.querySelectorAll('#talk .it')].at(-1);a.scrollIntoView({block:'start'});document.querySelector('#scroll').scrollTop-=70})()");time.sleep(.3)
def roll(d,n=20):
    a=g.evaluate("document.querySelector('#scroll').scrollTop")
    for k in range(1,n+1):g.evaluate("v=>document.querySelector('#scroll').scrollTop=v",a+d*E(k/n));R.shot(g);R.put();R.put()
g.goto(B+f'/mind/?lang={L}',wait_until='networkidle');time.sleep(1.2);R.cur=(W*.5,H*.7);R.shot(g);cap(T('Pedile una casa a Mind','Ask Mind for a house'),T('Con tus palabras','In your own words'));R.hold(1.4)
R.mark();ask(T('armá una casa de 3 dormitorios, 2 baños y toilette','design a house with 3 bedrooms, 2 bathrooms and a toilet'));ready(1);last();swap();cap(T('1. Primero, el programa','1. First, the programme'),T('La lista de ambientes, editable','The list of rooms, editable'));R.hold(2.4)
ask(T('el living de 28 m2','living room of 28 m2'));ready(1);last();swap();cap(T('Cambialo escribiendo','Change it by typing'),T('O en la misma tabla','Or in the table itself'));R.hold(1.8)
R.mark();ask(T('armala en dwg','draw it in dwg'));ready(3);last();swap(.5);cap(T('2. Después, la planta','2. Then, the plan'),T('DWG, DXF o JPG, a escala','DWG, DXF or JPG, to scale'));R.hold(1.4);p_=g.locator('#talk .plate').last
if p_.count():p_.scroll_into_view_if_needed();time.sleep(.6);swap(.4);R.hold(2.6)
R.mark();ask(T('excel con todos los datos de la casa y las instalaciones','excel with all the data of the house and its installations'));ready(1.5);last();swap();cap(T('3. El libro de la casa','3. The house workbook'),T('Ambientes, aberturas, muros, electricidad, agua y gas','Rooms, openings, walls, electricity, water and gas'));R.hold(2.8)
R.mark();ask(T('haceme un bloque de un auto y un piano','make me a block of a car and a piano'));ready(1);last();swap();cap(T('4. Bloques a pedido','4. Blocks on request'),T('Quedan en tu galería, en DXF y DWG','They stay in your gallery, as DXF and DWG'));R.hold(2.6)
R.mark();ask(T('haceme una carátula con columnas en beige','make me a cover with columns in beige'));ready(1);last();swap(.5);cap(T('5. Tu propia carátula','5. Your own cover'),T('Motivo y colores con tus palabras','Motif and colours in your words'));R.hold(1.6)
g.goto('about:blank');g.goto(B+f'/mind/?lang={L}',wait_until='networkidle');time.sleep(1);swap(.5);R.hold(2)
