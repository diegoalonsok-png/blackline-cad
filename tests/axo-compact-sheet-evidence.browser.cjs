'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Casa Gabriela exact 2-level stock handoff, compact sheet 2 of joinery/data, mixed-size PDF', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-a1-handoff-'));
 const baselineFiles=new Map();for(const p of ['axo/sheets.mjs','axo/handoff-joinery.mjs']){const g=spawnSync('git',['show','010158f51ed8b9add790d0511db7b2db05aea336:'+p],{cwd:root,encoding:'utf8',maxBuffer:4e6});assert.equal(g.status,0,g.stderr);baselineFiles.set('/'+p,g.stdout)}
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(req.headers.host.startsWith('localhost:')&&baselineFiles.has(p)){res.setHeader('Content-Type','application/javascript');res.end(baselineFiles.get(p));return}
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
  await call('Page.navigate',{url:base.replace('127.0.0.1','localhost')+'/styles/?lang=es'});await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
  await ev('(async()=>{const text=await (await fetch("/assets/ambientes/v1/amb-casa-2p-01.dxf")).text();await STYLES_APP.open(new File([text],"Casa Gabriela.dxf"),true);return true})()');await until('STYLES_APP.last&&document.querySelector("#sheet svg")');
  await ev('document.querySelector("#multi-sheet").click();true');const D='document.querySelector("#styles-sheet-frame").contentDocument',F='document.querySelector("#styles-sheet-frame").contentWindow';
  await until('document.querySelector("#styles-sheet-frame")&&'+D+'.querySelector("#sheets[open]")?.sheet?.()');
  // Explicit classic preset preserves the measured legacy compact-packing contract; new default three-sheet behavior has separate actual entry tests.
  await ev(F+'.AXO.sheet({handoffPreset:true,embeddedHouseData:true,initialData:true,sheetSet:"classic"},{open:true}).then(q=>q?.k)');
  const baseline=await ev('(()=>'+D+'.querySelector("#sheets").pages().map(q=>({name:q.name,w:q.w,h:q.h,k:q.k,views:q.views,clash:q.clash,out:q.out})))()');console.log("Gabriela baseline formats",JSON.stringify(baseline));assert.ok(baseline.every(p=>!p.clash&&!p.out));
  await call('Page.navigate',{url:base+'/styles/?lang=es'});await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
  await ev('(async()=>{const text=await (await fetch("/assets/ambientes/v1/amb-casa-2p-01.dxf")).text();await STYLES_APP.open(new File([text],"Casa Gabriela.dxf"),true);return true})()');await until('STYLES_APP.last&&document.querySelector("#sheet svg")');
  await ev('document.querySelector("#multi-sheet").click();true');
  await until('document.querySelector("#styles-sheet-frame")&&'+D+'.querySelector("#sheets[open]")?.sheet?.()');
  // Explicit classic preset preserves the measured legacy compact-packing contract; new default three-sheet behavior has separate actual entry tests.
  await ev(F+'.AXO.sheet({handoffPreset:true,embeddedHouseData:true,initialData:true,sheetSet:"classic"},{open:true}).then(q=>q?.k)');
  const source=await ev('(async()=>{const F=await import("/axo/ficha.mjs?v=2"),a='+F+'.AXO,D=F.readHouse(a.model,a.spec),o=D.levels.flatMap(l=>l.ops).filter(o=>!o.void);return {z:D.levels.map(l=>l.z),windows:o.filter(o=>!o.door).length,doors:o.filter(o=>o.door).length}})()');
  console.log("Gabriela source",JSON.stringify(source));assert.equal(source.windows,17);assert.equal(source.doors,13);assert.ok(source.z.some(z=>Math.abs(z-3.2)<.03));
  const pages=await ev('(()=>{const d='+D+'.querySelector("#sheets"),p=d.pages();return p.map(q=>{const t=document.createElement("div");t.innerHTML=q.svg;return {name:q.name,w:q.w,h:q.h,views:q.views,k:q.k,clash:q.clash,out:q.out,card:[...t.querySelectorAll("[data-joinery-card]")].map(x=>({id:x.getAttribute("data-joinery-card"),n:+x.getAttribute("data-joinery-count"),kind:x.getAttribute("data-joinery-kind"),text:x.textContent})),list:t.querySelectorAll("[data-joinery-list]").length,det:[...t.querySelectorAll("[data-construction-detail]")].map(g=>({kind:g.getAttribute("data-construction-detail"),text:g.textContent})),cut:[...t.querySelectorAll("[data-vp-art=long],[data-vp-art=cross]")].map(g=>g.textContent)}})})()');
  console.log("Gabriela compact sheets",JSON.stringify(pages));assert.equal(pages.length,baseline.length);for(let i=0;i<pages.length;i++){assert.ok(pages[i].w*pages[i].h<=baseline[i].w*baseline[i].h,"no page enlarged");assert.deepEqual([...pages[i].views].sort(),[...baseline[i].views].sort());assert.equal(pages[i].k,baseline[i].k,"physical scale unchanged")}const gabrielaSmaller=pages.some((p,i)=>p.w*p.h<baseline[i].w*baseline[i].h);assert.ok(pages.length>=2&&pages.every(p=>!p.clash&&!p.out));assert.ok(!pages[0].card.length&&pages[1].card.length&&pages[1].list);assert.ok(pages[1].w*pages[1].h<pages[0].w*pages[0].h,"documentation sheet physically smaller");
  assert.ok(pages[1].views.some(v=>/FICHA DE DATOS/i.test(v))&&pages[1].views.filter(v=>/DATOS DE AMBIENTES/i.test(v)).length>=2&&pages[1].views.some(v=>/NOTAS DE MEDICI/i.test(v)));
  assert.ok(!pages.flatMap(p=>p.det).some(q=>q.kind==='slab'),'no autogenerated sparse slab card');assert.ok(pages.some(p=>p.det.some(d=>d.kind==='stair'&&/1:(25|50)/.test(d.text))),'source stair with explicit 1:25 or 1:50');
  const cards=pages.flatMap(p=>p.card);assert.equal(new Set(cards.map(c=>c.id)).size,20);assert.equal(cards.length,20);assert.equal(cards.filter(c=>c.kind==="window").reduce((n,c)=>n+c.n,0),17);assert.equal(cards.filter(c=>c.kind==="door").reduce((n,c)=>n+c.n,0),13);assert.ok(cards.every(c=>c.text.includes("Cant. "+c.n)));
  assert.ok(!pages[1].views.some(v=>/^(planta baja|planta alta|corte|fachada|axonometr)/i.test(v)));
  await ev(D+'.querySelectorAll("#sheets .vpPages button")[1].click();true');await until(D+'.querySelector("#sheets [data-joinery-card]")');
  const pos=await ev('(()=>{const d='+D+'.querySelector("#sheets"),g=d.querySelector("[data-joinery-card]"),id=g.closest("[data-vp-art]").getAttribute("data-vp-art"),q=d.querySelector("[data-vp="+id+"]"),r=q.getBoundingClientRect(),f=document.querySelector("#styles-sheet-frame").getBoundingClientRect();return {id,x:f.left+r.left+r.width/2,y:f.top+r.top+r.height/2}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',x:pos.x,y:pos.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:pos.x,y:pos.y,button:'left',clickCount:1});await until(D+'.querySelector("#sheets .vpCard")');assert.ok(await ev(D+'.querySelector("#sheets .vpCard").textContent.includes("1:50")'));
  const printState=await ev('(()=>{const d='+D+'.querySelector("#sheets"),q=d.sheet(),b=[...d.querySelectorAll("footer button")].find(x=>/print or save|imprimir o guardar/i.test(x.textContent));b.click();const f=[...'+D+'.querySelectorAll("iframe[srcdoc]")].at(-1);return {w:q.w,h:q.h,html:f.srcdoc,active:d.querySelector(".vpPages [aria-pressed=true]").textContent}})()');assert.ok(printState.active.includes("2"));assert.equal((printState.html.match(/data-sheet-paper/g)||[]).length,pages.length);assert.ok(printState.html.includes("@page blsheet0"));
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const doc=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:doc.frameTree.frame.id,html:printState.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64'),raw=bytes.toString('latin1');const boxes=[...raw.matchAll(/\/Type\s*\/Page\b(?:(?!endobj)[\s\S])*?\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];assert.equal(boxes.length,pages.length);
  boxes.forEach((box,i)=>{assert.ok(Math.abs(+box[1]-pages[i].w*72/25.4)<4&&Math.abs(+box[2]-pages[i].h*72/25.4)<4,"physical sheet "+(i+1));});

  const sparse=async(origin,path)=>{await call('Page.navigate',{url:origin+'/styles/?lang=es'});await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
   await ev('(async()=>{const p='+JSON.stringify(path)+',M=await import("/assets/stock-layers.mjs"),s=await M.stockText(await fetch(p),p);await STYLES_APP.open(new File([s],"Compact stock.dxf"),true);return true})()');
   await ev('document.querySelector("#multi-sheet").click();true');await until('document.querySelector("#styles-sheet-frame")&&'+D+'.querySelector("#sheets[open]")?.sheet?.()');
  // Explicit classic preset preserves the measured legacy compact-packing contract; new default three-sheet behavior has separate actual entry tests.
  await ev(F+'.AXO.sheet({handoffPreset:true,embeddedHouseData:true,initialData:true,sheetSet:"classic"},{open:true}).then(q=>q?.k)');
   return ev('(()=>{const d='+D+',a=d.querySelector("#sheets"),p=a.pages()||[a.sheet()];const rows=p.map((q,i)=>{a.querySelectorAll(".vpPages button")[i]?.click();const r=[...a.querySelectorAll("[data-vp]")].map(e=>({id:e.dataset.vp,x:+e.getAttribute("x"),y:+e.getAttribute("y"),w:+e.getAttribute("width"),h:+e.getAttribute("height")}));const t=document.createElement("div");t.innerHTML=q.svg;return {name:q.name,w:q.w,h:q.h,k:q.k,views:q.views,clash:q.clash,out:q.out,rects:r,cards:[...t.querySelectorAll("[data-joinery-card]")].map(g=>({id:g.dataset.joineryCard,n:g.dataset.joineryCount,text:g.textContent})),tables:t.querySelectorAll("[data-schedule]").length}});a.querySelectorAll(".vpPages button")[0]?.click();return rows})()')
  };
  let improved=gabrielaSmaller;
  for(const path of ['/styles/example.dxf','/assets/arq-tipologias/v1/T-3D-L-110a.dxf.gz']){
   const x=await sparse(base.replace('127.0.0.1','localhost'),path),y=await sparse(base,path);console.log('Sparse paper A/B',JSON.stringify({path,baseline:x,candidate:y}));
   assert.equal(y.length,x.length);for(let i=0;i<y.length;i++){const p=y[i],q=x[i];assert.ok(!p.clash&&!p.out);assert.ok(p.w*p.h<=q.w*q.h);assert.equal(p.k,q.k);assert.deepEqual([...p.views].sort(),[...q.views].sort());assert.deepEqual(p.cards.slice().sort((a,b)=>a.id.localeCompare(b.id)),q.cards.slice().sort((a,b)=>a.id.localeCompare(b.id)));if(p.w*p.h<q.w*q.h)improved=true}
   const m=await ev('(()=>{const d='+D+'.querySelector("#sheets"),b=[...d.querySelectorAll("footer button")].find(x=>/print or save|imprimir o guardar/i.test(x.textContent));b.click();return [...'+D+'.querySelectorAll("iframe[srcdoc]")].at(-1).srcdoc})()');await call('Page.navigate',{url:'about:blank'});const f=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:f.frameTree.frame.id,html:m});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),raw=Buffer.from(pdf.data,'base64').toString('latin1'),boxes=[...raw.matchAll(/\/Type\s*\/Page\b(?:(?!endobj)[\s\S])*?\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];assert.equal(boxes.length,y.length);boxes.forEach((box,i)=>{assert.ok(Math.abs(+box[1]-y[i].w*72/25.4)<4&&Math.abs(+box[2]-y[i].h*72/25.4)<4)});
  }
  assert.ok(improved,'at least one real source obtains a smaller standard sheet without reducing scales');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
