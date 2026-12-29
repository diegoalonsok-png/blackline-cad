'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO 3D Roof models selected house, edits, undoes and exports real roof mesh', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-a1-handoff-'));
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
  const ok=await ev('(async()=>{const s=await (await fetch("/styles/example.dxf")).text();return AXO.bring(new File([s],"example.dxf",{type:"application/dxf"}))})()');assert.ok(ok);await until('AXO.model.parts.filter(p=>p.t==="wall").length>=4');
  const walls=await ev('JSON.stringify(AXO.spec.extra.filter(e=>e.o==="wall"))');
  await ev('(()=>{const b=[...document.querySelectorAll("#bar button")].find(b=>b.title==="Cubierta 3D");if(!b)throw Error("roof button");b.click();return true})()');await until('document.querySelector("#roof3d-dialog[open]")');
  const status=await ev('document.querySelector("#roof3d-status").textContent');console.log("roof before:",status);
  assert.equal(await ev('document.querySelector("#roof3d-source").value'),"auto","stock dwelling has a verified rectangular perimeter");
  await ev('(()=>{const d=document.querySelector("#roof3d-dialog"),f=(id,v)=>{const n=d.querySelector("#roof3d-"+id);n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}))};f("mode","hip");f("pitch",40);f("eave",.4);f("material","rooftile");const rep=d.querySelector("#roof3d-replace");if(!rep.disabled)rep.checked=true;d.querySelector("#roof3d-apply").click();return true})()');
  await until('!document.querySelector("#roof3d-dialog")&&AXO.spec.extra.some(e=>e.o==="roofskin")');
  const first=await ev('(()=>{const e=AXO.spec.extra.find(e=>e.o==="roofskin"),p=AXO.model.parts.find(p=>p.k==="roof"&&p.own===AXO.spec.extra.indexOf(e)+1);return {e,p:{t:p.t,m:p.m,tint:!!p.tint,polys:p.polys.length},z:AXO.model.bounds.max[2],hidden:AXO.spec.hide}})()');
  assert.equal(first.e.p.mode,"hip");assert.equal(first.e.p.pitch,40);assert.equal(first.p.t,"mesh");assert.equal(first.p.m,"rooftile");assert.equal(first.p.tint,false,"selected material renders in its own colour, not palette tinta");assert.ok(first.p.polys>=12);assert.ok(!(first.hidden||[]).includes("roofs"));assert.equal(await ev('JSON.stringify(AXO.spec.extra.filter(e=>e.o==="wall"))'),walls,'source walls unchanged');
  await ev('AXO.ed.see("section");true');await until('AXO.stage.u.side.value.toArray().some(Number.isFinite)');await ev('AXO.ed.see("model");AXO.ed.choose([AXO.spec.extra.findIndex(e=>e.o==="roofskin")+1]);true');
  await ev('AXO.tell("cubierta 3d");true');await until('document.querySelector("#roof3d-dialog[open]")');assert.equal(await ev('document.querySelector("#roof3d-source").value'),"edit");await ev('(()=>{const d=document.querySelector("#roof3d-dialog"),m=d.querySelector("#roof3d-mode");m.value="gable";m.dispatchEvent(new Event("change",{bubbles:true}));d.querySelector("#roof3d-pitch").value=60;d.querySelector("#roof3d-pitch").dispatchEvent(new Event("input",{bubbles:true}));d.querySelector("#roof3d-apply").click();return true})()');await until('AXO.spec.extra.some(e=>e.o==="roofskin"&&e.p.mode==="gable")');
  assert.notEqual(await ev('AXO.model.bounds.max[2]'),first.z);await ev('AXO.ed.run("undo");true');await until('AXO.spec.extra.some(e=>e.o==="roofskin"&&e.p.mode==="hip")');await ev('AXO.ed.run("redo");true');await until('AXO.spec.extra.some(e=>e.o==="roofskin"&&e.p.mode==="gable")');
  const saved=await ev('JSON.parse(localStorage.getItem("axo-last")).extra.find(e=>e.o==="roofskin")');assert.equal(saved.p.pitch,60);assert.ok(saved.pts.length===4);
  await ev('AXO.ed.clear();AXO.tell("cubierta 3d");true');await until('document.querySelector("#roof3d-dialog[open]")');await ev('(()=>{const d=document.querySelector("#roof3d-dialog"),m=d.querySelector("#roof3d-source");m.value="manual";m.dispatchEvent(new Event("change",{bubbles:true}));const p=d.querySelector("#roof3d-points");p.value="0,0\\n8,0\\n8,3\\n3,3\\n3,6\\n0,6";p.dispatchEvent(new Event("input",{bubbles:true}));return true})()');assert.equal(await ev('document.querySelector("#roof3d-apply").disabled'),false,'orthogonal L hip is now supported');await ev('document.querySelector("#roof3d-apply").click();true');await until('AXO.spec.extra.filter(e=>e.o==="roofskin").length===2');assert.ok(await ev('AXO.spec.extra.some(e=>e.o==="roofskin"&&e.pts.length===6)'));await ev('AXO.ed.clear();AXO.tell("cubierta 3d");true');await until('document.querySelector("#roof3d-dialog[open]")');await ev('(()=>{const d=document.querySelector("#roof3d-dialog"),m=d.querySelector("#roof3d-source");m.value="manual";m.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await ev('(()=>{const d=document.querySelector("#roof3d-dialog"),p=d.querySelector("#roof3d-points");p.value="20,0\\n28,0\\n29,4\\n25,7\\n20,5";p.dispatchEvent(new Event("input",{bubbles:true}));d.querySelector("#roof3d-apply").click();return true})()');await until('AXO.spec.extra.filter(e=>e.o==="roofskin").length===3');assert.ok(await ev('AXO.spec.extra.some(e=>e.o==="roofskin"&&e.pts.length===5)'));
  const dx=await ev('(async()=>{const P=await import("/axo/plan.mjs"),M=await import("/axo/model.mjs"),C=await import("/axo/colors.mjs");return P.toDXF(AXO.model,"3d",{layerOf:C.layerOf,solids:M.solids,faces:M.faces,names:{}})})()');assert.match(dx,/3DFACE/);assert.match(dx,/ROOFS/);

  // Dimensioned native rectangle on an explicit upper floor, no manual XY polygon required.
  await ev('AXO.put({type:"blank",ground:"none",levels:[{n:"PB",z:0},{n:"PA",z:3.2}],extra:[{o:"wall",x:0,y:0,z:0,p:{w:4,h:2.7,t:.2}}]});AXO.ed.clear();AXO.tell("cubierta a una agua");true');await until('document.querySelector("#roof3d-dialog[open]")');
  assert.equal(await ev('document.querySelector("#roof3d-mode").value'),"shed");assert.equal(await ev('document.querySelector("#roof3d-source").value'),"rect");
  const originalWall=await ev('JSON.stringify(AXO.spec.extra[0])');
  await ev('(()=>{const d=document.querySelector("#roof3d-dialog"),f=(id,v)=>{const n=d.querySelector("#roof3d-"+id);n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}));n.dispatchEvent(new Event("change",{bubbles:true}))};f("width",8);f("depth",5);f("angle",30);f("center-x",20);f("center-y",10);f("level","1");f("pitch",40);f("eave",.2);f("thick",.15);f("material","metal");d.querySelector("#roof3d-across").click();return true})()');
  assert.equal(await ev('+document.querySelector("#roof3d-direction").value'),120);
  assert.match(await ev('document.querySelector("#roof3d-status").textContent'),/Superficie inclinada.*Volumen de cubierta/);
  await ev('document.querySelector("#roof3d-apply").click();true');await until('AXO.spec.extra?.some(e=>e.o==="roofskin"&&e.p.mode==="shed")');
  const native=await ev('(async()=>{const e=AXO.spec.extra.find(e=>e.o==="roofskin"),M=await import("/axo/model.mjs"),F=await import("/axo/roof-family.mjs"),G=await import("/axo/roof-geometry.mjs"),C=await import("/axo/caps.mjs"),p=AXO.model.parts.find(p=>p.k==="roof"),r=G.roofSkin(e.pts,e.p),q=F.roofQuantities(r,e.p.thick);return {e,frame:F.roofRectFrame(e.pts),q,cap:C.loops(p,[1,0,0],20).length,ifc:M.toCAD(AXO.model).records.filter(e=>e.ifcClass==="roof").length}})()');
  assert.equal(native.e.z,3.2);assert.equal(native.e.f,1);assert.equal(native.e.mt,"metal");assert.ok(Math.abs(native.e.x-20)<1e-8&&Math.abs(native.e.y-10)<1e-8);assert.ok(Math.abs(native.frame.w-8)<1e-8&&Math.abs(native.frame.d-5)<1e-8);assert.ok(native.q.surface>native.q.projection&&native.cap===1&&native.ifc===1);
  assert.equal(await ev('JSON.stringify(AXO.spec.extra[0])'),originalWall);
  await ev('AXO.ed.choose([2]);AXO.tell("cubierta dos aguas");true');await until('document.querySelector("#roof3d-dialog[open]")');
  assert.equal(await ev('document.querySelector("#roof3d-mode").value'),"gable");assert.equal(await ev('document.querySelector("#roof3d-source").value'),"edit");
  await ev('(()=>{const n=document.querySelector("#roof3d-width");n.value=.02;n.dispatchEvent(new Event("input",{bubbles:true}));return true})()');assert.equal(await ev('document.querySelector("#roof3d-apply").disabled'),true);
  await ev('(()=>{const d=document.querySelector("#roof3d-dialog"),f=(id,v)=>{const n=d.querySelector("#roof3d-"+id);n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}))};f("width",10);f("depth",6);f("angle",45);d.querySelector("#roof3d-across").click();d.querySelector("#roof3d-apply").click();return true})()');
  await until('AXO.spec.extra?.some(e=>e.o==="roofskin"&&e.p.mode==="gable")');
  const edited=await ev('(async()=>{const e=AXO.spec.extra[1],F=await import("/axo/roof-family.mjs"),G=await import("/axo/roof-geometry.mjs");return {e,frame:F.roofRectFrame(e.pts),cells:G.roofSkin(e.pts,e.p).cells.length}})()');
  assert.ok(Math.abs(edited.frame.w-10)<1e-8&&Math.abs(edited.frame.d-6)<1e-8);assert.ok(edited.cells===2);assert.equal(edited.e.z,native.e.z);assert.equal(edited.e.f,native.e.f);assert.equal(edited.e.x,native.e.x);assert.equal(edited.e.y,native.e.y);
  await ev('AXO.ed.run("undo");true');await until('AXO.spec.extra[1]?.p.mode==="shed"');assert.equal(await ev('JSON.stringify(AXO.spec.extra[0])'),originalWall);assert.equal(await ev('JSON.stringify(AXO.spec.extra[1])'),JSON.stringify(native.e));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
