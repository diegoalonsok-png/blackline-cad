'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const locale='es';test('browser: regional architecture labels and physical scale on stock house', {timeout:300000},async t=>{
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


  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('AXO?.ready'); await ev('document.querySelector("#models").click();true'); await until('document.querySelector("#grid button[data-k=house]")'); await ev('document.querySelector("#grid button[data-k=house]").click();true'); await until('AXO?.spec?.type==="house"&&AXO.model?.parts?.some(p=>p.t==="wall")');
  const hash=await ev('(()=>{const s=JSON.stringify(AXO.model.parts),b=AXO.model.bounds;let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return [h,s.length,b]})()');
  await ev('document.querySelector("#sheet-auto").click();true');await until('document.querySelector("#sheets[open]")||document.querySelector("dialog.foreman[open] [data-do=go]")');
  if(await ev('!!document.querySelector("dialog.foreman[open] [data-do=go]")'))await ev('document.querySelector("dialog.foreman[open] [data-do=go]").click();true');
  await until('document.querySelector("#sheets[open]")?.sheet()?.views.length');
  // Explicitly reserve paper space before a successful display-only regional switch; compact rejection is covered separately.
  await ev('(()=>{const d=document.querySelector("#sheets"),f=[...d.querySelectorAll(".bsForm select")].find(e=>e.parentElement?.firstChild?.textContent?.trim()==="Formato");if(!f)throw Error("Format selector missing");f.value="CUSTOM";f.dispatchEvent(new Event("change",{bubbles:true}));for(const [key,v] of [["w",120],["h",85]]){const n=d.querySelector("[data-size="+key+"]");if(!n)throw Error("Custom paper dimensions missing");n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}))}const scale=[...d.querySelectorAll(".bsForm select")].find(e=>e.parentElement?.firstChild?.textContent?.trim()==="Escala");if(!scale)throw Error("Scale selector missing");scale.value="100";scale.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('document.querySelector("#sheets").sheet()?.k===100&&document.querySelector("#sheets").sheet()?.views.length>3');
  const before=await ev('(()=>{const a=document.querySelector("#sheets").sheet();return [a.k,a.family,a.name,a.w,a.h]})()');
  const get=()=>ev('(()=>{const d=document.querySelector("#sheets"),a=d.sheet();return {k:a.k,family:a.family,name:a.name,w:a.w,h:a.h,text:[...d.querySelectorAll("svg text")].map(n=>n.textContent),dimensions:[...d.querySelectorAll("[data-room-dim] text,[data-axis-dim] text,[data-tag]")].map(n=>n.textContent)}})()');
  const set=async v=>{await ev('(()=>{const e=document.querySelector("#sheet-level-region");e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('document.querySelector("#sheet-level-region")?.value==='+JSON.stringify(v)+'&&document.querySelector("#sheets").sheet()?.k')};
  await set('US');const us=await get();assert.equal(us.k,before[0]);assert.equal(us.family,before[1]);assert.equal(us.name,before[2]);assert.equal(us.w,before[3]);assert.equal(us.h,before[4]);assert(us.dimensions.some(x=>/\d+['′][-–]\d/.test(x)),JSON.stringify(us.dimensions));assert(us.text.some(x=>x.includes('FIRST FLOOR PLAN')||x.includes('GROUND FLOOR')));assert(us.text.some(x=>x.includes('Net wall ft²')));assert(us.text.some(x=>x.includes('Baseboard ft')));assert.equal(await ev('document.documentElement.lang'),'es');console.log('US physical sheet',before,us.w,us.h,'sample dimensions',us.dimensions.slice(0,10));
  const after=await ev('(()=>{const s=JSON.stringify(AXO.model.parts),b=AXO.model.bounds;let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return [h,s.length,b]})()');assert.deepEqual(after,hash);
  const printed=await ev('(()=>{document.querySelector("#axo-sheet-print-set").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),h=f.srcdoc;f.onload=null;f.remove();return h})()');assert(printed.includes('Net wall ft²'));assert(printed.includes('Baseboard ft'));
  await set('EU');const eu=await get();assert.equal(eu.k,before[0]);assert(eu.text.includes('Muros netos m²'));assert(eu.text.includes('Zócalo ml'));assert(eu.dimensions.every(x=>!/\d+['′][-–]\d/.test(x)));
  await set('AR');const ar=await get();assert.equal(ar.k,before[0]);assert(ar.text.includes('Muros netos m²'));assert(ar.text.includes('Zócalo ml'));
  await set('US');await ev('document.querySelector("#sheets").close();document.querySelector("#house-data").click();true');await until('document.querySelector("#house[open]")');assert(await ev('document.querySelector("#house").textContent.includes("Baseboard ft")'));
  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});await until('document.querySelector("svg")');const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64'),file=path.join(temp,'regional.pdf');fs.writeFileSync(file,pdf);const txt=spawnSync('pdftotext',['-raw',file,'-'],{encoding:'utf8'});assert.equal(txt.status,0);assert.match(txt.stdout,/Net wall/);assert.match(txt.stdout,/Baseboard ft/);console.log('Regional PDF',pdf.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
