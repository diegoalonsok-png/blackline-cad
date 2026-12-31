'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: US construction references from the actual AXO palette', {timeout:360000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});
  await until('window.AXO?.ready');

  const model={type:'blank',extra:[{o:'wall',x:0,y:0,p:{w:5,h:2.7,t:.22},op:[{at:0,w:1.2,sill:.9,h:1.1}]},{o:'wall',x:2.5,y:2,r:90,p:{w:4,h:2.7,t:.22}},{o:'wall',x:0,y:4,p:{w:5,h:2.7,t:.22}},{o:'wall',x:-2.5,y:2,r:90,p:{w:4,h:2.7,t:.22}},{o:'slab',x:0,y:2,z:-.2,p:{w:5,d:4,h:.2}}]};
  await ev('AXO.put('+JSON.stringify(model)+');document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheets [data-reference-palette-open]")&&document.querySelector("#sheets").sheet()?.views.length');
  const state=()=>ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();return {spec:JSON.stringify(AXO.spec),views:[...d.querySelectorAll("[data-vp-art]")].map(x=>x.getAttribute("data-vp-art")),references:s.linkedDetails.filter(x=>x.reference),all:s.linkedDetails,paper:{w:s.w,h:s.h,k:s.k,clash:s.clash,out:s.out}}})()');
  const initial=await state();assert(initial.views.length>0);assert.equal(initial.references.length,0);
  const select=(q,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(q)+');e.value='+JSON.stringify(String(v))+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const click=q=>ev('document.querySelector('+JSON.stringify(q)+').click();true');
  const {usReferenceRows}=await import('../axo/us-construction-references.mjs'),{referenceCard}=await import('../axo/reference-detail-palette.mjs');const rows=usReferenceRows();
  await click('#sheets [data-reference-palette-open]');await until('document.querySelector("#sheets [data-reference-card]")');
  await click('#sheets [data-reference-suggested]');assert.equal(await ev('[...document.querySelectorAll("#sheets [data-reference-card]")].filter(x=>x.dataset.referenceCard.startsWith("ref-us-")).length'),0);
  await select('#sheets [data-reference-category]','us');assert.deepEqual(await ev('[...document.querySelectorAll("#sheets [data-reference-card]")].map(x=>x.dataset.referenceCard)'),rows.map(q=>q.id));
  // Insert a real reference per sheet; new project each time, no accumulated overflow.
  for(let i=0;i<rows.length;i++){const item=rows[i],k=Number(item.scale.slice(2));if(i){await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');await ev('AXO.put('+JSON.stringify(model)+');document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheets [data-reference-palette-open]")&&document.querySelector("#sheets").sheet()?.views.length');await click('#sheets [data-reference-palette-open]');await until('document.querySelector("#sheets [data-reference-card]")');await select('#sheets [data-reference-category]','us')}
   const before=await state();await click('#sheets [data-reference-card='+item.id+']');await select('#sheets [data-reference-scale]',k);await click('#sheets [data-reference-insert]');await until('document.querySelector("#sheets [data-reference-detail='+item.id+']")');const after=await state();assert.equal(after.references.length,1);assert.equal(after.spec,before.spec);assert.equal(after.references[0].k,k);assert.equal(after.paper.clash,0);assert.equal(after.paper.out,0);
   const actual=await ev('(()=>{const g=document.querySelector("#sheets [data-reference-detail='+item.id+']"),p=g.querySelector("path[data-reference-layer]"),n=p.getAttribute("d").match(/-?\\d+(?:\\.\\d+)?/g).map(Number);return {count:+g.dataset.referenceEntities,length:Math.hypot(n[2]-n[0],n[3]-n[1]),text:g.textContent}})()'),expected=referenceCard({id:'x',kind:item.id,ref:'x',scale:k},item,(e,s)=>e),line=expected.prims.find(p=>p.t==='line');
   assert.equal(actual.count,item.primitives.length);assert(Math.abs(actual.length-Math.hypot(line.b[0]-line.a[0],line.b[1]-line.a[1]))<.003);assert.match(actual.text,/NOT FOR CONSTRUCTION/);assert(actual.text.includes(k===8?'1-1/2″ = 1′-0″':'3″ = 1′-0″'));
   const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');assert(printed.includes(item.id));
   const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:printed});await until('document.querySelector("[data-reference-detail]")');
   const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);const file=path.join(temp,item.id+'.pdf');fs.writeFileSync(file,pdf);
   const txt=spawnSync('pdftotext',['-raw',file,'-'],{encoding:'utf8'});assert.equal(txt.status,0,txt.stderr);assert.match(txt.stdout,/NOT FOR CONSTRUCTION/);const box=pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(box&&Math.abs(+box[1]-after.paper.w*72/25.4)<3&&Math.abs(+box[2]-after.paper.h*72/25.4)<3);
   console.log('US REFERENCE PDF',item.id,JSON.stringify({geometry:actual.count,length:actual.length,paper:after.paper,pdfBytes:pdf.length}));const output=process.env.US_DETAIL_EVIDENCE_DIR;if(output){fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,item.id+'.pdf'),pdf)}}
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
