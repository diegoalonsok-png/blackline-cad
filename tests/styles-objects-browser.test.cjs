'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles layer/object panel hides and replaces furniture directly in the same sheet', {timeout:240000},async t=>{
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
  const top='Plan in perspective, from above',colour='Colour plan',section='Perspective plan + perspective section';
  const state=()=>ev('({rows:STYLES_APP.objectRows,original:STYLES_APP.scene.raised.things.map(x=>x.o),presented:STYLES_APP.presentedScene.raised.things.map(x=>x.o),sheet:STYLES_APP.last?.svg||"",items:STYLES_APP.presentedScene.items.length,sourceItems:STYLES_APP.scene.items.length,wallLength:STYLES_APP.presentedScene.pieces.length})');
  const ready=()=>until('window.STYLES_APP.last&&document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("ready, drawn by Axo")');
  await ev('document.querySelector("#objects-panel").open=true;true');
  const first=await state(),row=first.rows.find(r=>r.kind==='sofa'&&r.replaceable)||first.rows.find(r=>r.replaceable);assert.ok(row,'recognised replaceable object');assert.ok(first.rows.length>3);
  const id=JSON.stringify(row.id);
  const click=on=>ev('(()=>{const b=document.querySelector("[data-object="+JSON.stringify('+id+')+"]");b.closest("details").open=true;if(b.checked!=='+String(on)+')b.click();return b.checked})()');
  await click(false);const hidden=await state();assert.equal(hidden.rows.find(r=>r.id===row.id).visible,false);assert.ok(hidden.presented.length<first.presented.length);assert.equal(hidden.wallLength,first.wallLength);assert.notEqual(hidden.sheet,first.sheet);
  await click(true);const restored=await state();assert.deepEqual(restored.presented,first.presented);assert.equal(restored.items,first.items);
  await view(top);await ready();const originalTop=await state();
  await click(false);await ready();const hiddenTop=await state();assert.notEqual(hiddenTop.sheet,originalTop.sheet);assert.equal(hiddenTop.rows.find(r=>r.id===row.id).visible,false);
  await click(true);await ready();
  await view(colour);await until('STYLES_APP.last&&document.querySelector("#sheet svg")');
  const change=async(type)=>{await ev('(()=>{const b=document.querySelector("[data-replace-object="+JSON.stringify('+id+')+"]");b.closest("details").open=true;b.click();const e=document.querySelector(".objects-editor select");e.value='+JSON.stringify(type)+';e.parentElement.querySelector("button").click();return true})()');await until('STYLES_APP.objectRows.some(r=>r.id==='+id+'&&r.replacement?.type==='+JSON.stringify(type)+')&&STYLES_APP.last')};
  await change('tub');const tub=await state();assert.ok(tub.presented.includes('tub'));assert.notDeepEqual(tub.presented,tub.original);assert.deepEqual(tub.original,first.original);
  await view(section);await until('STYLES_APP.last&&document.querySelector("#sheet [data-perspective-plan]")');const tubSection=await state();assert.ok(tubSection.sheet.includes('data-section'));
  await view(top);await ready();const tubTop=await state();assert.notEqual(tubTop.sheet,originalTop.sheet);
  await view(colour);await until('STYLES_APP.last');await change('bidet');const bidet=await state();assert.ok(bidet.presented.includes('bidet'));assert.notEqual(bidet.sheet,tub.sheet);
  await ev('document.querySelector(".objects-reset").click();true');await until('STYLES_APP.last');const reset=await state();assert.deepEqual(reset.presented,first.presented);assert.equal(reset.items,first.items);assert.ok(reset.rows.every(r=>r.visible&&!r.replacement));
  await ev('(()=>{const x=document.querySelector("#try");x.value="T-M-030a";x.dispatchEvent(new Event("change"));return true})()');
  await until('STYLES_APP.last&&STYLES_APP.scene.rooms.length===2');const nextPlan=await state();assert.ok(nextPlan.rows.every(r=>r.visible&&!r.replacement));assert.notDeepEqual(nextPlan.original,first.original);
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/objects.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});