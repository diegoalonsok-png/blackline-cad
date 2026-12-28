'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: paired perspective plan and section show measured geometry, optional lighting and export', {timeout:180000},async t=>{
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
  await call('Page.navigate',{url:base+'/styles/?lang=es&interior=amb-cocina-09&look=warmstudy'});
  await until('document.querySelector("#sheet [data-section]")&&document.querySelector("#styles-dimensions")');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const set=(id,value)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  assert.equal(await ev('document.querySelector("#sheet [data-room-areas]").textContent.includes("15,00 m²")'),true);

  const orth=await ev('window.STYLES_APP.last.svg');
  assert.ok(orth.includes('data-floor="true"'));assert.ok(orth.includes('15,00 m²'));
  await click('enhance-view');await click('styles-room-light');
  assert.ok(await ev('!!document.querySelector("#sheet [data-plan-room-light]")'));
  assert.ok(await ev('!!document.querySelector("#sheet [data-room-light]")'));
  const room=await ev('document.querySelector("#axo3 select").value');
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Planta en perspectiva + corte perspectivado").click();true');
  await until('document.querySelector("#sheet [data-perspective-plan]")&&document.querySelector("#sheet [data-section]")');
  assert.equal(await ev('document.querySelector("#axo3 select").value'),room);
  assert.equal(await ev('document.querySelector("#sheet svg").getAttribute("data-view")'),'perspective-section');
  assert.ok(await ev('document.querySelector("#sheet [data-overhead-solids]").querySelectorAll("polygon").length>30'));
  assert.ok(await ev('!!document.querySelector("#sheet [data-overhead-wall-cap]")'));
  assert.ok(await ev('!!document.querySelector("#sheet [data-overhead-room-light]")'));
  assert.ok(await ev('!!document.querySelector("#sheet [data-overhead-solids] [data-detail-plan-material]")'));
  assert.ok(await ev('document.querySelector("#sheet svg").textContent.includes("SIN ESCALA")'));
  const geom=await ev('[...document.querySelectorAll("#sheet [data-overhead-solids] polygon")].map(p=>p.getAttribute("points")).join(";")');
  await click('styles-room-light');assert.ok(await ev('!document.querySelector("#sheet [data-overhead-room-light]")'));
  assert.equal(await ev('[...document.querySelectorAll("#sheet [data-overhead-solids] polygon")].map(p=>p.getAttribute("points")).join(";")'),geom);
  await click('styles-window-clouds');assert.ok(await ev('!!document.querySelector("#sheet [data-window-clouds]")'));await click('styles-window-clouds');assert.ok(await ev('!document.querySelector("#sheet [data-window-clouds]")'));
  const dims=await ev('[...document.querySelectorAll("#sheet [data-dim-metres]")].map(p=>p.getAttribute("data-dim-metres"))');assert.equal(dims.length,2);assert.ok(dims.every(x=>+x>0));
  await click('styles-dimensions');assert.ok(await ev('!document.querySelector("#sheet [data-dim-metres]")'));await click('styles-dimensions');
  await click('styles-sun');await set('styles-sun-strength',0);
  assert.ok(await ev('!document.querySelector("#sheet [data-overhead-sunlight]")&&!document.querySelector("#sheet [data-window-light]")'));
  const strengths=[];
  for(const v of [50,100]){await set('styles-sun-strength',v);strengths.push(await ev('[...document.querySelectorAll("#sheet [data-overhead-sunlight],#sheet [data-window-light]")].map(x=>+x.getAttribute("fill-opacity"))'))}
  assert.deepEqual(strengths,[[.24,.24],[.48,.48]]);assert.ok(await ev('document.querySelectorAll("#sheet [data-sun-core]").length>0'));await click('styles-glass');await set('styles-sun-strength',65);assert.ok(await ev('document.querySelector("#sheet [data-sun-core]").getAttribute("fill-opacity")==="0.546"'));
  assert.ok(await ev('document.querySelector("#sheet [data-overhead-sunlight] polygon")!==null'));
  assert.ok(await ev('window.STYLES_APP.last.svg.includes("15,00 m²")'));
  assert.ok(await ev('document.querySelectorAll("#sheet [data-solar-face-light]").length>5'));
  assert.ok(await ev('document.querySelectorAll("#sheet [data-section] [data-solar-shadow-face]").length>10'));
  await click('styles-shadows');assert.ok(await ev('!document.querySelector("#sheet [data-solar-occlusion]")&&document.querySelector("#sheet [data-solar-receiver]")'));await click('styles-shadows');
  await click('enhance-view');assert.ok(await ev('document.querySelector("#sheet [data-solar-occlusion][data-solar-detail=basic]")&&document.querySelector("#sheet [data-sun-core]")'));await click('enhance-view');
  await set('styles-sun-strength',0);assert.ok(await ev('!document.querySelector("#sheet [data-solar-receiver],#sheet [data-solar-occlusion]")'));await set('styles-sun-strength',65);
  // Exercise the real SVG download path without writing outside Chrome, and print the exact source.
  const downloaded=await ev('(async()=>{const saved=URL.createObjectURL,old=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return saved.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#svg").click();return await blob.text()}finally{URL.createObjectURL=saved;HTMLAnchorElement.prototype.click=old}})()');
  assert.ok(downloaded.includes('data-perspective-plan="true"'));assert.ok(downloaded.includes('data-dim-metres'));assert.ok(downloaded.includes('15,00 m²'));assert.ok(downloaded.includes('data-solar-shadow-face'));
  const print=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');
  assert.ok(print.includes('data-perspective-plan="true"'));assert.ok(print.includes('data-section="true"'));assert.ok(print.includes('15,00 m²'));assert.ok(print.includes('data-solar-shadow-face'));
  const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(pdf.data.length>3000);
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Planta + corte perspectivado").click();true');
  assert.ok(await ev('document.querySelector("#sheet [data-floor]")&&!document.querySelector("#sheet [data-perspective-plan]")'));
  assert.ok(await ev('!!document.querySelector("#sheet [data-plan-sunlight] polygon")'));
  assert.equal(await ev('document.querySelector("#axo3 select").value'),room);
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/interior.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
