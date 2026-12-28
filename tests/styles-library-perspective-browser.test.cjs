'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles loads the selected library plan in Top view and never exports a previous selection', {timeout:240000},async t=>{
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
  const select=id=>ev('(()=>{const x=document.querySelector("#try");x.value='+JSON.stringify(id)+';x.dispatchEvent(new Event("change"));return true})()');
  const view=name=>ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==='+JSON.stringify(name)+').click();true');
  const top='Plan in perspective, from above',colour='Colour plan',open='Open house, axonometric';
  const state=()=>ev('({chosen:document.querySelector("#try").value,scene:window.STYLES_APP.scene?.box||null,last:!!window.STYLES_APP.last,area:[...document.querySelectorAll("#sheet [data-room-areas] text")].map(x=>x.textContent),title:document.querySelector("#sheet svg")?.textContent||"",img:document.querySelector("#sheet svg image")?.getAttribute("href")?.length||0,frames:[...document.querySelectorAll("iframe")].filter(x=>x.title==="Axo").length,msg:document.querySelector("#msg").textContent})');
  const ready=()=>until('window.STYLES_APP.last&&document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("ready, drawn by Axo")');
  const sync=async id=>{await select(id);await ready();const s=await state();assert.equal(s.chosen,id);assert.ok(s.img>1000);assert.equal(s.frames,1);assert.ok(s.title.includes(top));return s};
  await select('T-M-030a');await view(top);
  // Fetch/decode/raise is async: the previously selected default drawing is not exportable.
  assert.equal((await state()).last,false);
  await ready();const studio=await state();assert.ok(studio.title.includes('19.97 m²')&&studio.title.includes('3.43 m²'));assert.equal(studio.frames,1);
  const H=await sync('T-3D-H-125a');assert.ok(H.title.includes('42.14 m²'));assert.notDeepEqual(H.scene,studio.scene);
  // Replace a model while the previous iframe is actually booting.
  await select('T-1D-L-065a');await until('document.querySelector("iframe[title=Axo]")');
  // Rapid subsequent selections while Top is already active.
  await ev('(()=>{for(const id of ["T-1D-L-065a","T-2D-L-090b","T-3D-L-110a"]){const x=document.querySelector("#try");x.value=id;x.dispatchEvent(new Event("change"))}return !window.STYLES_APP.last&&!document.querySelector("#sheet svg")})()').then(x=>assert.equal(x,true));
  await ready();const L=await state();assert.equal(L.chosen,'T-3D-L-110a');assert.ok(L.title.includes('38.92 m²'));assert.ok(!L.title.includes('42.14 m²'));assert.equal(L.frames,1);assert.notDeepEqual(L.scene,H.scene);
  await view(colour);await until('window.STYLES_APP.last&&document.querySelector("#sheet svg")');assert.deepEqual((await state()).scene,L.scene);
  await view(open);await ready();assert.deepEqual((await state()).scene,L.scene);assert.ok((await state()).title.includes('Open house'));
  await view(top);await ready();assert.ok((await state()).title.includes('38.92 m²'));
  for(const id of ['T-1D-L-065a','T-2D-L-090b','T-2D-H-100a','']){const s=await sync(id);assert.ok(s.scene&&s.area.length>0);assert.notDeepEqual(s.scene,L.scene)}
  // Exercise actual library card itself and its selector label, not direct app API.
  await ev('document.querySelector("#rooms-strip [data-k=house]").click();true');await until('document.querySelector("#rooms-strip input[type=search]")&&document.querySelector("#rooms-strip article .go")');
  await ev('(()=>{const x=document.querySelector("#rooms-strip input[type=search]");x.value="T-M-030a";x.dispatchEvent(new Event("input"));return true})()');
  await until('document.querySelectorAll("#rooms-strip article .go").length===1');
  const label=await ev('document.querySelector("#rooms-strip article p").textContent');await ev('document.querySelector("#rooms-strip article .go").click();true');
  await ready();const card=await state();assert.equal(card.chosen,'catalog:T-M-030a');assert.equal(await ev('document.querySelector("#try").selectedOptions[0].textContent'),label);assert.ok(card.title.includes('19.97 m²'));assert.equal(card.frames,1);
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/axo.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
