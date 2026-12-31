'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Casa Gabriela stock initial sheet contains only checked architectural views and text schedules, printed at real scale', {timeout:240000},async t=>{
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
  await call('Page.navigate',{url:base+'/styles/?lang=es'});await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
  await ev('(async()=>{const text=await (await fetch("/assets/ambientes/v1/amb-casa-2p-01.dxf")).text();await STYLES_APP.open(new File([text],"Casa Gabriela.dxf"),true);return true})()');await until('STYLES_APP.last&&document.querySelector("#sheet svg")');
  await ev('document.querySelector("#multi-sheet").click();true');const D='document.querySelector("#styles-sheet-frame").contentDocument',F='document.querySelector("#styles-sheet-frame").contentWindow';
  await until('document.querySelector("#styles-sheet-frame")&&'+D+'.querySelector("#sheets[open]")?.sheet?.()');
  const source=await ev('(async()=>{const F=await import("/axo/ficha.mjs?v=2"),a='+F+'.AXO,D=F.readHouse(a.model,a.spec),o=D.levels.flatMap(l=>l.ops).filter(o=>!o.void);return {z:D.levels.map(l=>l.z),windows:o.filter(o=>!o.door).length,doors:o.filter(o=>o.door).length}})()');
  console.log("Gabriela source",JSON.stringify(source));assert.equal(source.windows,17);assert.equal(source.doors,13);assert.ok(source.z.some(z=>Math.abs(z-3.2)<.03));
  const pages=await ev('(()=>{const d='+D+'.querySelector("#sheets"),p=d.pages()||[d.sheet()];return p.map(q=>{const t=document.createElement("div");t.innerHTML=q.svg;return {name:q.name,w:q.w,h:q.h,views:q.views,ids:[...t.querySelectorAll("[data-vp-art]")].map(g=>g.dataset.vpArt),k:q.k,clash:q.clash,out:q.out,card:[...t.querySelectorAll("[data-joinery-card]")].map(x=>({id:x.getAttribute("data-joinery-card"),n:+x.getAttribute("data-joinery-count"),kind:x.getAttribute("data-joinery-kind"),text:x.textContent})),list:t.querySelectorAll("[data-joinery-list]").length,det:[...t.querySelectorAll("[data-construction-detail]")].map(g=>({kind:g.getAttribute("data-construction-detail"),text:g.textContent})),references:[...t.querySelectorAll("[data-reference-detail]")].map(g=>g.textContent),cut:[...t.querySelectorAll("[data-vp-art=long],[data-vp-art=cross]")].map(g=>g.textContent)}})})()');
  console.log("Gabriela clean sheets",JSON.stringify(pages));assert.ok(pages.length>=1&&pages.every(p=>!p.clash&&!p.out&&['A4','A3','A2','A1','A0'].includes(p.name)),JSON.stringify(pages));
  const all=pages.flatMap(p=>p.ids),expected=['plan0','plan1','long','cross','front','right','back','left','axon'];for(const id of expected)assert.equal(all.filter(v=>v===id).length,1,'one requested viewport '+id);assert.equal(all.filter(v=>v.startsWith('axon')).length,1,'no duplicate perspective');
  assert.ok(pages.every(p=>p.k===100));assert.ok(pages.some(p=>p.list));assert.ok(pages.some(p=>p.views.some(v=>/FICHA DE DATOS/i.test(v))));assert.equal(pages.flatMap(p=>p.card).length,0);assert.equal(pages.flatMap(p=>p.det).length,0);assert.equal(pages.flatMap(p=>p.references).length,0);
  assert.ok(pages.every(p=>p.cut.every(q=>q.includes("1:100"))));
  const printState=await ev('(()=>{const d='+D+'.querySelector("#sheets"),q=d.sheet(),b=[...d.querySelectorAll("footer button")].find(x=>/print or save|imprimir o guardar/i.test(x.textContent));b.click();const f=[...'+D+'.querySelectorAll("iframe[srcdoc]")].at(-1);return {w:q.w,h:q.h,html:f.srcdoc}})()');assert.equal((printState.html.match(/data-sheet-paper/g)||[]).length,pages.length);assert.ok(!/data-joinery-card=|data-construction-detail=|data-reference-detail=/.test(printState.html));assert.ok(printState.html.includes("@page"));
  // Ordinary new sheet: explicit checked categories only, fixed physical scale,
  // no gratuitous details; an expressly selected A0 remains A0.
  await ev(D+'.querySelector("#sheets").close();true');const ids=['plan0','plan1','long','cross','front','right','back','left','axon'];
  await ev(F+'.AXO.sheet({auto:true,scale:100,only:'+JSON.stringify(ids)+'},{open:true}).then(q=>q?.k)');await until(D+'.querySelector("#sheets[open]")?.sheet?.()');
  const ordinary=await ev('(()=>{const d='+D+'.querySelector("#sheets"),s=d.sheet();return {ids:[...d.querySelectorAll("[data-vp-art]")].map(x=>x.dataset.vpArt),checked:[...d.querySelectorAll("[data-view]:checked")].map(x=>x.dataset.view),w:s.w,h:s.h,k:s.k,out:s.out,clash:s.clash,svg:s.svg}})()');
  assert.deepEqual(ordinary.ids.slice().sort(),ids.slice().sort());assert.deepEqual(ordinary.checked.slice().sort(),ids.slice().sort());assert.equal(ordinary.k,100);assert.equal(ordinary.out,0);assert.equal(ordinary.clash,0);assert.ok(!/data-linked-cut-detail=|data-construction-detail=|data-reference-detail=/.test(ordinary.svg));assert.ok(ordinary.w*ordinary.h<=1189*841);
  await ev(D+'.querySelector("#sheets").close();true');await ev(F+'.AXO.sheet({auto:true,name:"A0",scale:100,only:["plan0","front"]},{open:true}).then(q=>q?.k)');await until(D+'.querySelector("#sheets[open]")?.sheet?.()');assert.equal(await ev(D+'.querySelector("#sheets").sheet().name'),'A0');assert.equal(await ev(D+'.querySelector("#sheets").sheet().k'),100);
  await ev(D+'.querySelector("#sheets").close();true');await ev(F+'.AXO.sheet({handoffPreset:true,embeddedHouseData:true,initialData:true},{open:true}).then(q=>q?.k)');
  // In the same real project explicitly insert a library item, then reopen.
  await ev(D+'.querySelector("#sheets [data-reference-palette-open]").click();true');await until(D+'.querySelector("#sheets [data-reference-card=det-02]")');
  await ev(D+'.querySelector("#sheets [data-reference-card=det-02]").click();'+D+'.querySelector("#sheets [data-reference-insert]").click();true');
  await until(D+'.querySelector("#sheets [data-reference-detail]")');
  const manual=await ev(D+'.querySelector("#sheets").sheet().linkedDetails.filter(q=>q.reference).map(q=>[q.kind,q.k])');assert.equal(manual.length,1);assert.equal(manual[0][0],'det-02');
  await ev(D+'.querySelector("#sheets").close();true');await ev(F+'.AXO.sheet({handoffPreset:true,embeddedHouseData:true,initialData:true},{open:true}).then(q=>q?.k)');
  await until(D+'.querySelector("#sheets[open] [data-reference-detail]")');
  assert.deepEqual(await ev(D+'.querySelector("#sheets").sheet().linkedDetails.filter(q=>q.reference).map(q=>[q.kind,q.k])'),manual);
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const doc=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:doc.frameTree.frame.id,html:printState.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64'),raw=bytes.toString('latin1');const boxes=[...raw.matchAll(/\/Type\s*\/Page\b(?:(?!endobj)[\s\S])*?\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];assert.equal(boxes.length,pages.length);
  if(process.env.AXO_STANDARD_SHEET_EVIDENCE){fs.mkdirSync(process.env.AXO_STANDARD_SHEET_EVIDENCE,{recursive:true});fs.writeFileSync(path.join(process.env.AXO_STANDARD_SHEET_EVIDENCE,'gabriela-clean-initial.pdf'),bytes)}
  boxes.forEach((box,i)=>{assert.ok(Math.abs(+box[1]-pages[i].w*72/25.4)<4&&Math.abs(+box[2]-pages[i].h*72/25.4)<4,"physical sheet "+(i+1));});
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
