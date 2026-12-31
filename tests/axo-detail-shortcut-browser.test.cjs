'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO Insert palette opens the actual 2D sheet detail library without editing source', {timeout:180000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-construction-'));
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
  ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)});
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});
  await until('window.AXO?.ready');
  const source=()=>ev('JSON.stringify({spec:AXO.spec,parts:AXO.model.parts})');
  const click=q=>ev('document.querySelector('+JSON.stringify(q)+').click();true');
  const open=async()=>{await click('#tabs [data-tab=insert]');await until('!!document.querySelector("#insert [data-detail-library-shortcut]")&&document.querySelector("#insert [data-detail-library-shortcut]").offsetParent!==null');const sourceBefore=await source();await click('#insert [data-detail-library-shortcut]');await until('document.querySelector("#sheets [data-reference-palette]:not([hidden]) [data-reference-card=det-01]")');assert.equal(await source(),sourceBefore);assert.equal(await ev('document.querySelectorAll("#sheets [data-reference-detail]").length'),0);return sourceBefore};
  await ev('AXO.put({type:"blank",extra:[]});true');const blankSource=await open();assert.match(await ev('document.querySelector("#insert [data-detail-library-shortcut]").textContent'),/Detalles constructivos 2D.*Láminas/);assert.equal(await source(),blankSource);
  assert.equal(await ev('document.querySelector("#sheets [data-reference-palette-open]").getAttribute("aria-expanded")'),'true');
  await ev('document.querySelector("#sheets").close();true');await until('!document.querySelector("#sheets")');
  // Known public native parametric house; no review/correction is invoked
  // merely by browsing reference drawings and nothing enters model space.
  await ev('AXO.put({type:"house",p:{w:15,d:10,floors:1,beds:3,fh:2.9,pool:false}});true');
  const houseSource=await open();assert.equal(await ev('[...document.querySelectorAll("dialog[open] button")].some(b=>b.textContent==="Dibujar igual")'),false);
  await click('#sheets [data-reference-card=det-04]');await click('#sheets [data-reference-insert]');await until('document.querySelector("#sheets [data-reference-detail=det-04]")');assert.equal(await source(),houseSource);assert.ok(await ev('document.querySelector("#sheets [data-reference-detail=det-04]").querySelectorAll("path").length>15'));
  const evidence=await ev('({paper:document.querySelector("#sheets").sheet().k,views:document.querySelector("#sheets").sheet().linkedDetails.filter(r=>r.reference).map(r=>[r.kind,r.k]),native:document.querySelectorAll("#sheets [data-construction-detail]").length})');
  assert.deepEqual(evidence.views,[['det-04',10]]);assert.equal(evidence.native,0);console.log("INSERT SHORTCUT REAL EVIDENCE",JSON.stringify({...evidence,sourceUnchanged:true}));
  await ev('document.querySelector("#sheets").close();true');await until('!document.querySelector("#sheets")');await click('#lang');await click('#tabs [data-tab=insert]');await until('document.querySelector("#insert [data-detail-library-shortcut]").textContent.includes("2D construction details")');
  assert.equal(await source(),houseSource);
  assert.deepEqual(errors.filter(s=>s.includes('axo/app.js')||s.includes('axo/edit.js')||s.includes('axo/sheets.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
