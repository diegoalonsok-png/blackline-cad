'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const locale='es';test('browser: compact residential region switch never erases or moves prior views', {timeout:300000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){assert.fail('Chrome not installed')}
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
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});



  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('AXO?.ready');await until('[...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Casa de 75 m²")');
  await ev('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Casa de 75 m²").click();true');
  await until('[...document.querySelectorAll("button")].some(b=>/^Modelo 2/.test(b.textContent.trim()))');
  await ev('[...document.querySelectorAll("button")].find(b=>/^Modelo 2/.test(b.textContent.trim())).click();true');await until('AXO.model?.parts?.some(p=>p.t==="wall")');
  await ev('document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheets[open]")||document.querySelector("dialog.foreman[open] [data-do=go]")');if(await ev('!!document.querySelector("dialog.foreman[open] [data-do=go]")'))await ev('document.querySelector("dialog.foreman[open] [data-do=go]").click();true');
  await until('document.querySelector("#sheets[open]")?.sheet()?.views.length');
  const top=await ev('(()=>{const p=document.querySelector("#sheets .bsForm"),r=document.querySelector("#sheet-level-region"),a=p.getBoundingClientRect(),b=r.getBoundingClientRect();return {count:document.querySelectorAll("#sheet-level-region").length,first:p.firstElementChild.contains(r),visible:b.top>=a.top&&b.bottom<=a.bottom&&b.left>=a.left&&b.right<=a.right,options:[...r.options].map(o=>o.value)}})()');assert.deepEqual(top,{count:1,first:true,visible:true,options:["AR","US","EU"]});
  const capture=()=>ev('(()=>{const d=document.querySelector("#sheets"),a=d.sheet();return a?{k:a.k,w:a.w,h:a.h,name:a.name,family:a.family,views:a.views.length,clash:a.clash,out:a.out,region:d.querySelector("#sheet-level-region").value,arts:[...d.querySelectorAll("[data-vp-art]")].map(x=>[x.getAttribute("data-vp-art"),x.getAttribute("transform")])}:null})()');
  const before=await capture();assert(before.arts.length>2,JSON.stringify(before));
  await ev('(()=>{const i=document.querySelector("#sheet-region-format");if(!i.checked)throw Error("Country format must be on by default");i.click();return !i.checked})()');
  await ev('(()=>{const e=document.querySelector("#sheet-level-region");e.value="US";e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const after=await capture();assert(after,"sheet must never become empty after presentation region change");
  assert.deepEqual([after.k,after.w,after.h,after.name,after.family,after.views,after.arts],[before.k,before.w,before.h,before.name,before.family,before.views,before.arts]);
  assert(after.clash<=before.clash&&after.out<=before.out);if(after.region!=="US"){assert.equal(after.region,before.region);assert(await ev('document.querySelector("#sheets").textContent.includes("No se cambió nada")'))}
  console.log("Atomic region",before,after);
  /* Con la casilla puesta (lo habitual) la hoja pasa entera a la norma del país y vuelve. */
  await ev('document.querySelector("#sheet-region-format").click();true');const go=v=>ev('(()=>{const e=document.querySelector("#sheet-level-region");for(const v of ["EU","'+v+'"]){e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}))}return true})()');
  await go("US");const us=await capture();assert.equal(us.family,"arch");assert.equal(us.region,"US");assert([48,96,192].includes(us.k),String(us.k));assert.equal(us.clash,0);assert.equal(us.out,0);assert.equal(us.views,before.views);
  const svg=await ev('document.querySelector("#sheets").sheet().svg');assert.match(svg,/\d+&apos;-\d|\d+'-\d/);assert.match(svg,/SECTION A/i);
  await go("AR");const ar=await capture();assert.equal(ar.family,"iram");assert([50,75,100,150,200].includes(ar.k),String(ar.k));assert.equal(ar.clash,0);assert.equal(ar.views,before.views);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});