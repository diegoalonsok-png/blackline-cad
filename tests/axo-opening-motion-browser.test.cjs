'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO actual selected window and door palette opening motion, fixed and linked instance, undo and reload', {timeout:240000},async t=>{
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
 await ev(`AXO.put({type:'blank',ground:'none',extra:[{o:'wall',p:{w:10,h:3,t:.2}},{o:'door',x:-3,p:{w:.9,h:2.1,hg:'left',sg:'in',st:'panel'}},{o:'window',x:0,p:{w:1.4,h:1.2,sill:.8,st:'sliding'}},{o:'window',x:3,p:{w:1.2,h:1.2,sill:.8,st:'fixed'}}]});AXO.ed.see('plan');document.querySelector('.bim-palette button[title="Cerrar"]')?.click();true`);
 await until('AXO.stage.el>89.8&&!AXO.stage.persp');
 const mouse=async(type,p)=>call('Input.dispatchMouseEvent',{type,x:p[0],y:p[1],button:'left',clickCount:1});
 const select=async(x,z)=>{const p=await ev('AXO.stage.screen('+x+',0,'+z+')');await mouse('mousePressed',p);await mouse('mouseReleased',p)};
 const click=async sel=>{const q=await ev('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');if(!e)return null;e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {p:[r.left+r.width/2,r.top+r.height/2],hit:e===document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)||e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}})()');assert.ok(q?.hit,sel);await mouse('mousePressed',q.p);await mouse('mouseReleased',q.p)};
 const geometry=async id=>ev('(async()=>{const M=await import("/axo/model.mjs"),parts=M.solids(AXO.model.parts).filter(p=>p.own==='+id+'),P=[];for(const p of parts)M.faces(p,v=>P.push(v));return {P,moving:parts.filter(p=>p.openingMoving).length}})()');
 const host=()=>ev('AXO.model.parts.find(w=>w.t==="wall").openings.map(({openFraction,...o})=>o)');
 const oldHost=await host(),before=await geometry(3),fixed=await geometry(4),doorClosed=await geometry(2),oldP=await ev('JSON.stringify(AXO.spec.extra.map(e=>e.p))');
 await select(0,.9);await until('AXO.ed.sel[0]===3&&document.querySelector("#opening-motion-toggle")');
 // Link the actual selected window, instance motion remains independent of type parameters.
 await ev('document.querySelector(\'#edit input[aria-label="Nombre del tipo"]\').value="V-Abrir";true');await ev('([...document.querySelectorAll("#edit button")].find(b=>b.textContent==="Crear tipo y vincular")).click();true');await until('AXO.spec.extra[2].typeId&&document.querySelector("#opening-motion-toggle")');
 const linked=await ev('JSON.stringify(AXO.spec.familyTypes)');
 await click('#opening-motion-toggle');await until('AXO.spec.extra[2].openFraction===1');const open=await geometry(3);assert.ok(open.moving>0);assert.notDeepEqual(open.P,before.P);assert.deepEqual(await host(),oldHost);assert.deepEqual(await geometry(4),fixed);assert.deepEqual(await geometry(2),doorClosed);assert.equal(await ev('JSON.stringify(AXO.spec.familyTypes)'),linked);
 await ev('(()=>{const x=document.querySelector("#opening-motion-range");x.value="35";x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('AXO.spec.extra[2].openFraction===.35');const partly=await geometry(3);assert.notDeepEqual(partly.P,open.P);
 await ev('AXO.ed.run("deshacer");true');await until('AXO.spec.extra[2].openFraction===1');assert.deepEqual(await geometry(3),open);
 await click('#opening-motion-toggle');await until('!AXO.spec.extra[2].openFraction');assert.deepEqual(await geometry(3),before);
 await select(-3,.5);await until('AXO.ed.sel[0]===2&&document.querySelector("#opening-motion-toggle")');await click('#opening-motion-toggle');await until('AXO.spec.extra[1].openFraction===1');const doorOpen=await geometry(2);assert.ok(doorOpen.moving>0);assert.notDeepEqual(doorOpen.P,doorClosed.P);assert.deepEqual(await host(),oldHost);assert.deepEqual(await geometry(3),before);
 await ev('(()=>{const x=document.querySelector("#opening-motion-range");x.value="45";x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('AXO.spec.extra[1].openFraction===.5');const halfDoor=await geometry(2);assert.notDeepEqual(halfDoor.P,doorOpen.P);
 await select(3,1);await until('AXO.ed.sel[0]===4&&document.querySelector("#opening-motion-unavailable")');assert.equal(await ev('!!document.querySelector("#opening-motion-toggle")'),false);
 const saved=await ev('JSON.parse(JSON.stringify(AXO.spec))');await ev('AXO.put('+JSON.stringify(saved)+');true');await until('AXO.spec.extra[1].openFraction===.5');assert.deepEqual(await geometry(2),halfDoor);assert.deepEqual(await host(),oldHost);assert.deepEqual(await geometry(4),fixed);assert.equal(await ev('JSON.stringify(AXO.spec.extra.map(e=>e.p))'),oldP);
 console.log('Actual AXO selected palette opening geometry',JSON.stringify({windowMoving:open.moving,doorMoving:doorOpen.moving,doorFraction:.5,linkedInstance:true,undo:true,reload:true,hostUnchanged:true,fixedUnchanged:true}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
