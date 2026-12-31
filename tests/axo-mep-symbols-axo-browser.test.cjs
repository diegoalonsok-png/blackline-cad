'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: real AXO sanitary symbol insert, edit, native plan DXF and scale-specific sheets', {timeout:330000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-mep-symbol-axo-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
   res.setHeader('Content-Type',T[path.extname(file)]||'application/octet-stream');res.end(data)
  })
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl','--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
 let ws=null,stderr='';browser.stderr.on('data',c=>{stderr=(stderr+c).slice(-3000)});
 try{
  const portFile=path.join(temp,'DevToolsActivePort');for(let i=0;i<200&&!fs.existsSync(portFile);i++)await sleep(100);
  assert.ok(fs.existsSync(portFile),'Chrome startup: '+stderr);
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0],target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
  ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
  let next=0;const pending=new Map(),errors=[];
  const handle=e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)};ws.addEventListener('message',handle);
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  const raw={type:'blank',p:{w:20,d:16},ground:'none',levels:[{n:'PB',z:0}],extra:[
    {o:'slab',p:{w:8,d:6,h:.2},x:0,y:0,z:-.2},
    {o:'flatroof',p:{w:8.8,d:6.8,h:.24,b:0},x:0,y:0,z:2.7}, // explicit non-auto roof, so AutoSheet does not invent one
    ...[{x:0,y:-3,r:0,w:8},{x:0,y:3,r:0,w:8},{x:-4,y:0,r:90,w:6},{x:4,y:0,r:90,w:6}].map(q=>({o:'wall',x:q.x,y:q.y,z:0,r:q.r,p:{w:q.w,h:2.7,t:.2}})),
    {o:'group',l:'MEP source',z:0,parts:[{t:'bar',k:'line',a:[-3,0,.006],b:[-1,0,.006],s:.012,c:2,lay:'AGUA_FRIA'}]}
  ],layers:['MEP source'],hide:['MEP source','roofs']};
  await ev('AXO.put('+JSON.stringify(raw)+');AXO.ed.open("model");true');await until('document.querySelector("#mep-symbols")');
  const before=await ev('JSON.stringify(AXO.spec.extra)');
  const btn=async (id,text)=>ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(id+' button')})].find(x=>x.textContent.trim()===${JSON.stringify(text)});if(!b)throw Error('button '+${JSON.stringify(text)});b.click();return true})()`);
  const setField=async(name,value)=>ev(`(()=>{const d=document.querySelector('#mep-symbol-editor'),q=[...d.querySelectorAll('[aria-label]')].find(x=>x.getAttribute('aria-label')===${JSON.stringify(name)});if(!q)throw Error('missing field '+${JSON.stringify(name)});q.value=${JSON.stringify(value)};q.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
  const openManager=async()=>{await ev('AXO.ed.open("model");document.querySelector("#mep-symbols").click();true');await until('document.querySelector("#mep-symbol-manager[open]")')};
  await openManager();await btn('#mep-symbol-manager','Nuevo símbolo gráfico');await until('document.querySelector("#mep-symbol-editor[open]")');
  await setField('Familia simbólica','tee');await setField('Sistema','cold');await setField('Escala gráfica / DXF','50');await setField('Ø indicado (mm)','50');await setField('Segundo Ø / ramal (mm)','25');
  await setField('Etiqueta','AF-TEE');await setField('Material (indicado)','PVC');await setField('Pendiente i= (indicada)','1%');await setField('Color #RRGGBB (opcional)','#123456');await setField('Origen de valores','explicit-source');await setField('Referencia de origen','Synthetic AF fixture');await setField('X (m)','1');await setField('Y (m)','0');await setField('Nivel de dibujo Z (m)','0');await setField('Giro (°)','0');
  await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
  await btn('#mep-symbol-editor','Descargar bloque DXF nativo');const dxfPath=path.join(temp,'blackline-mep-tee-50.dxf');for(let i=0;i<100&&!fs.existsSync(dxfPath);i++)await sleep(100);assert.ok(fs.existsSync(dxfPath),'native symbol DXF downloaded from actual AXO editor');
  require('../cad-dxf-parser.js');const parser=globalThis.CAD2DDxfParser,nativeDXF=fs.readFileSync(dxfPath,'utf8'),P=parser.parse(nativeDXF);assert.equal(P.unitCode,6);assert.equal(P.diagnostics.output.blockRefs,1);assert.equal(P.diagnostics.output.blockDefinitions,1);
  await btn('#mep-symbol-editor','Insertar símbolo gráfico');await until('AXO.spec.extra.some(e=>e.mepSymbol)&&!document.querySelector("#mep-symbol-editor")');
  assert.equal(await ev('JSON.stringify(AXO.spec.extra.slice(0,-1))'),before,'insert preserves every original piece');const inserted=await ev('AXO.spec.extra.at(-1)');assert.equal(inserted.mepSymbol.diameterM,.05);assert.equal(inserted.mepSymbol.otherDiameterM,.025);assert.equal(inserted.mepSymbol.sourceRef,'Synthetic AF fixture');assert.equal(inserted.x,1);assert.equal(inserted.z,0);
  assert.ok(inserted.parts.every(p=>p.mepRole==='symbol'));assert.ok(await ev('AXO.spec.hide.includes("MEP source")'));
  // The selected native group is genuinely re-editable, through its actual edit tab.
  await btn('#edit','Editar símbolo gráfico');await until('document.querySelector("#mep-symbol-editor[open]")');await setField('Ø indicado (mm)','63');await btn('#mep-symbol-editor','Actualizar símbolo gráfico');await until('AXO.spec.extra.at(-1).mepSymbol.diameterM===.063');
  assert.equal(await ev('AXO.spec.extra.at(-1).mepSymbol.id'),inserted.mepSymbol.id);assert.equal(await ev('JSON.stringify(AXO.spec.extra.slice(0,-1))'),before);
  await ev('AXO.ed.run("undo");true');await until('AXO.spec.extra.at(-1).mepSymbol.diameterM===.05');await ev('AXO.ed.run("redo");true');await until('AXO.spec.extra.at(-1).mepSymbol.diameterM===.063');
  await ev('document.querySelector("#store").click();true');const axoPath=path.join(temp,'blackline-axo-blank.axo.json');for(let i=0;i<100&&!fs.existsSync(axoPath);i++)await sleep(100);assert.ok(fs.existsSync(axoPath));const project=JSON.parse(fs.readFileSync(axoPath,'utf8'));assert.equal(project.format,'BLACKLINE-AXO-1');assert.equal(project.extra.at(-1).mepSymbol.diameterM,.063);
  // Visible full-plan DXF exports the symbol as a native block, not flattened strokes.
  await openManager();await btn('#mep-symbol-manager','Mostrar origen MEP en modelo');await btn('#mep-symbol-manager','Cerrar');assert.ok(await ev('!(AXO.spec.hide||[]).includes("MEP source")'));
  await ev('document.querySelector("#files [data-f=dxf]").click();true');const planPath=path.join(temp,'blackline-axo-blank-plan.dxf');for(let i=0;i<150&&!fs.existsSync(planPath);i++)await sleep(100);assert.ok(fs.existsSync(planPath),'actual full AXO plan DXF downloaded');
  const planDxf=fs.readFileSync(planPath,'utf8'),Q=parser.parse(planDxf);assert.equal(Q.diagnostics.output.blockDefinitions,1);assert.equal(Q.diagnostics.output.blockRefs,1);assert.ok(Q.entities.some(e=>e.type==='line'));assert.ok(Q.entities.some(e=>e.type==='blockRef'&&e.blockName.startsWith('MEP_TEE_')));
  if(process.env.AXO_MEP_SYMBOLS_PLAN_DXF)fs.writeFileSync(process.env.AXO_MEP_SYMBOLS_PLAN_DXF,planDxf);
  await openManager();await btn('#mep-symbol-manager','Ocultar origen MEP en modelo');await btn('#mep-symbol-manager','Cerrar');
  const modelBeforeSheet=await ev('JSON.stringify(AXO.spec)');
  await ev('document.querySelector("#sheet-auto").click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()');
  const select=async id=>{
   const sel=JSON.stringify('#sheets [data-vp="'+id+'"]');await until('document.querySelector('+sel+')');
   const r=await ev('(()=>{const e=document.querySelector('+sel+');e.scrollIntoView({block:"center",inline:"center"});const b=e.getBoundingClientRect();for(const yy of [.2,.34,.66,.8,.12,.88,.5])for(const xx of [.2,.34,.66,.8,.12,.88,.5]){const x=b.x+b.width*xx,y=b.y+b.height*yy;if(document.elementFromPoint(x,y)===e)return {x,y}}return null})()');assert.ok(r,'visible viewport hit point '+id);
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x:r.x,y:r.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:r.x,y:r.y,button:'left',clickCount:1});await until('document.querySelector("#sheets [data-viewport-title]")');
  };
  const set=async (selector,value)=>ev('(()=>{const x=document.querySelector('+JSON.stringify(selector)+');x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  const click=sel=>ev('document.querySelector('+JSON.stringify(sel)+').click();true');
  const page=async()=>ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet(),doc=new DOMParser().parseFromString(s.svg,"image/svg+xml");return {svg:s.svg,k:s.k,symbols:[...doc.querySelectorAll("[data-mep-symbol]")].map(q=>({kind:q.dataset.mepSymbol,mode:q.dataset.mepRepresentation,id:q.dataset.mepSymbolId,paths:q.querySelectorAll("path").length,tag:q.dataset.mepLabel,rows:[...q.querySelectorAll("tspan")].map(t=>t.textContent),colour:q.querySelector("path")?.getAttribute("stroke")})),text:doc.documentElement.textContent}})()');
  const go=async label=>ev('(()=>{const b=[...document.querySelectorAll("#sheets .vpPages button")].find(x=>x.textContent.includes('+JSON.stringify(label)+'));if(!b)throw Error("Missing tab");b.click();return true})()');
  const make=async(id,k)=>{await select(id);assert.equal(await ev('document.querySelector("#sheets").mepSourceAction('+JSON.stringify(id)+',"sanitary",'+k+')'),true);await until('document.querySelector("#sheets [data-vp-art=\\"'+id+'~mep-sanitary~'+k+'\\"]")')};
  assert.equal((await page()).symbols.length,0,'ordinary architecture sheet has no source graphic symbol');
  await make('plan0',100);const s100=await page();assert.equal(s100.k,100);assert.equal(s100.symbols.length,1);assert.equal(s100.symbols[0].mode,'symbolic');assert.match(s100.symbols[0].tag,/Ø 63 mm \/ Ø 25 mm/);assert.ok(s100.symbols[0].rows.length>=3&&s100.symbols[0].rows.every(x=>x.length<=24),'symbol label uses short technical annotation rows');
  if(process.env.AXO_MEP_SYMBOLS_AXO_100)fs.writeFileSync(process.env.AXO_MEP_SYMBOLS_AXO_100,s100.svg);
  await go('Lámina 1');await make('plan0',50);const s50=await page();assert.equal(s50.k,50);assert.equal(s50.symbols.length,1);assert.equal(s50.symbols[0].mode,'explicit-width-outline');assert.equal(s50.symbols[0].paths,5);assert.equal(s50.symbols[0].colour,'#123456');assert.match(s50.symbols[0].tag,/AF-TEE · Ø 63 mm \/ Ø 25 mm · PVC · i= 1%/);assert.equal(s50.symbols[0].id,inserted.mepSymbol.id);
  assert.match(s50.text,/profesional competente/);if(process.env.AXO_MEP_SYMBOLS_AXO_50)fs.writeFileSync(process.env.AXO_MEP_SYMBOLS_AXO_50,s50.svg);
  await select('plan0~mep-sanitary~50');await click('#sheets .vpCard input[data-mep-system="cold"]');assert.equal((await page()).symbols.length,0);await click('#sheets .vpCard input[data-mep-system="cold"]');assert.equal((await page()).symbols.length,1);
  assert.equal(await ev('JSON.stringify(AXO.spec)'),modelBeforeSheet,'presentation scales and toggles never modify the model');
  await ev('document.querySelector("#sheets").close();AXO.ed.open("model");document.querySelector("#mep-quantities").click();true');await until('document.querySelector("#mep-quantities-report[open]")');
  const text=await ev('document.querySelector("#mep-quantities-report").innerText');assert.match(text,/Símbolos gráficos tipados explícitos/);assert.match(text,/Tee \/ ramal/);assert.match(text,/0,063/);
  // Cross-feature proof: remove only the fixture's centreline; a single explicit native
  // sanitary symbol is still real source data on PB, never invented as a 3D cut.
  await ev('(()=>{document.querySelector("#mep-quantities-report").close();const q=AXO.spec;AXO.put({...q,extra:q.extra.filter(e=>!(e.o==="group"&&e.l==="MEP source"&&!e.mepSymbol))});AXO.ed.open("model");return true})()');
  await until('AXO.spec.extra.filter(e=>e.o==="group").length===1&&AXO.spec.extra.some(e=>e.mepSymbol)');
  const onlySource=await ev('JSON.stringify(AXO.spec)');
  await ev('document.querySelector("#sheet-auto").click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()');
  await select('plan0');assert.equal(await ev('document.querySelector("#sheets").mepSourceAction("plan0","sanitary",50,{template:true})'),true);await until('document.querySelector("#sheets [data-vp-art=\\"plan0~mep-sanitary~50\\"]")');
  let symOnly=await page();assert.equal(symOnly.symbols.length,1);assert.equal(symOnly.symbols[0].id,inserted.mepSymbol.id);assert.match(symOnly.text,/profesional competente/);
  assert.deepEqual([...symOnly.svg.matchAll(/data-vp-art="([^"]+)"/g)].map(m=>m[1]),['plan0~mep-sanitary~50'],'symbol-only PB included, no fake cut');
  assert.equal(await ev('JSON.stringify(AXO.spec)'),onlySource,'automatic view does not modify native symbol model');
  // A different installation system lacks source and therefore does not make an empty sheet.
  const nPages=await ev('document.querySelector("#sheets").pages().length');await go('Lámina 1');await select('plan0');assert.equal(await ev('document.querySelector("#sheets").mepSourceAction("plan0","gas",50,{template:true})'),true);
  assert.equal(await ev('document.querySelector("#sheets").pages().length'),nPages,'no fictitious gas sheet');
  console.log('Actual AXO editable symbol DXF and plan block bytes',nativeDXF.length,planDxf.length,'scale SVG bytes',s100.svg.length,s50.svg.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
