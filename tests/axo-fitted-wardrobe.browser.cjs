'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO furnished wardrobe fits protected wall and Capataz flags existing overlap', {timeout:240000},async t=>{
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
  const fixture=await ev(`(async()=>{const wall=(x,y,w,r=0,op=[])=>({o:'wall',x,y,z:0,r,p:{w,h:2.7,t:.2},op}),raw={type:'blank',ground:'none',roomLabels:[{x:0,y:0,z:0,s:'Dormitorio'}],extra:[wall(0,-2.1,4.4,0,[{at:-1.2,w:.8,h:2.1,sill:0,door:true}]),wall(0,2.1,4.4),wall(-2.1,0,4.4,90),wall(2.1,0,4.4,90)]};window.__wardrobeFixture=raw;AXO.put(raw);const {readHouse}=await import('/axo/ficha.mjs'),{setRoomOverride}=await import('/axo/room-use.mjs'),level=readHouse(AXO.model,AXO.spec).levels[0],r=level.rooms[0];AXO.put({...AXO.spec,roomOverrides:setRoomOverride([],r,level.z,{en:'Bedroom',es:'Dormitorio'})});return true})()`);
  assert.ok(fixture);assert.ok(await ev('AXO.spec.roomOverrides?.[0]?.en==="Bedroom"'));assert.ok(await ev('AXO.furnish()'));console.log('Actual furnishing result',await ev('JSON.stringify({pieces:AXO.spec.extra.map(q=>q.o),say:document.querySelector("#say").textContent,override:AXO.spec.roomOverrides})'));await until('AXO.spec.extra.some(q=>q.o==="wardrobe")');const proof=await ev(`(async()=>{const {levelsOf}=await import('/axo/sheets.mjs'),L=levelsOf(AXO.model,AXO.spec)[0],items=L.items.filter(q=>/Wardrobe/i.test(q.name)),{wardrobeReview}=await import('/axo/fitted-wardrobe.mjs?v=1');return {items,report:wardrobeReview(L),walls:AXO.model.parts.filter(p=>p.t==='wall').length,bed:AXO.spec.extra.some(q=>q.o==='bed')}})()`);assert.ok(proof.items.length&&proof.walls&&proof.bed);assert.ok(!proof.report.some(q=>q.level==='error'));console.log('Actual AXO furnished closet',JSON.stringify(proof));
  const bad=await ev(`(async()=>{const r=structuredClone(__wardrobeFixture);r.roomLabels[0].s='Estar';r.extra.push({o:'wardrobe',x:0,y:1.5,z:0,r:0,p:{w:2,d:.6}},{o:'sofa',x:.3,y:1.2,z:0,r:0,p:{w:1.8,d:.9}});AXO.put(r);const {readHouse}=await import('/axo/ficha.mjs'),{setRoomOverride}=await import('/axo/room-use.mjs'),level=readHouse(AXO.model,AXO.spec).levels[0],room=level.rooms[0];AXO.put({...AXO.spec,roomOverrides:setRoomOverride([],room,level.z,{en:'Living',es:'Estar'})});return JSON.stringify(AXO.spec.extra)})()`);
  await ev('document.querySelector("#foreman").click();true');await until('document.querySelector("dialog.fmn[open]")?.textContent.includes("Placard y sofá/sillón se superponen")');const messages=await ev('document.querySelector("dialog.fmn[open]").textContent');assert.match(messages,/Placard en estar o circulación/);assert.equal(await ev('JSON.stringify(AXO.spec.extra)'),bad);
  await ev('[...document.querySelectorAll("dialog.fmn button")].find(b=>b.textContent==="Cancelar").click();true');await until('!document.querySelector("dialog.fmn[open]")');assert.equal(await ev('JSON.stringify(AXO.spec.extra)'),bad);assert.ok(await ev('AXO.furnish()'));assert.equal(await ev('JSON.stringify(AXO.spec.extra)'),bad);console.log('Actual Capataz manual fixture warning, no movement or deletion');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
