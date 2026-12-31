'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO multi-sheet Remove and Delete preserve model and other viewports', {timeout:120000},async t=>{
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/styles/?lang=es'});await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
  await ev('document.querySelector("#multi-sheet").click()');const D='document.querySelector("#styles-sheet-frame").contentDocument';
  await until('document.querySelector("#styles-sheet-frame")&&'+D+'.querySelector("#sheets[open]")?.sheet?.()?.views.length>8');

  // Cross-page operations deliberately require a user-selected multi-sheet set.
  await ev(D+'.defaultView.AXO.sheet({handoffPreset:true,embeddedHouseData:true,initialData:true,sheetSet:"standard"},{open:true}).then(q=>q?.k)');
  await until(D+'.querySelector("#sheets[open]")?.pages?.()?.length>=2');
  const state=()=>ev('(()=>{const d='+D+',s=d.querySelector("#sheets"),a=d.defaultView.AXO;return {ids:[...s.querySelectorAll("[data-vp]")].map(e=>e.dataset.vp),source:JSON.stringify(a.spec),geometry:JSON.stringify(a.model.parts),pages:s.pages?.()?.length||1}})()');
  const initial=await state();assert.ok(initial.pages>=2);assert.ok(initial.ids.length>=3);console.log('Initial viewport IDs',initial.ids);
  const select=async id=>{const point=await ev('(()=>{const d='+D+',s=d.querySelector("#sheets"),e=[...s.querySelectorAll("[data-vp]")].find(e=>e.dataset.vp==='+JSON.stringify(id)+');e.scrollIntoView({block:"center",inline:"center"});const r=e.getBoundingClientRect(),f=document.querySelector("#styles-sheet-frame").getBoundingClientRect();for(const a of [.2,.5,.8])for(const b of [.2,.5,.8]){const x=r.left+r.width*a,y=r.top+r.height*b;if(d.elementFromPoint(x,y)===e)return {x:f.left+x,y:f.top+y}}throw Error("viewport not reachable "+e.dataset.vp)})()');
   await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});await until(D+'.querySelector("#sheets [data-vp][stroke=\\\"#1f6fd6\\\"]")?.dataset.vp==='+JSON.stringify(id))};
  const key=async k=>{await call('Input.dispatchKeyEvent',{type:'keyDown',key:k,code:k,windowsVirtualKeyCode:k==='Delete'?46:8});await call('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k,windowsVirtualKeyCode:k==='Delete'?46:8})};
  const id=initial.ids.find(x=>x.startsWith('axon'))||initial.ids.find(x=>/^plan|^long|^cross|^front/.test(x));assert.ok(id);
  await select(id);const input=await ev('(()=>{const d='+D+',i=d.querySelector("#sheets [data-viewport-title]");if(!i)return false;i.value="abc";i.focus();i.setSelectionRange(1,1);return true})()');assert.equal(input,true);await key('Delete');
  assert.equal(await ev(D+'.querySelector("#sheets [data-viewport-title]").value'),'ac');assert.ok((await state()).ids.includes(id),'typing delete must not remove viewport');
  // Blur the title input without changing the source model; reselect on the sheet.
  await ev(D+'.activeElement.blur()');await select(id);await key('Delete');await until('!'+D+'.querySelector("#sheets [data-vp=\\\"'+id+'\\\"]")');
  const after=await state();assert.deepEqual(after.ids.slice().sort(),initial.ids.filter(x=>x!==id).slice().sort());assert.equal(after.source,initial.source);assert.equal(after.geometry,initial.geometry);
  const second=after.ids.find(x=>/^plan|^long|^cross|^front|^axon/.test(x));assert.ok(second);await select(second);
  const rm=await ev('(()=>{const d='+D+',b=[...d.querySelectorAll("#sheets button")].find(e=>e.textContent==="Quitar"&&e.title.includes("viewport"));if(!b)throw Error("No remove button");b.scrollIntoView({block:"center"});const r=b.getBoundingClientRect(),f=document.querySelector("#styles-sheet-frame").getBoundingClientRect();if(d.elementFromPoint(r.left+r.width/2,r.top+r.height/2)!==b)throw Error("Remove not reachable");return {x:f.left+r.left+r.width/2,y:f.top+r.top+r.height/2}})()');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...rm});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...rm});await until('!'+D+'.querySelector("#sheets [data-vp=\\\"'+second+'\\\"]")');
  const done=await state();assert.deepEqual(done.ids.slice().sort(),after.ids.filter(x=>x!==second).slice().sort());assert.equal(done.source,initial.source);assert.equal(done.geometry,initial.geometry);assert.equal(done.pages,initial.pages);
  // The selected original viewport stays removed when switching pages and returning.
  await ev('(()=>{const d='+D+',bs=d.querySelectorAll("#sheets .vpPages button");bs[1]?.click();bs[0]?.click();return true})()');const back=await state();assert.equal(back.ids.includes(id),false);assert.equal(back.ids.includes(second),false);assert.equal(back.source,initial.source);
  console.log('Removed selected viewports without source changes',{id,second,before:initial.ids.length,after:done.ids.length,pages:done.pages});
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
