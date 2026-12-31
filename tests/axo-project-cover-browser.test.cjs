'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO optional project cover persists entries and prepends physical PDF without changing model', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-access-grade-'));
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');


  await ev('localStorage.setItem("axo-rich","0");AXO.put({type:"blank",ground:"none",extra:[]});true');
  assert.equal(await ev('(async()=>AXO.bring(new File([await (await fetch("/styles/example.dxf")).blob()],"house75.dxf")))()'),true);
  const snapshot=await ev('JSON.stringify(AXO.model.parts)');
  await ev('document.querySelector("#sheets-go").click();true');
  await until('document.querySelector("#sheets[open]")?.sheet?.()||[...document.querySelectorAll("button")].some(b=>b.textContent==="Dibujar igual"&&b.offsetParent!==null)');
  if(await ev('[...document.querySelectorAll("button")].some(b=>b.textContent==="Dibujar igual"&&b.offsetParent!==null)'))await ev('[...document.querySelectorAll("button")].find(b=>b.textContent==="Dibujar igual"&&b.offsetParent!==null).click();true');
  await until('document.querySelector("#sheets[open]")?.sheet?.()');
  assert.equal(await ev('document.querySelector("#sheet-project-cover-on").checked'),false);
  const before=await ev('(()=>{const s=document.querySelector("#sheets").sheet();return [s.k,s.S.w,s.S.h,s.count]})()');
  await ev('document.querySelector("#sheet-project-cover-edit").click();true');await until('document.querySelector("#axo-project-cover-editor[open]")');
  await ev('(()=>{for(const [id,value] of [["cover-project-name","Public sample residence"],["cover-codes-jurisdiction","Example jurisdiction - test declaration"],["cover-area-garage","0"],["cover-scope","Demo scope, not a permit application."]])document.getElementById(id).value=value;document.querySelector("#cover-include").checked=true;document.querySelector("#cover-save").click();return true})()');
  await until('!document.querySelector("#axo-project-cover-editor[open]")&&AXO.spec.projectCover?.on');
  assert.equal(await ev('AXO.spec.projectCover.project.name'),'Public sample residence');assert.equal(await ev('AXO.spec.projectCover.areas.garage'),0);
  assert.equal(await ev('JSON.stringify(AXO.model.parts)'),snapshot);assert.deepEqual(await ev('(()=>{const s=document.querySelector("#sheets").sheet();return [s.k,s.S.w,s.S.h,s.count]})()'),before);
  assert.equal(await ev('location.hash'),'#saved','personal metadata is never encoded in public link');
  await ev('document.querySelector("#sheet-project-cover-preview").click();true');await until('document.querySelector("#axo-project-cover-preview[open] [data-project-cover]")');
  const report=await ev('(()=>{const p=document.querySelector("#axo-project-cover-preview"),g=p.querySelector("[data-project-cover]"),svg=g.closest("svg");return {code:g.getAttribute("data-project-cover"),view:svg.getAttribute("viewBox"),t:g.textContent,blocks:[...g.querySelectorAll("[data-cover-block]")].map(q=>q.getAttribute("data-cover-block")),heading:g.querySelector("[data-cover-heading]").textContent,mapPlaceholder:g.querySelector("[data-cover-map-placeholder]").textContent,mapHeight:+g.querySelector("[data-cover-map-frame]").getAttribute("height"),sizes:[...new Set([...g.querySelectorAll("text")].map(n=>+n.getAttribute("font-size")))].sort((a,b)=>a-b)}})()');
  assert.equal(report.code,"G-001");assert.equal(report.heading,'Public sample residence');assert.match(report.mapPlaceholder,/LOCATION MAP NOT PROVIDED/);assert.ok(report.mapHeight>=100);assert.deepEqual(report.sizes,[2.38125,3.175,4.7625]);assert.deepEqual(report.blocks,['project','scope','code','area','index','vicinity','legend']);assert.match(report.t,/Public sample residence/);assert.match(report.t,/Occupancy classification: TBD/);assert.match(report.t,/Garage \(ft²\): 0 ft²/);assert.match(report.t,/Conditioned \/ unconditioned floor areas: TBD/);assert.match(report.t,/Modeled covered area/);assert.doesNotMatch(report.t,/Zone X|R-3|VB|NFPA/);console.log('Actual cover drawing metadata',JSON.stringify(report));
  await ev('document.querySelector("#axo-project-cover-preview").close();true');
  const print=await ev('(()=>{document.querySelector("#axo-sheet-print-set").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),h=f.srcdoc;f.onload=null;f.remove();return h})()');
  assert.match(print,/@page blsheet0\{size:914\.4mm 609\.6mm/);assert.match(print,/data-project-cover="G-001"/);assert.ok(print.indexOf('data-project-cover')<print.indexOf('data-vp-art='));
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:print});
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert.equal(pdf.slice(0,4).toString(),'%PDF');assert.ok(pdf.length>10000);console.log('Real printed cover + actual architecture PDF',pdf.length);
  await connect(target);await call('Page.bringToFront');await call('Page.reload');await until('AXO.spec?.projectCover?.on');assert.equal(await ev('JSON.stringify(AXO.model.parts)'),snapshot);assert.equal(await ev('AXO.spec.projectCover.project.name'),'Public sample residence');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
