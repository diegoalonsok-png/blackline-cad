'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const locale of ['es','en']) test('browser: CAD house takeoff and actual AXO handoff agree on public multi-level house ('+locale+')', {timeout:300000},async t=>{
 const es=locale==='es',net=es?'Muros netos':'Net walls',netAxo=es?'Muros netos m²':'Net wall m²',grossAxo=es?'Muros brutos m²':'Gross wall m²';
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

  // Open the public Casa Gabriela stock drawing in the actual CAD file importer.
  await call('Page.navigate',{url:base+'/?lang='+locale});await until('window.CAD2D_CORE&&window.CAD2D_HOUSE_SHEET&&window.BlacklineTransfer&&document.querySelector("#fileInput")&&document.querySelector("#cadAliasLanguage")');
  if(await ev('document.querySelector("#cadAliasLanguage").value')!==locale){await ev('(()=>{const l=document.querySelector("#cadAliasLanguage");l.value='+JSON.stringify(locale)+';l.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('window.CAD2D_CORE&&window.CAD2D_HOUSE_SHEET&&window.BlacklineTransfer&&document.querySelector("#fileInput")&&document.documentElement.lang==='+JSON.stringify(locale)+'&&document.querySelector("#cadAliasLanguage")?.value==='+JSON.stringify(locale));}
  await until('document.documentElement.lang==='+JSON.stringify(locale)); // Use the actual native upload change handler. The root app recreates the
  // file input during startup, so CDP node ids can go stale between queries.
  const house=path.join(root,'assets/ambientes/v1/amb-casa-2p-01.dxf');assert(fs.existsSync(house));const before=await ev('CAD2D_CORE.state.entities.length');const started=await ev('(async()=>{const r=await fetch("/assets/ambientes/v1/amb-casa-2p-01.dxf");if(!r.ok)return false;const e=document.querySelector("#fileInput"),dt=new DataTransfer();dt.items.add(new File([await r.arrayBuffer()],"amb-casa-2p-01.dxf",{type:"application/dxf"}));e.files=dt.files;e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');assert(started);await until('CAD2D_CORE.state.entities.length>100&&CAD2D_CORE.state.entities.length!=='+before).catch(async e=>{throw Error(e.message+' native CAD state '+JSON.stringify(await ev('({entities:CAD2D_CORE.state.entities.length,url:location.href,body:document.body.innerText.slice(-600)})')))});

  await ev('CAD2D_CORE.state.selected=[];CAD2D_HOUSE_SHEET.open();true');await until('document.querySelector("#cadHouseSheet")?.dataset.quantitySource==="axo"');
  const cad=await ev('(()=>{const b=document.querySelector("#cadHouseSheet"),r=[...b.querySelector(".tb table").querySelectorAll("tr")].map(q=>[...q.cells].map(c=>c.textContent));return {header:r[0],rows:r.slice(1,-2),total:r.slice(-2),text:b.textContent}})()');
  assert(cad.rows.length>3);assert(cad.header.includes(net),'actual CAD header '+JSON.stringify(cad.header)+' expected '+net);assert(cad.rows.every(r=>r.length===8));
  console.log('CAD raised quantities on actual source',cad.rows);
  await ev('BlacklineTransfer.axo([])');
  let dst=null;for(let i=0;i<240;i++){const L=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();dst=L.find(x=>x.url.includes('/axo/')&&x.type==='page');if(dst)break;await sleep(250)}assert(dst,'actual CAD transfer opens AXO');
  await connect(dst);await until('window.AXO?.ready&&AXO.spec?.planRaised===true&&AXO.model?.parts?.some(p=>p.t==="wall")');
  const ax=await ev('(async()=>{const F=await import("/axo/ficha.mjs?v=7"),D=F.readHouse(AXO.model,AXO.spec);return {Q:F.roomQuantityRows(D),covered:D.covered,useful:D.useful,levels:D.levels.length}})()');
  assert(ax.levels>=2);assert.equal(cad.rows.length,ax.Q.length);
  const num=n=>Number(n).toLocaleString(es?'es-AR':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),fmt=n=>Number.isFinite(n)?num(n):'–';
  for(let i=0;i<ax.Q.length;i++){const r=ax.Q[i],c=cad.rows[i];assert.equal(c[0],r.name[locale]+' · '+(r.z>=0?'+':'')+num(r.z)+' m');assert.equal(c[1],r.size?r.size.map(num).join(' × '):'–');assert.equal(c[2],num(r.area)+' m²');assert.equal(c[3],fmt(r.height));assert.equal(c[4],Number.isFinite(r.volume)?num(r.volume)+' m³':'–');assert.equal(c[5],Number.isFinite(r.wallNet)?num(r.wallNet)+' m²':'–');assert.equal(c[6],Number.isFinite(r.wallGross)?num(r.wallGross)+' m²':'–');assert.equal(c[7],Number.isFinite(r.skirting)?num(r.skirting)+' m':'–')}
  assert.equal(cad.total[0][2],num(ax.useful)+' m²');assert.equal(cad.total[0][4],ax.Q.every(r=>Number.isFinite(r.volume))?num(ax.Q.reduce((v,r)=>v+r.volume,0))+' m³':'–');assert.equal(cad.total[1][2],num(ax.covered)+' m²');
  // Inspect the actual resulting technical-sheet pages, then a real PDF.
  // The transferred model may arrive before its optional automatic sheet. Use the same normal sheet entry if necessary.
  await sleep(1200);
  if(!await ev('!!document.querySelector("#sheets[open]")')){
    if(!await ev('!!document.querySelector("dialog.foreman[open]")'))await ev('document.querySelector("#sheet").click();true');
    await until('document.querySelector("#sheets[open]")||document.querySelector("dialog.foreman[open] [data-do=go]")');
    if(await ev('!!document.querySelector("dialog.foreman[open] [data-do=go]")'))await ev('document.querySelector("dialog.foreman[open] [data-do=go]").click();true');
  }
  await until('document.querySelector("#sheets[open]")?.sheet()?.views.length');
  let found=false;for(let i=0;i<12;i++){if(await ev('[...document.querySelectorAll("#sheets svg text")].some(x=>x.textContent==='+JSON.stringify(netAxo)+')')){found=true;break}const n=await ev('(()=>{const a=[...document.querySelectorAll("#sheets .vpPages button[aria-pressed]")];return a.length})()');if(i+1>=n)break;await ev('document.querySelectorAll("#sheets .vpPages button[aria-pressed]")['+(i+1)+'].click();true');await sleep(400)}assert(found,'actual transferred sheet contains wall takeoff columns');
  const dToggle='document.querySelector("#sheet-house-data")';assert.equal(await ev(dToggle+'.checked'),true);await ev(dToggle+'.click();true');await until('!'+dToggle+'.checked');assert.equal(await ev('[...document.querySelectorAll("#sheets svg text")].some(x=>x.textContent==='+JSON.stringify(netAxo)+')'),false);await ev(dToggle+'.click();true');await until(dToggle+'.checked&&[...document.querySelectorAll("#sheets svg text")].some(x=>x.textContent==='+JSON.stringify(netAxo)+')');
  const P=await ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();return {out:s.out,clash:s.clash,k:s.k,text:d.querySelector("svg")?.textContent}})()');assert.equal(P.out,0);assert.equal(P.clash,0);
  const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==='+JSON.stringify(es?'Imprimir o guardar en PDF':'Print or save as PDF')+').click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');assert(printed.includes(netAxo));assert(printed.includes(grossAxo));assert(printed.includes(es?'Zócalo ml':'Skirting m'));
  // Also verify the actual AXO House Data Sheet dialog before replacing page for print.
  await ev('document.querySelector("#sheets").close();document.querySelector("#house-data").click();true');await until('document.querySelector("#house[open]")');const axoText=await ev('document.querySelector("#house").textContent');assert(axoText.includes(netAxo));assert(axoText.includes(grossAxo));
  const actual=await ev('(()=>{const tabs=[...document.querySelectorAll("#house .body table")].filter(t=>[...t.querySelectorAll("th")].some(h=>h.textContent==='+JSON.stringify(netAxo)+'));return tabs.flatMap(t=>[...t.querySelectorAll("tbody tr")].map(r=>[...r.cells].map(c=>c.textContent)))})()');
  assert.equal(actual.length,cad.rows.length);
  for(let i=0;i<actual.length;i++){
    const c=cad.rows[i],r=ax.Q[i],cmp=[r.name[locale],c[1],c[2].replace(/ m²$/,''),c[3],c[4].replace(/ m³$/,''),c[5].replace(/ m²$/,''),c[6].replace(/ m²$/,''),c[7].replace(/ m$/,'')];
    assert.deepEqual(actual[i].slice(0,8),cmp,'CAD and actual AXO dialog row '+i+' ('+locale+')');
  }
  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});await until('document.querySelector("svg")');const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64'),file=path.join(temp,'quantities.pdf');fs.writeFileSync(file,pdf);const txt=spawnSync('pdftotext',['-raw',file,'-'],{encoding:'utf8'});assert.equal(txt.status,0);assert.match(txt.stdout,es?/Muros netos/:/Net wall/);assert.match(txt.stdout,es?/Muros brutos/:/Gross wall/);assert.match(txt.stdout,es?/Zócalo ml/:/Skirting m/);
  console.log('AXO same-source room quantities',ax.Q,ax.covered,ax.useful,P.k,pdf.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});