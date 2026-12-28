'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles chooses whole dwelling by default and any measured room without replacing the drawing', {timeout:180000},async t=>{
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
  const scope=()=>ev('({value:document.querySelector("#styles-room-scope").value,label:document.querySelector("#styles-room-scope").selectedOptions[0].textContent,options:[...document.querySelector("#styles-room-scope").options].map(x=>x.textContent),kind:document.querySelector("#sheet svg").dataset.roomKind,svg:document.querySelector("#sheet svg").textContent,tile:!!document.querySelector("#sheet [data-wet-rear-finish]"),count:document.querySelectorAll("#sheet [data-room-areas] text").length})');
  const pick=(name)=>ev('(()=>{const x=document.querySelector("#styles-room-scope");x.value=[...x.options].find(o=>o.textContent.includes('+JSON.stringify(name)+')).value;x.dispatchEvent(new Event("change"));return true})()');
  const section='Plan + perspective section',dual='Perspective plan + perspective section';
  await view(dual);await until('document.querySelector("#styles-room-scope")&&document.querySelector("#sheet [data-perspective-plan]")');
  const firstDual=await scope();assert.equal(firstDual.label,'Whole dwelling');assert.equal(firstDual.kind,'whole');assert.ok(firstDual.svg.includes('34.16 m²')&&firstDual.svg.includes('12.30 m²'));assert.ok(await ev('!!document.querySelector("#sheet [data-section]")'));await view(section);
  const full=await scope(),box=await ev('window.STYLES_APP.scene.box');assert.equal(full.label,'Whole dwelling');assert.equal(full.kind,'whole');assert.ok(full.count>=8);assert.ok(full.svg.includes('8.60')&&full.svg.includes('8.70'));assert.ok(full.svg.includes('34.16 m²')&&full.svg.includes('12.30 m²'));assert.equal(full.tile,false);
  assert.ok(full.options.includes('BAÑO · 4.86 m²'));assert.ok(full.options.includes('DORMITORIO PPAL. · 12.30 m²'));
  await pick('DORMITORIO PPAL.');const bed=await scope();assert.equal(bed.kind,'bed');assert.ok(bed.svg.includes('12.30 m²'));assert.equal(bed.tile,false);assert.deepEqual(await ev('window.STYLES_APP.scene.box'),box);
  await view(dual);const bed2=await scope();assert.equal(bed2.value,bed.value);assert.equal(bed2.kind,'bed');assert.ok(bed2.svg.includes('12.30 m²'));assert.ok(await ev('!!document.querySelector("#sheet [data-perspective-plan]")'));assert.equal(bed2.tile,false);
  await view('Colour plan');await view(section);assert.equal((await scope()).value,bed.value);
  await pick('ESTAR');const living=await scope();assert.equal(living.kind,'living');assert.ok(living.svg.includes('34.16 m²'));assert.equal(living.tile,false);
  await pick('BAÑO');const bath=await scope();assert.equal(bath.kind,'bath');assert.ok(bath.svg.includes('4.86 m²'));assert.equal(bath.tile,true);
  await pick('Whole dwelling');assert.equal((await scope()).kind,'whole');assert.deepEqual(await ev('window.STYLES_APP.scene.box'),box);
  await ev('document.querySelector("#rooms-strip [data-k=house]").click();true');await until('Array.from(document.querySelectorAll("#rooms-strip article p")).some(x=>x.textContent.includes("Three-bedroom apartment with terrace"))');
  await ev('Array.from(document.querySelectorAll("#rooms-strip article")).find(x=>x.querySelector("p").textContent.includes("Three-bedroom apartment with terrace")).querySelector(".go").click();true');
  await until('document.querySelector("#styles-room-scope")&&document.querySelector("#sheet svg[data-room-kind=whole]")');
  const apt=await scope();assert.equal(apt.label,'Whole dwelling');assert.ok(apt.svg.includes('59.72 m²')&&apt.svg.includes('24.05 m²'));assert.ok(apt.options.length>=8);assert.equal(apt.tile,false);
  assert.deepEqual(await ev('document.querySelector("#try").selectedOptions[0].textContent'),"Three-bedroom apartment with terrace · 8.60 × 17.60 m");
  await pick('Dormitorio');assert.equal((await scope()).kind,'bed');assert.equal((await scope()).tile,false);
  await pick('Whole dwelling');await view(dual);assert.equal((await scope()).kind,'whole');
  // Purpose-built standalone bathroom and kitchen still choose the intended room.
  const choose=id=>ev('(()=>{const x=document.querySelector("#try");x.value='+JSON.stringify(id)+';x.dispatchEvent(new Event("change"));return true})()');
  for(const [id,kind] of [['amb-bano-09','bath'],['amb-cocina-09','kitchen']]){await choose(id);await until('document.querySelector("#styles-room-scope")&&document.querySelector("#sheet svg[data-room-kind='+kind+']")');assert.equal((await scope()).kind,kind)}
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/interior.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
