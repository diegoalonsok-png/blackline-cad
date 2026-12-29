'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO quantity panel opens real slab/roof takeoff, exports editable CSV and printable PDF', {timeout:240000},async t=>{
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  const raw={type:'blank',ground:'none',extra:[{o:'slab',z:0,p:{w:8,d:6,h:.2}},{o:'roofskin',pts:[[0,0],[8,0],[8,6],[0,6]],z:3,mt:'rooftile',p:{mode:'gable',pitch:40,direction:90,eave:0,thick:.18}}]};
  await ev('AXO.put('+JSON.stringify(raw)+');AXO.ed.see("model");true');await until('document.querySelector("#structural-metrics:not([hidden])")');
  assert.match(await ev('document.querySelector("#qlist").innerText'),/Cubiertas/);await ev('document.querySelector("#structural-metrics").click();true');await until('document.querySelector("#structural-metrics-report[open]")');
  assert.ok(await ev('(()=>{const d=document.querySelector("#structural-metrics-report").getBoundingClientRect(),h=document.querySelector("#structural-metrics-report .metric-header").getBoundingClientRect();return h.top>=d.top&&h.bottom<=d.bottom&&h.left>=d.left&&h.right<=d.right})()'),"report title and close stay inside modal instead of inheriting fixed site header");
  const rows=await ev('[...document.querySelectorAll("#structural-metrics-report tbody tr")].map(r=>[...r.cells].map(c=>c.textContent))');console.log(rows);
  const n=s=>Number(s.replace(',','.'));const roof=rows.find(r=>r[0]==='TOTAL Cubiertas'),slab=rows.find(r=>r[0]==='TOTAL Losas');
  assert.ok(roof&&slab);assert.equal(n(roof[5]),48);assert.ok(Math.abs(n(roof[6])-51.698)<.001);assert.equal(n(roof[7]),8.64);assert.equal(n(slab[7]),9.6);assert.equal(rows.filter(r=>r[0].startsWith("Faldón / cara")&&n(r[10])===40).length,2);
  await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:temp});await ev('[...document.querySelectorAll("#structural-metrics-report footer button")].find(b=>b.innerText.includes("CSV")).click();true');
  const csv=path.join(temp,'blackline-axo-metricas-losas-cubiertas.csv');for(let i=0;i<100&&!fs.existsSync(csv);i++)await sleep(100);assert.ok(fs.existsSync(csv));assert.match(fs.readFileSync(csv,'utf8'),/"48";"51\.697582";"8\.64"/);
  await call('Emulation.setEmulatedMedia',{media:"print"});await ev('window.print=()=>{window.printCheck={class:document.documentElement.classList.contains("printing-structural"),visible:getComputedStyle(document.querySelector("#structural-metrics-report")).display,main:getComputedStyle([...document.body.children].find(x=>x.contains(document.querySelector("#panel")))).display}};[...document.querySelectorAll("#structural-metrics-report footer button")].find(b=>b.innerText.includes("PDF")).click();true');assert.deepEqual(await ev('window.printCheck'),{class:true,visible:'block',main:'none'});
  await ev('document.documentElement.classList.add("printing-structural");true');const pdf=Buffer.from((await call('Page.printToPDF',{printBackground:true})).data,'base64');assert.ok(pdf.length>10000&&pdf.subarray(0,4).toString()==='%PDF');const pdfPath=path.join(temp,'metrics-report.pdf');fs.writeFileSync(pdfPath,pdf);const extracted=spawnSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'});if(extracted.status===0){assert.match(extracted.stdout,/cómputo geométrico/i);assert.match(extracted.stdout,/51,698/)}await ev('document.documentElement.classList.remove("printing-structural");document.querySelector("#structural-metrics-report").close();true');await call('Emulation.setEmulatedMedia',{media:"screen"});
  const changed=JSON.parse(JSON.stringify(raw));changed.extra[1].p.pitch=60;await ev('AXO.put('+JSON.stringify(changed)+');AXO.ed.see("model");document.querySelector("#structural-metrics").click();true');await until('document.querySelector("#structural-metrics-report[open]")');
  const updated=await ev('[...document.querySelectorAll("#structural-metrics-report tbody tr")].find(r=>r.cells[0].textContent==="TOTAL Cubiertas").cells[6].textContent');assert.ok(Math.abs(n(updated)-48*Math.hypot(1,.6))<.001);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
