'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: house views preserve original orientation, patio outline, section marks and source floor selection', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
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
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});

  await call('Page.navigate',{url:base+'/styles/?lang=en'});
  await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
  const view=name=>ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==='+JSON.stringify(name)+').click();true');
  const choose=id=>ev('(()=>{const x=document.querySelector("#try");x.value='+JSON.stringify(id)+';x.dispatchEvent(new Event("change"));return true})()');
  const sel=(id,v)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(v))+';x.dispatchEvent(new Event("change"));return true})()');
  const dual='Perspective plan + perspective section',section='Plan + perspective section',top='Plan in perspective, from above';
  // Actual L-shaped house with patio: no bounding-box floor and arrows independent of dimensions.
  await choose('T-2D-L-090b');await until('window.STYLES_APP.last&&document.querySelector("#sheet svg")');
  const before=await ev('window.STYLES_APP.scene.box');await view(dual);
  assert.equal(await ev('document.querySelector("#styles-room-scope").selectedOptions[0].textContent'),'Whole dwelling');
  assert.equal(await ev('document.querySelectorAll("#axo3 select")[1].value'),'0','whole dwelling keeps source orientation');
  assert.deepEqual(await ev('window.STYLES_APP.scene.box'),before);
  assert.ok(await ev('document.querySelector("#realOverheadFloor path").getAttribute("d").split("L").length>6'));
  assert.ok(await ev('!!document.querySelector("#sheet [data-real-floor=overhead][mask]")&&!!document.querySelector("#sheet [data-real-floor=section][mask]")'));
  assert.ok(await ev('!!document.querySelector("#sheet [data-section-mark]")'));
  const upperGeom=await ev('[...document.querySelectorAll("#sheet [data-overhead-solids] polygon")].map(p=>p.getAttribute("points")).join(";")'),oldMark=await ev('document.querySelector("#sheet [data-section-mark] path").getAttribute("d")');
  await ev('(()=>{const x=document.querySelectorAll("#axo3 select")[1];x.value="1";x.dispatchEvent(new Event("change"));return true})()');
  assert.equal(await ev('[...document.querySelectorAll("#sheet [data-overhead-solids] polygon")].map(p=>p.getAttribute("points")).join(";")'),upperGeom,'cut side never rotates source plan');
  assert.notEqual(await ev('document.querySelector("#sheet [data-section-mark] path").getAttribute("d")'),oldMark,'cut line moves with actual side');
  await ev('(()=>{const x=document.querySelectorAll("#axo3 select")[1];x.value="0";x.dispatchEvent(new Event("change"));return true})()');
  await ev('document.querySelector("#styles-dimensions").click();true');assert.ok(await ev('!!document.querySelector("#sheet [data-section-mark]")'));await ev('document.querySelector("#styles-dimensions").click();true');
  await sel('styles-room-scope',await ev('document.querySelector("#styles-room-scope").value'));
  await view(section);assert.ok(await ev('!!document.querySelector("#sheet [data-real-floor=orthogonal][mask]")'));
  assert.ok(await ev('!!document.querySelector("#sheet [data-section-mark]")'));
  // Exact user's House first card: two sheets may not be interpreted as a single long house.
  await view('Colour plan');await ev('document.querySelector("#rooms-strip [data-k=house]").click();true');await until('Array.from(document.querySelectorAll("#rooms-strip article p")).some(x=>x.textContent.includes("Two-storey house with double carport"))');
  await ev('Array.from(document.querySelectorAll("#rooms-strip article")).find(x=>x.querySelector("p").textContent.includes("Two-storey house with double carport")).querySelector(".go").click();true');
  await until('window.STYLES_APP.last&&window.STYLES_APP.scene?.levels?.length===2');
  const full=await ev('window.STYLES_APP.scene.box');assert.ok(full[2]-full[0]>25);await view(section);
  await until('document.querySelector("#styles-level")&&document.querySelector("#sheet svg[data-level-rank]")');
  const state=()=>ev('({level:document.querySelector("#styles-level").selectedOptions[0].textContent,rank:document.querySelector("#sheet svg")?.dataset.levelRank,text:document.querySelector("#sheet svg")?.textContent})');
  const ground=await state();assert.equal(ground.rank,'0');assert.ok(ground.level.includes('Ground floor'));assert.ok(ground.text.includes('61.83 m²'));assert.ok(!ground.text.includes('27.39 m²'));assert.ok(!ground.text.includes('26.40'));
  await view(top);await until('window.STYLES_APP.last&&document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("ready, drawn by Axo")');
  let t0=await state();assert.ok(t0.level.includes('Ground floor'));assert.ok(t0.text.includes('61.83 m²'));assert.ok(!t0.text.includes('27.38 m²'));
  await sel('styles-level',1);await until('window.STYLES_APP.last&&document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("ready, drawn by Axo")');
  let t1=await state();assert.ok(t1.level.includes('Upper floor'));assert.ok(!t1.text.includes('61.83 m²'));assert.ok(t1.text.includes('27.39 m²')||t1.text.includes('27.38 m²'));
  await view(dual);const upper=await state();assert.equal(upper.rank,'1');assert.ok(upper.text.includes('27.39 m²'));assert.ok(!upper.text.includes('61.83 m²'));assert.ok(!upper.text.includes('26.40'));
  await view('Colour plan');assert.deepEqual(await ev('window.STYLES_APP.scene.box'),full);assert.ok(await ev('document.querySelector("#sheet svg").textContent.includes("61.83 m²")&&document.querySelector("#sheet svg").textContent.includes("27.39 m²")'));
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/interior.mjs')||s.includes('level-view.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
