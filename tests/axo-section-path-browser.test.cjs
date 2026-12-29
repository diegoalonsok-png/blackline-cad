'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO diagonal and offset path buttons cut actual model and export metric sheet', {timeout:180000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-construction-'));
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
  await call('Page.navigate',{url:base+'/axo/?lang=es'});
  await until('window.AXO?.ready');
  const model={type:'blank',ground:'none',extra:[{o:'wall',x:0,y:-3,p:{w:8,t:.2,h:3}},{o:'wall',x:0,y:3,p:{w:8,t:.2,h:3}},{o:'wall',x:-4,y:0,r:90,p:{w:6,t:.2,h:3}},{o:'wall',x:4,y:0,r:90,p:{w:6,t:.2,h:3}},{o:'wall',x:-.8,y:.5,r:90,p:{w:4,t:.2,h:2.7}},{o:'window',x:1.3,y:-3,p:{w:1.3,h:1.2,sill:.9}},{o:'slab',x:0,y:0,p:{w:8,d:6,h:.2}},{o:'column',x:2,y:1,p:{w:.35,d:.35,h:3}}]};
  await ev('AXO.put('+JSON.stringify(model)+');document.querySelector("#sheets-go").click();true');await until('document.querySelector("[data-path-toggle=diagonal]")');
  const spec=await ev('JSON.stringify(AXO.spec)');
  const count=(selector)=>ev('document.querySelectorAll("#sheets "+'+JSON.stringify(selector)+').length');
  const art=(kind)=>ev('document.querySelector("#sheets [data-path-profile="+'+JSON.stringify(kind)+'+"]")?.outerHTML');
  const plan=(kind)=>ev('document.querySelector("#sheets [data-path-plan="+'+JSON.stringify(kind)+'+"]")?.outerHTML');
  const field=(name,v)=>ev('(()=>{const x=document.querySelector("[data-path-field="+'+JSON.stringify(name)+'+"]");x.value='+JSON.stringify(String(v))+';x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const click=selector=>ev('document.querySelector('+JSON.stringify(selector)+').click();true');
  await click('[data-path-toggle=diagonal]');await until('document.querySelector("#sheets [data-path-profile=diagonal][data-path-span]")');
  assert.ok(await count('[data-path-plan=diagonal]'));assert.ok(await count('[data-path-profile=diagonal] [data-path-part]'));
  const a=await art('diagonal'),m=await plan('diagonal');await field('diagonal-angle',65);await until('document.querySelector("[data-path-field=diagonal-angle]").value==="65"');
  assert.notEqual(await art('diagonal'),a);assert.notEqual(await plan('diagonal'),m);
  await click('[data-path-undo=diagonal]');await until('document.querySelector("[data-path-field=diagonal-angle]").value==="35"');
  await click('[data-path-toggle=offset]');await until('document.querySelector("#sheets [data-path-profile=offset]")');assert.equal(await count('[data-path-profile=offset] [data-path-segment]'),3);assert.equal(await count('[data-path-profile=offset] [data-path-seam]'),2);assert.equal(await count('[data-path-plan=offset] [data-path-plan-jog]'),2);
  const s0=await art('offset');assert.ok(await count('[data-path-profile=offset] [data-path-segment="1"] [data-path-source="5"]'));await field('offset-middle',10);assert.notEqual(await art('offset'),s0);assert.equal(await count('[data-path-profile=offset] [data-path-segment="1"] [data-path-source="5"]'),0);assert.equal(await ev('JSON.stringify(AXO.spec)'),spec);
  // Keyboard and pointer-driven handle share the same true model cut; inspect user-facing control after moving the actual plan line.
  const before=await ev('+document.querySelector("[data-path-field=offset-middle]").value');await ev('(()=>{const h=document.querySelector("#sheets [data-path-handle$=offset-middle]");h.focus();h.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp",bubbles:true}));return true})()');await until('Number(document.querySelector("[data-path-field=offset-middle]").value)==='+String(before+1));
  const svg=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Descargar SVG").click();return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');
  assert.match(svg,/data-path-profile="diagonal"/);assert.match(svg,/data-path-profile="offset"/);assert.match(svg,/data-path-plan-jog/);assert.doesNotMatch(svg,/data-path-handle|NaN|Infinity/);
  const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();return [...document.querySelectorAll("iframe[srcdoc]")].at(-1).srcdoc})()');assert.match(printed,/data-path-profile="diagonal"/);assert.match(printed,/data-path-profile="offset"/);
  await click('[data-path-toggle=offset]');await until('!document.querySelector("#sheets [data-path-profile=offset]")');assert.ok(await count('[data-path-profile=diagonal]'));assert.equal(await ev('JSON.stringify(AXO.spec)'),spec);
  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});assert.ok((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data.length>3000);
  assert.deepEqual(errors.filter(s=>s.includes('section-path')||s.includes('sheets.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
