'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Search existing brush changes full cover profiles on desktop and mobile without altering search', {timeout:180000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'search-covers-'));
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
  await call('Page.navigate',{url:base+'/search/?lang=es'});
  await until('document.querySelectorAll("#coverGallery [data-cover]").length>=28');
  assert.equal(await ev('document.querySelectorAll("#paint").length'),1);assert.equal(await ev('document.documentElement.dataset.searchCover||""'),'');assert.match(await ev('document.querySelector(".hero h1").textContent'),/Blackline Search/);
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const select=id=>ev('document.querySelector("#coverGallery [data-cover="+JSON.stringify('+JSON.stringify(id)+')+"]").click();true');
  const get=()=>ev('({cover:document.documentElement.dataset.searchCover||"",bg:getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),font:getComputedStyle(document.body).fontFamily,part:getComputedStyle(document.querySelector(".hero h1 b")).display,wall:getComputedStyle(document.body).backgroundImage,q:document.querySelector("#q").value})');
  await ev('document.querySelector("#q").value="Consulta conservada";true');await click('paint');assert.equal(await ev('document.querySelector("#palette").hidden'),false);
  await select('blueprint');const blue=await get();assert.equal(blue.cover,'blueprint');assert.match(blue.font,/mono/i);assert.equal(blue.part,'block');assert.match(blue.wall,/blueprint\.webp/);assert.equal(blue.q,'Consulta conservada');assert.equal(await ev('document.querySelector("#coverGallery [data-cover=blueprint]").getAttribute("aria-pressed")'),'true');
  await ev('(()=>{const x=document.querySelector("#color");x.value="#233044";x.dispatchEvent(new Event("input"));return true})()');const custom=await get();assert.equal(custom.cover,'blueprint');assert.equal(custom.bg,'#233044');assert.match(custom.wall,/blueprint\.webp/);
  await select('bauhaus');const bau=await get();assert.equal(bau.cover,'bauhaus');assert.notEqual(bau.bg,blue.bg);assert.match(bau.wall,/bauhaus\.webp/);assert.equal(bau.q,'Consulta conservada');
  // Existing own-photo controls retain the local photo when a cover is selected.
  await ev('(()=>{const c=document.createElement("canvas");c.width=64;c.height=48;const g=c.getContext("2d");g.fillStyle="#bc8e46";g.fillRect(0,0,64,48);return new Promise(r=>c.toBlob(blob=>{const dt=new DataTransfer();dt.items.add(new File([blob],"fixture.jpg",{type:"image/jpeg"}));const x=document.querySelector("#pictureFile");x.files=dt.files;x.dispatchEvent(new Event("change"));r(true)},"image/jpeg"))})()');
  await until('document.body.classList.contains("with-picture")');await select('board');assert.equal(await ev('document.body.classList.contains("with-picture")'),false);assert.equal(await ev('document.querySelector("#useSavedPicture").hidden'),false);assert.equal(await ev('!!JSON.parse(localStorage.getItem("blackline-search-look")).src'),true);await click('useSavedPicture');assert.equal(await ev('document.body.classList.contains("with-picture")'),true);await select('bauhaus');
  await click('closePalette');await call('Page.reload',{ignoreCache:true});await until('document.documentElement.dataset.searchCover==="bauhaus"&&document.querySelector("#coverGallery [data-cover=bauhaus]")');assert.match((await get()).wall,/bauhaus\.webp/);
  await click('paint');assert.equal(await ev('document.querySelector("#coverGallery [data-cover=bauhaus]").getAttribute("aria-pressed")'),'true');await click('lang');await until('document.documentElement.lang==="en"');assert.equal(await ev('document.querySelector("#coverGallery [data-cover=board]").getAttribute("aria-label")'),'Drafting table');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});if(await ev('document.querySelector("#palette").hidden'))await click('paint');
  assert.equal(await ev('(()=>{const r=document.querySelector("#palette").getBoundingClientRect();return r.left>=0&&r.right<=391&&document.documentElement.scrollWidth<=391})()'),true);
  await select('board');const board=await get();assert.equal(board.cover,'board');assert.match(board.font,/Georgia|serif/i);assert.match(board.wall,/board\.webp/);
  await click('closePalette');await click('privateToggle');await ev('document.querySelector("#q").value="Vitruvius";document.querySelector("#form").requestSubmit();true');await until('document.querySelector("#results").textContent.toLowerCase().includes("vitruv")');const results=await ev('document.querySelector("#results").textContent');await click('paint');await select('terminal');assert.equal(await ev('document.querySelector("#results").textContent'),results);assert.equal((await get()).q,'Vitruvius');
  await click('resetColor');assert.equal((await get()).cover,'');assert.equal(await ev('document.body.classList.contains("with-picture")||document.body.classList.contains("with-search-cover-picture")'),false);assert.equal(await ev('localStorage.getItem("blackline-search-look")'),null);
  assert.deepEqual(errors.filter(s=>/search\/search\.js|cover-themes\.mjs/i.test(s)),[]);
  console.log('Search brush: desktop and 390px mobile profiles, language, saved cover and photo, color controls, local search and reset preserved.');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
