'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO access levels preserve measured geometry and apply new native house only with explicit datum', {timeout:420000},async t=>{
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  await ev('AXO.put({type:"house",p:{floors:1,pilotis:false,pool:false}});true');await until('AXO.model.parts.some(p=>p.t==="wall")');
  const wallBaseline=await ev('JSON.stringify(AXO.model.parts.filter(p=>p.t==="wall").map(p=>[p.x,p.y,p.z,p.h]))');
  await ev('document.querySelector("#access-grade").click();true');await until('document.querySelector("#access-grade-dialog[open]")');
  assert.equal(await ev('document.querySelectorAll("#access-grade-minimum").length'),0);assert.match(await ev('document.querySelector("#access-grade-dialog").textContent'),/Cota vereda \(m\).*NPT casa \(m\)/s);
  await ev('(()=>{const n=document.querySelector("#access-grade-mode");n.value="proposed";n.dispatchEvent(new Event("change",{bubbles:true}));return true})()');assert.deepEqual(await ev('[document.querySelector("#access-grade-sidewalk").valueAsNumber,document.querySelector("#access-grade-floor").valueAsNumber]'),[0,.20]);assert.match(await ev('document.querySelector("#access-grade-status").textContent'),/\+0.20 m/);
  await ev('(()=>{const d=document.querySelector("#access-grade-dialog"),f=(id,v)=>{const n=d.querySelector("#access-grade-"+id);n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}))};f("mode","measured");f("sidewalk",.2);f("floor",.27);return true})()');
  assert.match(await ev('document.querySelector("#access-grade-warnings").textContent'),/menor al criterio/);
  await ev('document.querySelector("#access-grade-apply").click();true');await until('!document.querySelector("#access-grade-dialog")&&AXO.spec.accessGrade?.mode==="measured"');
  assert.equal(await ev('JSON.stringify(AXO.model.parts.filter(p=>p.t==="wall").map(p=>[p.x,p.y,p.z,p.h]))'),wallBaseline);
  await ev('document.querySelector("#access-grade").click();true');await until('document.querySelector("#access-grade-dialog[open]")');
  await ev('(()=>{const d=document.querySelector("#access-grade-dialog"),f=(id,v)=>{const n=d.querySelector("#access-grade-"+id);n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}))};f("mode","proposed");f("sidewalk",.35);f("floor",.4);const n=d.querySelector("#access-grade-native");n.checked=true;n.dispatchEvent(new Event("input",{bubbles:true}));return true})()');
  assert.match(await ev('document.querySelector("#access-grade-status").textContent'),/NPT ingresado/);assert.equal(await ev('document.querySelector("#access-grade-apply").disabled'),true,'cannot silently clamp the user’s entered .40');
  await ev('(()=>{const n=document.querySelector("#access-grade-floor");n.value=.55;n.dispatchEvent(new Event("input",{bubbles:true}));return true})()');assert.equal(await ev('document.querySelector("#access-grade-apply").disabled'),false);
  await ev('document.querySelector("#access-grade-apply").click();true');await until('!document.querySelector("#access-grade-dialog")&&AXO.spec.accessGrade?.applyNative');
  const result=await ev('({saved:JSON.parse(localStorage.getItem("axo-last")).accessGrade,min:Math.min(...AXO.model.parts.filter(p=>p.t==="wall").map(p=>p.z))})');assert.ok(Math.abs(result.min-.55)<1e-6);assert.ok(Math.abs(result.saved.floor-.55)<1e-6);assert.equal(result.saved.sidewalk,.35);
  await ev('document.querySelector("#access-grade").click();true');await until('document.querySelector("#access-grade-dialog[open]")');assert.equal(await ev('document.querySelector("#access-grade-floor").valueAsNumber'),.55);assert.equal(await ev('document.querySelector("#access-grade-minimum")===null'),true);await ev('document.querySelector("#access-grade-dialog").close();true');
  await ev('AXO.ed.run("undo");true');await until('AXO.spec.accessGrade?.mode==="measured"');assert.equal(await ev('JSON.stringify(AXO.model.parts.filter(p=>p.t==="wall").map(p=>[p.x,p.y,p.z,p.h]))'),wallBaseline);

  // Real public imported house: record arbitrary surveyed levels without shifting its source.
  await ev('localStorage.setItem("axo-rich","0");AXO.put({type:"blank",ground:"none",extra:[]});true');assert.equal(await ev('(async()=>AXO.bring(new File([await (await fetch("/styles/example.dxf")).blob()],"house75.dxf")))()'),true);
  const imported=await ev('JSON.stringify(AXO.model.parts)');await ev('document.querySelector("#access-grade").click();true');await until('document.querySelector("#access-grade-dialog[open]")');
  await ev('(()=>{for(const [id,v] of [["sidewalk",1.05],["floor",1.19]]){const n=document.querySelector("#access-grade-"+id);n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}))}return true})()');
  assert.equal(await ev('document.querySelector("#access-grade-native").disabled'),true);assert.match(await ev('document.querySelector("#access-grade-status").textContent'),/\+0\.14 m/);
  await ev('document.querySelector("#access-grade-apply").click();true');await until('!document.querySelector("#access-grade-dialog")');assert.equal(await ev('JSON.stringify(AXO.model.parts)'),imported);assert.equal(await ev('AXO.spec.accessGrade.floor'),1.19);
  await ev('document.querySelector("#access-grade").click();true');await until('document.querySelector("#access-grade-dialog[open]")');assert.deepEqual(await ev('[document.querySelector("#access-grade-sidewalk").valueAsNumber,document.querySelector("#access-grade-floor").valueAsNumber]'),[1.05,1.19]);await ev('document.querySelector("#access-grade-dialog").close();true');
  // An explicitly generated new house uses exact 0/+0.20 and publishes declared levels in a true PDF.
  await until('!document.querySelector("#access-grade-dialog")');await ev('AXO.put({type:"house",p:{floors:1,pilotis:false,pool:false}});true');await until('AXO.spec.type==="house"');await ev('document.querySelector("#access-grade").click();true');await until('document.querySelector("#access-grade-dialog[open] #access-grade-mode")');
  await ev('(()=>{const m=document.querySelector("#access-grade-mode");m.value="proposed";m.dispatchEvent(new Event("change",{bubbles:true}));const n=document.querySelector("#access-grade-native");n.checked=true;n.dispatchEvent(new Event("change",{bubbles:true}));return true})()');assert.equal(await ev('document.querySelector("#access-grade-apply").disabled'),false);
  await ev('document.querySelector("#access-grade-apply").click();true');await until('AXO.spec.accessGrade?.applyNative');assert.equal(await ev('AXO.spec.accessGrade.floor'),.20);await ev('document.querySelector("#sheet-auto").click();true');await until('document.querySelector("#sheets[open]")||[...document.querySelectorAll("button")].some(b=>b.textContent==="Dibujar igual"&&b.offsetParent!==null)');if(await ev('[...document.querySelectorAll("button")].some(b=>b.textContent==="Dibujar igual"&&b.offsetParent!==null)'))await ev('[...document.querySelectorAll("button")].find(b=>b.textContent==="Dibujar igual"&&b.offsetParent!==null).click();true');await until('document.querySelector("#sheets[open]")');
  const printed=await ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();if(!s||!s.svg.includes("declared-grade"))throw Error("Missing declared level marks");[...d.querySelectorAll("footer button")].find(b=>b.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),h=f.srcdoc;f.onload=null;f.remove();return h})()');assert.match(printed,/data-level-provenance="declared-grade"/);assert.match(printed,/vereda/);assert.match(printed,/NPT/);
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:printed});const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);console.log('ACCESS LEVELS PDF AND SOURCE',pdf.length,'actual public house source unchanged; native 0.00 / +0.20');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
