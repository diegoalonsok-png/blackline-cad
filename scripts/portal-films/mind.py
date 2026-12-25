# Cómo usar Blackline Mind: preguntar con fuentes, soltar un plano y mirar el monitor. Las respuestas son las que dio el sitio publicado (mind-answers.json). Lo ejecuta film.py.
OUT=f'mind-{L}'
A=json.load(open(HERE/'mind-answers.json'))[L]
def serve(r):
    d=json.loads(r.request.post_data);r.fulfill(status=200,content_type='application/x-ndjson',body='\n'.join(A['plan'] if d.get('plan') else A['ask'])+'\n')
c.route('**/mind/think',serve);c.route('**/mind/stats',lambda r:r.fulfill(json=A['stats']))
g.goto(B+f'/mind/?lang={L}',wait_until='networkidle');time.sleep(1.5);R.cur=(W*.5,H*.62);R.shot(g)
cap(T('Blackline Mind, la IA de la suite','Blackline Mind, the AI of the suite'),T('Gratis y sin cuenta','Free, with no account'));R.hold(1.8)
R.mark();q=g.locator('#q');x,y=center(q);cap(T('1. Preguntá lo que quieras','1. Ask anything'),T('Busca antes de contestar','It looks things up before answering'));camto(.5,(x,y+40,1000));move(g,x,y,.5);click(g);typ(g,q,A['q'])
g.locator('#go').click();time.sleep(1.2);old=R.img;R.shot(g);camto(.4,(W/2,H/2,W));fade(old,.3);cap(T('Cada número abre su fuente','Each number opens its source'),T('Otra IA verifica la respuesta','A second AI verifies the answer'));R.hold(2.6)
tr=g.locator('details.trace summary').last;tr.scroll_into_view_if_needed();time.sleep(.3);R.shot(g);move(g,*center(tr),.6);click(g);time.sleep(.4);g.evaluate("document.querySelector('#scroll').scrollTop=1e9");time.sleep(.3);R.shot(g);cap(T('«Cómo lo hizo» muestra cada paso','“How it was done” shows each step'),'');R.hold(3)
R.mark();import gzip,tempfile,os
f=os.path.join(tempfile.mkdtemp(),T('Casa.dxf','House.dxf'));open(f,'wb').write(gzip.open(next((ROOT/'assets'/'arq-tipologias').rglob('T-2D-090c.dxf.gz'))).read())
g.goto(B+f'/mind/?lang={L}',wait_until='networkidle');time.sleep(1);R.shot(g);cap(T('2. Soltá un plano DWG o DXF','2. Drop a DWG or DXF plan'),T('Se lee en tu computadora','It is read on your computer'));R.hold(.8)
g.set_input_files('input[type=file]',f);time.sleep(3);R.shot(g);q=g.locator('#q');move(g,*center(q),.5);typ(g,q,A['qp']);R.hold(.3);g.locator('#go').click();time.sleep(14);g.evaluate("document.querySelector('#scroll').scrollTop=0");old=R.img;R.shot(g);fade(old,.4)
cap(T('Cuenta los materiales y levanta la obra en 3D','It counts the materials and raises the house in 3D'),T('Con el criterio de cada cuenta','With the basis of each figure'));R.hold(3)
for k in range(24): g.evaluate("k=>{const s=document.querySelector('#scroll');s.scrollTop=k*34}",k);R.shot(g);R.put();R.put()
R.hold(1.4)
R.mark();g.goto(B+f'/mind/monitor.html?lang={L}',wait_until='networkidle');time.sleep(.8);old=R.img;R.shot(g);fade(old,.4);cap(T('3. El monitor','3. The monitor'),T('Calidad, tiempo, energía y seguridad, día por día','Quality, time, energy and safety, day by day'));R.hold(1.8)
for k in range(40): g.evaluate("k=>{document.body.scrollTop=k*30;scrollTo(0,k*30)}",k);R.shot(g);R.put();R.put()
R.hold(1.6)
