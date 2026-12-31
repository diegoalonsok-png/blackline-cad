'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: explicit standard A-501 reference sheet', {timeout:360000},async t=>{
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

  const model={type:'blank',accessGrade:{mode:'measured',sidewalk:0,floor:.2,presentation:{region:'US',reference:'house'}},extra:[{o:'wall',x:0,y:0,p:{w:5,h:2.7,t:.22},op:[{at:0,w:1.2,sill:.9,h:1.1}]},{o:'wall',x:2.5,y:2,r:90,p:{w:4,h:2.7,t:.22}},{o:'wall',x:0,y:4,p:{w:5,h:2.7,t:.22}},{o:'wall',x:-2.5,y:2,r:90,p:{w:4,h:2.7,t:.22}},{o:'slab',x:0,y:2,z:-.2,p:{w:5,d:4,h:.2}}]};
  await ev('AXO.put('+JSON.stringify(model)+');document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheets [data-reference-palette-open]")&&document.querySelector("#sheets").sheet()?.views.length');
  const state=()=>ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();return {spec:JSON.stringify(AXO.spec),views:[...d.querySelectorAll("[data-vp-art]")].map(x=>x.getAttribute("data-vp-art")),references:s.linkedDetails.filter(x=>x.reference),all:s.linkedDetails,paper:{w:s.w,h:s.h,k:s.k,clash:s.clash,out:s.out}}})()');
  await ev('document.querySelector("#sheet-zoning-site").click();true');await until('document.querySelectorAll("#sheets [data-vp-art=site-zoning]").length===1');
  const initial=await state();assert(initial.views.length>0);assert.equal(initial.references.length,0);assert.equal(initial.views.filter(id=>id==='site-zoning').length,1);
  const select=(q,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(q)+');e.value='+JSON.stringify(String(v))+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const click=q=>ev('document.querySelector('+JSON.stringify(q)+').click();true');

  await click('#sheets [data-reference-palette-open]');await until('document.querySelector("#sheets [data-reference-card]")');
  await select('#sheets [data-reference-category]','us');assert.equal((await state()).references.length,0,'USA category never creates references automatically');
  await click('#sheets [data-reference-a501]');await until('document.querySelectorAll("#sheets [data-reference-detail]").length===4');
  const actual=await ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();return {family:s.family,name:s.name,w:s.w,h:s.h,k:s.k,clash:s.clash,out:s.out,svg:s.svg,refs:s.linkedDetails.map(r=>[r.kind,r.k]),views:s.views}})()');
  assert.equal(actual.family,'arch');assert(['E1','E'].includes(actual.name));assert.equal(actual.out,0);assert.equal(actual.clash,0);assert.deepEqual(actual.refs.map(r=>r[1]),[8,8,8,4]);assert.equal(actual.views.length,4);const captions=await ev('(()=>[...document.querySelectorAll("#sheets .bsView [data-reference-detail]")].map(g=>{const c=g.querySelector("[data-us-view-caption]"),t=c?.querySelector("[data-reference-caption]"),s=c?.querySelector("[data-us-scale]");return {number:c?.getAttribute("data-view-number"),size:+t?.getAttribute("font-size"),weight:t?.getAttribute("font-weight"),scale:s?.textContent,hatches:+g.getAttribute("data-reference-hatches")}}))()');assert.equal(captions.length,4);assert.equal(new Set(captions.map(q=>q.number)).size,4);assert(captions.every(q=>q.number&&q.size>0&&q.size===captions[0].size&&q.weight==='600'));assert.equal(captions.filter(q=>q.scale?.includes('1-1/2')).length,3);assert.equal(captions.filter(q=>q.scale?.startsWith('SCALE: 3')).length,1);console.log('A-501 region title and scale captions',captions);
  const w=actual.name==='E1'?1066.8:1219.2,h=actual.name==='E1'?762:914.4;assert(Math.abs(actual.w-w)<.1&&Math.abs(actual.h-h)<.1);assert.match(actual.svg,/A-501/);assert.match(actual.svg,/DETAILS/);assert.equal((actual.svg.match(/NOT FOR CONSTRUCTION/g)||[]).length>=4,true);assert.equal((await state()).spec,initial.spec);
  const a501=await ev('[...document.querySelectorAll("#sheets .vpPages button")].find(x=>x.textContent.includes("A-501")).textContent');assert.match(a501,/A-501/);
  // Return to original page; reference-only page did not mutate original views.
  await ev('document.querySelector("#sheets .vpPages button").click();true');await until('document.querySelectorAll("#sheets [data-reference-detail]").length===0');
  assert.equal((await state()).spec,initial.spec);const returned=await state();assert.equal(returned.views.filter(id=>id==='site-zoning').length,1);assert.equal(returned.paper.k,initial.paper.k);assert.equal(await ev('document.querySelector("#sheet-level-region").value'),"US");assert(!await ev('[...document.querySelectorAll("#sheets .bsView svg text")].some(e=>e.textContent==="PLANTAS, CORTES Y VISTAS")')); 
  await ev('[...document.querySelectorAll("#sheets .vpPages button")].find(x=>x.textContent.includes("A-501")).click();true');await until('document.querySelectorAll("#sheets [data-reference-detail]").length===4');
  const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');assert((printed.match(/data-reference-detail=/g)||[]).length===4);const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:printed});await until('document.querySelectorAll("[data-reference-detail]").length===4');
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');const f=path.join(temp,'A-501.pdf');fs.writeFileSync(f,pdf);const txt=spawnSync('pdftotext',['-raw',f,'-'],{encoding:'utf8'});assert.equal(txt.status,0);assert.match(txt.stdout,/A-501/);assert.match(txt.stdout,/NOT FOR CONSTRUCTION/);const boxes=[...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];assert(boxes.some(q=>Math.abs(+q[1]-actual.w*72/25.4)<3&&Math.abs(+q[2]-actual.h*72/25.4)<3));console.log('A-501 native standard paper and real PDF',actual.name,actual.w,actual.h,pdf.length,actual.refs);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
