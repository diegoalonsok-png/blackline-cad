'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: DWG / DXF import report keeps native blocks, warnings, editable geometry and undo', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-linked-cut-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm'};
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
  ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)});
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});

  await call('Page.navigate',{url:base+'/?mode=workspace&lang=es'});
  await until('window.CAD2D_CORE&&window.CAD2D_IMPORT_REPORT&&window.CAD2D_DWG_BATCH');
  // A real file picker/drop path (same handler as OPEN), not a parser-only call.
  const stock=fs.readFileSync(path.join(root,'axo/detail-library/window-head.dxf'),'utf8');
  const inject=async(name,text)=>ev('(()=>{const i=document.querySelector("#fileInput"),D=new DataTransfer();D.items.add(new File(['+JSON.stringify(text)+'],'+JSON.stringify(name)+',{type:"application/dxf"}));i.files=D.files;i.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await inject('window-head.dxf',stock);await until('CAD2D_IMPORT_REPORT.last()?.file==="window-head.dxf"');
  const S=await ev('CAD2D_IMPORT_REPORT.last()');assert.equal(S.format,'DXF');assert.equal(S.output.blockRefs,1);assert.equal(S.output.blockDefinitions,1);assert.equal(S.output.blockMembers,15);assert.ok(S.output.entities>=1);assert.equal(S.units.used,'m');assert.equal(S.units.origin,'header');
  const original=await ev('JSON.stringify(CAD2D_CORE.state.entities)');assert.ok(await ev('CAD2D_CORE.state.entities.some(e=>e.type==="blockRef")'));
  // Real unsupported and simplified source entities; no browser alert blocks OPEN.
  const dxf=['0','SECTION','2','HEADER','9','$INSUNITS','70','6','0','ENDSEC','0','SECTION','2','ENTITIES','0','LINE','8','0','10','0','20','0','11','4','21','0','0','3DSOLID','8','0','0','SPLINE','8','0','71','2','10','0','20','0','10','1','20','1','10','2','20','0','0','ENDSEC','0','EOF',''].join('\n');
  await inject('review.dxf',dxf);await until('CAD2D_IMPORT_REPORT.last()?.file==="review.dxf"');
  assert.equal(await ev('CAD2D_CORE.state.entities.length'),2);const R=await ev('CAD2D_IMPORT_REPORT.last()');assert.equal(R.source.modelRecords,3);assert.equal(R.output.entities,2);assert.ok(R.events.some(x=>x.kind==='omitted'&&x.type==='3DSOLID'));assert.ok(R.events.some(x=>x.kind==='simplified'&&x.type==='SPLINE'));
  assert.equal(await ev('document.querySelector("#cadImportReportBadge").dataset.state'),'review');assert.equal(await ev('document.querySelector("#cadImportReport[open]")===null'),true,'notification is nonblocking');
  await ev('document.querySelector("#cadImportReportBadge button").click();true');await until('document.querySelector("#cadImportReport[open]")');const report=await ev('document.querySelector("#cadImportReport").innerText');assert.match(report,/3DSOLID/);assert.match(report,/SPLINE/);assert.match(report,/editable/i);assert.ok(await ev('(()=>{const a=document.querySelector("#cadImportReport").getBoundingClientRect(),b=document.querySelector("#cadImportReport .ir-title").getBoundingClientRect();return b.top>=a.top&&b.bottom<=a.bottom})()'));
  const dl=path.join(temp,'downloads');fs.mkdirSync(dl);await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:dl});await ev('document.querySelector("#cadImportReport .ir-actions button").click();true');
  for(let n=0;n<100&&!fs.readdirSync(dl).some(x=>x.endsWith(".json"));n++)await sleep(100);const filename=fs.readdirSync(dl).find(x=>x.endsWith('.json'));assert.ok(filename);const saved=JSON.parse(fs.readFileSync(path.join(dl,filename),'utf8'));assert.equal(saved.file,'review.dxf');assert.deepEqual(saved.events,R.events);
  await ev('document.querySelector("#cadImportReport").close();CAD2D_CORE.undo();true');assert.equal(await ev('JSON.stringify(CAD2D_CORE.state.entities)'),original,'undo restores previous drawing');assert.equal(await ev('CAD2D_IMPORT_REPORT.last().file'),'review.dxf','report is explicitly historical import snapshot');
  // Exercise real local conversion through the actual DWG OPEN workflow in
  // the isolated regression harness, simulating an authorized Pro account.
  await ev('(async()=>{const raw=await (await fetch("/axo/detail-library/window-head.dwg")).arrayBuffer(),i=document.querySelector("#fileInput"),D=new DataTransfer();window.__reportTestOriginalPlan=window.CAD2D_PLAN;window.CAD2D_PLAN={...(window.CAD2D_PLAN||{}),can:f=>true};D.items.add(new File([raw],"window-head.dwg",{type:"application/acad"}));i.files=D.files;i.dispatchEvent(new Event("change",{bubbles:true}));return true})()');try{await until('CAD2D_IMPORT_REPORT.last()?.file==="window-head.dwg"')}finally{await ev('window.CAD2D_PLAN=window.__reportTestOriginalPlan;delete window.__reportTestOriginalPlan;true')}
  const W=await ev('CAD2D_IMPORT_REPORT.last()');assert.equal(W.format,'DWG');assert.equal(W.conversion,'local-dwg-dxf');assert.equal(W.dwgVersion,'AC1015');assert.equal(W.output.entities,6);assert.equal(W.output.blockRefs,1);assert.equal(W.output.blockMembers,15);assert.equal(W.units.used,'m');assert.ok(await ev('CAD2D_CORE.state.entities.some(e=>e.type==="blockRef")'));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
