'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO Mind appearance, desktop/mobile, persistence and paper isolation', {timeout:330000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-axo-appearance-'));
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  await until('document.querySelector("#axo-brush:not([hidden])")');
  const raw={type:'blank',p:{w:8,d:6},ground:'none',levels:[{n:'PB',z:0}],extra:[{o:'slab',p:{w:8,d:6,h:.2},x:0,y:0,z:-.2},... [{x:0,y:-3,r:0,w:8},{x:0,y:3,r:0,w:8},{x:-4,y:0,r:90,w:6},{x:4,y:0,r:90,w:6}].map(q=>({o:'wall',x:q.x,y:q.y,z:0,r:q.r,p:{w:q.w,h:2.7,t:.2}}))]};
  await ev('AXO.put('+JSON.stringify(raw)+');true'); const source=await ev('JSON.stringify(AXO.spec)');
  const theme=()=>ev('(()=>{let r=document.documentElement,p=getComputedStyle(document.querySelector("#panel")),s=getComputedStyle(document.querySelector("#stage"));return {theme:r.dataset.axoTheme,cover:r.dataset.axoCover,card:p.backgroundColor,fg:p.color,radius:p.borderRadius,stage:s.backgroundColor,ink:JSON.stringify(AXO.spec.ink),controls:document.querySelectorAll("#tabs button").length,root:getComputedStyle(r).getPropertyValue("--paper")}})()');
  const click=async selector=>{await until('document.querySelector('+JSON.stringify(selector)+')');const xy=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.scrollIntoView({block:"nearest",inline:"nearest"});const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}})()');assert.ok(xy.hit,'visible button '+selector);await call('Input.dispatchMouseEvent',{type:'mousePressed',x:xy.x,y:xy.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:xy.x,y:xy.y,button:'left',clickCount:1})};
  const initial=await theme();assert.equal(initial.theme,'light');assert.equal(initial.radius,'14px');assert.ok(initial.controls>=4);
  await click('#axo-brush');await click('#axo-look-dark');let dark=await theme();assert.equal(await ev('getComputedStyle(document.querySelector("#bar .spr")).backgroundColor'),'rgb(233, 236, 235)');assert.equal(dark.theme,'dark');assert.equal(dark.cover,'search');assert.notEqual(initial.card,dark.card);assert.equal(dark.stage,initial.stage);assert.equal(dark.root,initial.root);
  await click('#axo-paint-on button[aria-label="#ff8c00"]');assert.equal(await ev('document.documentElement.style.getPropertyValue("--axo-ui-on")'),'#ff8c00');
  await click('#axo-paint-bg button[aria-label="#e3eef6"]');assert.equal((await theme()).theme,'light');assert.equal(await ev('document.documentElement.style.getPropertyValue("--axo-ui-bg")'),'#e3eef6');
  await click('#axo-paint-covers');await until('document.querySelector("#axo-cover-box[open]")');assert.ok(await ev('document.querySelectorAll("#axo-cover-list [data-cover]").length>=20'));
  await click('#axo-cover-list [data-cover="blueprint"]');assert.equal((await theme()).cover,'blueprint');await click('#axo-cover-close');assert.ok(await ev('(()=>{const n=document.querySelector("body>header nav"),a=document.querySelector("#cad");n.scrollLeft=n.scrollWidth;const b=a.getBoundingClientRect(),ok=b.right<=innerWidth+1&&b.left>=0;n.scrollLeft=0;return ok})()'),'last header command reachable through scrolling');assert.equal(await ev('JSON.stringify(AXO.spec)'),source,'interface never mutates model');
  await call('Page.reload',{ignoreCache:true});await until('window.AXO?.ready&&document.querySelector("#axo-brush:not([hidden])")');assert.equal((await theme()).cover,'blueprint');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await click('#axo-brush');assert.ok(await ev('(()=>{const p=document.querySelector("#axo-paint").getBoundingClientRect();return p.x>=0&&p.right<=innerWidth&&p.bottom<=innerHeight+1})()'));
  await click('#axo-look-light');assert.equal((await theme()).cover,'light');await click('#axo-brush');assert.ok(await ev('document.querySelector("#axo-paint").hidden'));
  if(process.env.AXO_APPEARANCE_MOBILE){const a=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(process.env.AXO_APPEARANCE_MOBILE,Buffer.from(a.data,'base64'))}
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});await click('#axo-brush');await click('#axo-look-dark');await click('#axo-brush');
  if(process.env.AXO_APPEARANCE_DESKTOP){const a=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(process.env.AXO_APPEARANCE_DESKTOP,Buffer.from(a.data,'base64'))}
  // The actual sheet entry point keeps its original paper and controls, even in dark chrome.
  await ev('AXO.put('+JSON.stringify(raw)+');document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()');
  const printed=await ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();[...d.querySelectorAll("footer button")].find(b=>b.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);return {html:f.srcdoc,svg:s.svg,k:s.k,w:s.w,h:s.h}})()');
  assert.ok(printed.k&&printed.w&&printed.h);assert.match(printed.svg,/<svg/);assert.match(printed.html,/@page\{size:/);assert.doesNotMatch(printed.html,/axo-ui-|axo-cover-box|axo-paint/);
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const documentTree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:documentTree.frameTree.frame.id,html:printed.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.equal(Buffer.from(pdf.data,'base64').subarray(0,4).toString(),'%PDF');
  // Embedded AXO, called by Styles, deliberately does not apply or persist these chrome settings.
  await call('Page.navigate',{url:base+'/axo/?embed=styles&lang=es'});await until('document.querySelector("#axo-brush")');assert.equal(await ev('document.documentElement.hasAttribute("data-axo-theme")'),false);assert.equal(await ev('document.querySelector("#axo-brush").hidden'),true);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
