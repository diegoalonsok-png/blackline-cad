'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO plan NPT at true levels and S slab transition symbols export SVG and PDF without model changes', {timeout:240000},async t=>{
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
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  // Real modelled closed rooms at +0.20 and +3.20, plus a door with known adjacent slab faces.
  await ev('(()=>{const w=(x,y,len,r,z)=>({o:"wall",x,y,r,z,p:{w:len,t:.2,h:2.7}}),outer=z=>[w(0,-4,12,0,z),w(0,4,12,0,z),w(-6,0,8,90,z),w(6,0,8,90,z)];AXO.put({type:"blank",ground:"none",levels:[{n:"PB",z:.2},{n:"PA",z:3.2}],extra:[...outer(.2),w(0,0,8,90,.2),{o:"door",x:0,y:0,z:.2,r:90,p:{w:1.1,h:2.1}},{o:"slab",x:-3,y:0,z:-.2,p:{w:6,d:8,h:.2,drainageUse:"off"}},{o:"slab",x:3,y:0,z:0,p:{w:6,d:8,h:.2,drainageUse:"off"}},...outer(3.2),{o:"slab",x:0,y:0,z:3,p:{w:12,d:8,h:.2,drainageUse:"off"}}]});true})()');
  const model=await ev('JSON.stringify(AXO.spec)');
  await ev('document.querySelector("#sheets-go").click()');await until('document.querySelector("#sheets[open]")?.sheet?.()||document.querySelector("dialog.foreman[open] [data-do=go]")');
  // The pre-existing Foreman review may flag the minimal test fixture. Continue as-is, never apply corrections.
  await ev('document.querySelector("dialog.foreman[open] [data-do=go]")?.click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()');
  const chooseViews=ids=>ev('(()=>{const ids='+JSON.stringify(ids)+';for(const k of [...document.querySelectorAll("#sheets [data-view]")].map(q=>q.dataset.view)){const n=[...document.querySelectorAll("#sheets [data-view]")].find(q=>q.dataset.view===k);if(n&&!n.disabled&&n.checked!==ids.includes(k)){n.checked=ids.includes(k);n.dispatchEvent(new Event("change",{bubbles:true}))}}return true})()');
  const toggle=(needle,on)=>ev('(()=>{const l=[...document.querySelectorAll("#sheets label")].find(q=>q.textContent.includes('+JSON.stringify(needle)+')&&q.querySelector("input[type=checkbox]"));if(!l)throw Error("missing option");const n=l.querySelector("input");if(n.checked!=='+on+'){n.checked='+on+';n.dispatchEvent(new Event("change",{bubbles:true}))}return true})()');
  const scale=k=>ev('(()=>{const v=[...document.querySelectorAll("#sheets select")].find(q=>[...q.options].some(o=>o.textContent==="1:50")&&[...q.options].some(o=>o.textContent==="1:100"));if(!v)throw Error("scale missing");v.value="'+k+'";v.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await chooseViews(['plan0','plan1']);await scale(100);
  assert.equal(await ev('document.querySelector("#sheets").sheet().svg.includes("data-plan-level")'),false,'optional marks default off');
  await toggle('Niveles de piso terminado',true);
  await until('document.querySelector("#sheets").sheet().svg.includes("NPT +0,20 m")&&document.querySelector("#sheets").sheet().svg.includes("NPT +3,20 m")');
  const read=()=>ev('(()=>{const s=document.querySelector("#sheets").sheet().svg,d=new DOMParser().parseFromString(s,"image/svg+xml");return [...d.querySelectorAll("[data-plan-level]")].map(q=>({t:q.textContent.trim(),p:q.getAttribute("data-plan-level"),r:q.querySelector("circle")?.getAttribute("r"),h:q.querySelector("text")?.getAttribute("font-size")}))})()');
  const at100=await read();assert.equal(at100.length,2);assert.ok(at100.every(q=>q.p==="declared-level"&&q.r==="1.75"&&q.h==="2.4"));
  await chooseViews(['plan0']);await scale(50);await until('document.querySelector("#sheets").sheet().svg.includes("NPT +0,20 m")');
  assert.deepEqual((await read()).map(q=>[q.r,q.h]),[['1.75','2.4']]);
  // The threshold convention is only drawn on actual known distinct slab faces.
  await toggle('Símbolo S de desnivel',true);await until('document.querySelector("#sheets").sheet().svg.includes("data-plan-step")');
  const svg=await ev('document.querySelector("#sheets").sheet().svg');assert.match(svg,/Sup\. \+0,20 m/);assert.match(svg,/Inf\. ±0,00 m/);
  assert.equal(await ev('JSON.stringify(AXO.spec)'),model);
  const exported=await ev('(async()=>{const original=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return original.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Descargar SVG").click();return await blob.text()}finally{URL.createObjectURL=original;HTMLAnchorElement.prototype.click=click}})()');assert.match(exported,/data-plan-level="declared-level"/);assert.match(exported,/data-plan-step="geometry-reference"/);
  const print=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),stub=()=>{const w=f.contentWindow;w.focus=()=>{};w.print=()=>w.dispatchEvent(new w.Event("afterprint"))};f.addEventListener("load",stub);stub();return f.srcdoc})()');assert.match(print,/data-plan-level/);assert.match(print,/data-plan-step/);assert.match(print,/@page\{size:/);
  // The new toggle is independent of old cut elevations.
  await toggle('Niveles de piso terminado',false);await toggle('Símbolo S de desnivel',false);await chooseViews(['plan0','long']);
  await until('document.querySelector("#sheets").sheet().svg.includes("data-levels")&&!document.querySelector("#sheets").sheet().svg.includes("data-plan-level")');
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);
  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:print});
  await until('document.querySelector("[data-plan-level]")&&document.querySelector("[data-plan-step]")');
  const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert.ok(bytes.length>3000);assert.match(bytes.toString('latin1'),/\/MediaBox\s*\[/);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
