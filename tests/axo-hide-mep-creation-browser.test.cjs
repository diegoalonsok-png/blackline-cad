'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: unreleased MEP creation UI hidden in normal and expanded stock plan inspectors', {timeout:420000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  const imported=await ev('(async()=>{const p="/assets/ambientes/v1/amb-casa-2p-01.dxf",a=await import("/assets/stock-layers.mjs"),f=new File([a.stockDXF(await (await fetch(p)).text(),p)],"house.dxf");return AXO.bring(f)})()');assert(imported);await until('AXO.model.parts.some(p=>p.t==="wall")');
  const source=await ev('JSON.stringify({spec:AXO.spec,parts:AXO.model.parts})');await ev('document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()||document.querySelector("dialog.foreman[open] [data-do=go]")');
  if(await ev('!!document.querySelector("dialog.foreman[open] [data-do=go]")')){await ev('document.querySelector("dialog.foreman[open] [data-do=go]").click();true');console.log("Foreman: draw current source without corrections")}
  await until('document.querySelector("#sheets[open]")?.sheet?.()');
  const noCreation=()=>ev('(()=>{const d=document.querySelector("#sheets"),bad=d.querySelectorAll("[data-mep-group],[data-mep-scale],[data-mep-create],[data-mep-template],[data-mep-template-no-z]");return {count:bad.length,labels:[...d.querySelectorAll(".vpCard label,.vpCard button")].map(x=>x.textContent.trim())}})()');
  const check=async()=>{const a=await noCreation();assert.equal(a.count,0);assert(!a.labels.some(x=>/^(?:Lámina de instalaciones|Installation sheet|Copiar a lámina de instalaciones|Copy to installation sheet|Crear juego · plantas y dos cortes|Create installation set)/.test(x)));console.log('VIEWPORT CREATION ABSENCE',JSON.stringify(a))};
  const ids=()=>ev('[...document.querySelectorAll("#sheets [data-vp]")].map(x=>x.dataset.vp)');
  const id=(await ids()).find(x=>x==='plan0')||(await ids()).find(x=>x.startsWith('plan'));assert(id);
  const select=async id=>{const point=await ev('(()=>{const e=[...document.querySelectorAll("#sheets [data-vp]")].find(x=>x.dataset.vp==='+JSON.stringify(id)+');e.scrollIntoView({block:"center",inline:"center"});const r=e.getBoundingClientRect();for(const a of [.2,.34,.66,.8,.12,.88,.5])for(const b of [.2,.34,.66,.8,.12,.88,.5]){const x=r.left+r.width*a,y=r.top+r.height*b;if(document.elementFromPoint(x,y)===e)return {x,y}}return null})()');assert(point);await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});await until('document.querySelector("#sheets .vpCard [data-viewport-title]")')};
  await select(id);await check();const value=await ev('document.querySelector("#sheets [data-viewport-scale]").value'),scaleNext=value==='50'?'100':'50';
  await ev('(()=>{const s=document.querySelector("#sheets [data-viewport-scale]");s.value='+JSON.stringify(scaleNext)+';s.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await select(id);await check();assert.equal(await ev('document.querySelector("#sheets [data-viewport-scale]").value'),scaleNext);
  await ev('document.querySelector("#sheets [data-viewport-clipboard=copy]").click();true');await until('!document.querySelector("#sheets [data-viewport-clipboard=paste]").disabled');await ev('document.querySelector("#sheets [data-viewport-clipboard=paste]").click();true');
  const duplicate=(await ids()).find(x=>x.startsWith(id+'~clip-'));assert(duplicate);await select(duplicate);await check();assert.equal(await ev('!!document.querySelector("#sheets .vpCard [data-mep-view]")'),false);
  await ev('document.querySelector("#sheets [data-vp="+JSON.stringify('+JSON.stringify(duplicate)+')+"]").focus();true');await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await until('document.querySelector("#sheets.vpExpanded")');
  await until('document.querySelector("#sheets .vpCard [data-viewport-title]")');await check();assert.ok(await ev('!!document.querySelector("#sheets [data-viewport-scale]")'));
  assert.equal(await ev('JSON.stringify({spec:AXO.spec,parts:AXO.model.parts})'),source);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
