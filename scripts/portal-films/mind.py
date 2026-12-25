# Cómo usar Blackline Mind: preguntar con fuentes, planta a escala, ambientes de un DXF, 3D, código y carátulas. La respuesta con fuentes es la que dio el sitio publicado (mind-answers.json); lo demás corre en vivo. Lo ejecuta film.py.
OUT=f'mind-{L}'
import gzip,tempfile,os
A=json.load(open(HERE/'mind-answers.json'))[L]
c.route('**/mind/think',lambda r:r.fulfill(status=200,content_type='application/x-ndjson',body='\n'.join(A['ask'])+'\n'))
def ready(s=0):g.wait_for_function("!document.body.classList.contains('busy')",timeout=60000);time.sleep(s)
def home():g.goto(B+f'/mind/?lang={L}',wait_until='networkidle');time.sleep(1.2)
def swap(sec=.35):old=R.img;R.shot(g);fade(old,sec)
def ask(t):q=g.locator('#q');move(g,*center(q),.45);click(g);typ(g,q,t);R.hold(.3);g.locator('#go').click()
def roll(to,n):
    a=g.evaluate("document.querySelector('#scroll').scrollTop")
    for k in range(1,n+1):g.evaluate("v=>document.querySelector('#scroll').scrollTop=v",a+(to-a)*E(k/n));R.shot(g);R.put();R.put()
home();R.cur=(W*.5,H*.7);R.shot(g);cap(T('Blackline Mind, la IA de la suite','Blackline Mind, the AI of the suite'),T('Gratis y sin cuenta','Free, with no account'));R.hold(1.8)
R.mark();cap(T('1. Preguntá','1. Ask'),T('Busca antes de contestar','It looks things up before answering'));ask(A['q']);time.sleep(1.4);swap();cap(T('Cada número abre su fuente','Each number opens its source'),T('Un segundo modelo revisa la respuesta','A second model reviews the answer'));R.hold(2.4)
R.mark();home();swap();bt=g.locator('#modes button').nth(3);cap(T('2. Una planta a escala','2. A floor plan to scale'),T('Por superficie y dormitorios','By area and bedrooms'));move(g,*center(bt),.5);click(g);time.sleep(.2);R.shot(g);R.hold(.3);ask(T('Casa de 75 m², 2 dormitorios, 1:50','House of 75 m², 2 bedrooms, 1:50'));ready(2.5);swap();cap(T('Con cotas, superficies y escala real','With dimensions, areas and true scale'),'PDF, PNG, SVG, DWG, DXF');R.hold(1.8);roll(900,16)
s=g.locator('.plate select').nth(1);move(g,*center(s),.6);cap(T('Cambiá el estilo de dibujo','Change the drawing style'),T('25 estilos','25 styles'))
for k in('blueprint','graphite','terracotta'):s.select_option(k);time.sleep(1.3);swap(.3);R.hold(.9)
R.mark();f=os.path.join(tempfile.mkdtemp(),T('Casa.dxf','House.dxf'));open(f,'wb').write(gzip.open(ROOT/'assets'/'arq-tipologias'/'v1'/'T-2D2B-080a.dxf.gz').read());home();swap();cap(T('3. Soltá un DWG o DXF','3. Drop a DWG or DXF'),T('Se lee en tu computadora','It is read on your computer'));g.set_input_files('#file',f);g.wait_for_selector('.quick',timeout=60000);time.sleep(.4);swap();R.hold(.8)
bt=g.locator('.quick').first;move(g,*center(bt),.6);click(g);ready(4.5);swap(.5);cap(T('Mide cada ambiente','It measures each room'),T('Y levanta la planta en 3D','And raises the plan in 3D'));R.hold(3)
R.mark();ask(T('actualizá las cotas y los bloques','update the dimensions and the blocks'));ready(2.5);g.locator('#hide').click();time.sleep(.6);swap(.4);cap(T('4. Pone al día el plano','4. It brings the plan up to date'),T('Cotas medidas otra vez y bloques nuevos','Dimensions measured again, new blocks'));R.hold(1.2);roll(g.evaluate("document.querySelector('#scroll').scrollHeight"),26);R.hold(1.6)
R.mark();home();g.locator('#modes button').nth(5).click();time.sleep(.5);swap();cap(T('5. Escribí código','5. Write code'),T('Python, JavaScript y HTML corren acá','Python, JavaScript and HTML run here'));g.select_option('#stLang','js');e=g.locator('#stText');move(g,*center(e),.4);click(g)
for ln in T(['const luz = 5, q = 8;            // m, kN/m','const M = q * luz ** 2 / 8;','console.log(`Momento máximo: ${M} kN·m`);'],['const span = 5, q = 8;           // m, kN/m','const M = q * span ** 2 / 8;','console.log(`Maximum moment: ${M} kN·m`);']):e.press_sequentially(ln);e.press('Enter');R.shot(g);R.hold(.45)
bt=g.locator('#stRun');move(g,*center(bt),.5);click(g);time.sleep(1.2);R.shot(g);R.hold(2)
R.mark();g.locator('#stShut').click();time.sleep(.3);bt=g.locator('#coversOpen');R.shot(g);move(g,*center(bt),.5);click(g);time.sleep(.9);swap();cap(T('6. Elegí la carátula','6. Choose a cover'),T('O poné tu propia foto','Or use your own photo'));R.hold(1.3)
for n in(7,13,14,12):
    bt=g.locator('#coverList button').nth(n);move(g,*center(bt),.4);click(g);g.keyboard.press('Escape');time.sleep(.7);swap(.3);R.hold(1)
    if n!=12:g.locator('#coversOpen').click();time.sleep(.5);R.shot(g)
R.hold(.8)
