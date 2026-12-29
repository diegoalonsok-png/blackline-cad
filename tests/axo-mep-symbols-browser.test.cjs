'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: sanitary graphic symbol editor, explicit width, native DXF and editable group callback', {timeout:180000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-mep-symbols-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(p==='/mep-symbol-fixture'){res.setHeader('Content-Type','text/html');res.end(`<!doctype html><meta charset="utf-8"><button id="open">Open fixture editor</button><script type="module">import {openMEPSymbolEditor} from '/axo/mep-symbols-ui.mjs';const t=(en,es)=>es,save=(s,n,type)=>{const u=URL.createObjectURL(new Blob([s],{type})),a=document.createElement('a');a.href=u;a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)};window.saved=null;document.querySelector('#open').onclick=()=>openMEPSymbolEditor({t,save,existing:window.saved,idFactory:()=> 'mep-test-fixture',onCommit:g=>window.saved=structuredClone(g)});window.ready=true;</script>`);return}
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/mep-symbol-fixture'});await until('window.ready');
  await ev("document.querySelector('#open').click();true");await until('document.querySelector("#mep-symbol-editor[open]")');
  const set=async (name,value)=>ev(`(()=>{const d=document.querySelector('#mep-symbol-editor'),q=[...d.querySelectorAll('[aria-label]')].find(x=>x.getAttribute('aria-label')===${JSON.stringify(name)});if(!q)throw Error('missing '+${JSON.stringify(name)});q.value=${JSON.stringify(value)};q.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
  const status=()=>ev("document.querySelector('#mep-symbol-editor [aria-live]').textContent");
  assert.match(await status(),/simbólico convencional/);
  await set('Familia simbólica','tee');await set('Escala gráfica / DXF','50');await set('Ø indicado (mm)','50');assert.match(await status(),/Falta Ø explícito/);
  await set('Segundo Ø / ramal (mm)','25');assert.match(await status(),/doble contorno/);
  await set('Rol gráfico','main');await set('Etiqueta','AF-01');await set('Material (indicado)','PVC');await set('Pendiente i= (indicada)','1%');await set('Color #RRGGBB (opcional)','#123456');
  await set('Origen de valores','explicit-source');assert.match(await status(),/referencia real/);
  await set('Referencia de origen','Plano de prueba, eje AF-01');
  await set('X (m)','1');await set('Y (m)','2');await set('Nivel de dibujo Z (m)','3.2');await set('Giro (°)','45');
  assert.match(await status(),/doble contorno/);
  const lines=await ev(`[...document.querySelectorAll('#mep-symbol-editor svg polyline')].map(p=>[p.getAttribute('points'),p.getAttribute('stroke')])`);assert.equal(lines.length,5);assert.ok(lines.every(x=>x[1]==='#123456'));
  assert.match(await ev("document.querySelector('#mep-symbol-editor').textContent"),/AF-01 · Ø 50 mm \/ Ø 25 mm · PVC · i= 1%/);
  const screenshot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}),png=Buffer.from(screenshot.data,'base64');if(process.env.AXO_MEP_SYMBOLS_PNG)fs.writeFileSync(process.env.AXO_MEP_SYMBOLS_PNG,png);
  await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
  await ev(`[...document.querySelectorAll('#mep-symbol-editor button')].find(b=>b.textContent==='Descargar bloque DXF nativo').click();true`);
  const dxfPath=path.join(temp,'blackline-mep-tee-50.dxf');for(let i=0;i<100&&!fs.existsSync(dxfPath);i++)await sleep(100);assert.ok(fs.existsSync(dxfPath));
  const dxf=fs.readFileSync(dxfPath,'utf8');if(process.env.AXO_MEP_SYMBOLS_DXF)fs.writeFileSync(process.env.AXO_MEP_SYMBOLS_DXF,dxf);require('../cad-dxf-parser.js');const parsed=globalThis.CAD2DDxfParser.parse(dxf);
  assert.equal(parsed.unitCode,6);assert.equal(parsed.diagnostics.output.blockRefs,1);assert.equal(parsed.diagnostics.output.blockDefinitions,1);assert.equal(parsed.entities[0].rotation,45);assert.deepEqual(parsed.entities[0].p,{x:1,y:2});
  await ev(`[...document.querySelectorAll('#mep-symbol-editor button')].find(b=>b.textContent==='Insertar símbolo gráfico').click();true`);await until('window.saved&&!document.querySelector("#mep-symbol-editor")');
  const g=await ev('window.saved');assert.equal(g.o,'group');assert.equal(g.x,1);assert.equal(g.y,2);assert.equal(g.z,3.2);assert.equal(g.r,45);assert.equal(g.mepSymbol.diameterM,.05);assert.equal(g.mepSymbol.otherDiameterM,.025);assert.equal(g.mepSymbol.source,'explicit-source');assert.equal(g.mepSymbol.id,'mep-test-fixture');assert.equal(g.mepSymbol.slope,'1%');assert.ok(g.parts.every(p=>p.mepRole==='symbol'&&p.a[2]===.006));
  await ev("document.querySelector('#open').click();true");await until('document.querySelector("#mep-symbol-editor[open]")');assert.match(await ev("document.querySelector('#mep-symbol-editor h2').textContent"),/Editar símbolo/);
  await set('Ø indicado (mm)','63');await ev(`[...document.querySelectorAll('#mep-symbol-editor button')].find(b=>b.textContent==='Actualizar símbolo gráfico').click();true`);await until('window.saved.mepSymbol.diameterM===.063');assert.equal(await ev('window.saved.mepSymbol.id'),'mep-test-fixture');assert.equal(await ev('window.saved.mepSymbol.otherDiameterM'),.025);assert.equal(await ev('window.saved.z'),3.2);
  // A separate explicit measured straight run cannot be silently invented.
  await ev("document.querySelector('#open').click();true");await set('Familia simbólica','run');assert.match(await status(),/requiere largo/);
  console.log('Sanitary symbol fixture: native DXF bytes',dxf.length,'PNG bytes',png.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
