'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO native window/door section detail viewports keep physical scales and original model', {timeout:240000},async t=>{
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
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});
  await until('window.AXO?.ready');
  const spec={type:'blank',extra:[{o:'wall',x:0,y:-2,p:{w:6,h:2.8,t:.24},op:[{at:-1.5,w:1.2,sill:.85,h:1.15,st:'panes'},{at:1.2,w:.92,sill:0,h:2.1,door:true,st:'plain'}]},{o:'wall',x:3,y:0,r:90,p:{w:4,h:2.8,t:.31},op:[{at:0,w:1.8,sill:.7,h:1.4,st:'sliding'}]},{o:'wall',x:0,y:2,p:{w:6,h:2.8,t:.24}},{o:'wall',x:-3,y:0,r:90,p:{w:4,h:2.8,t:.24}},{o:'slab',x:0,y:0,z:-.2,p:{w:6,d:4,h:.2}}]};
  await ev('AXO.put('+JSON.stringify(spec)+');true');const source=()=>ev('JSON.stringify({spec:AXO.spec,parts:AXO.model.parts})'),initial=await source();
  // Opening Sheets runs the existing Foreman and determines automatic door swings.
  // Predict that exact review against detached copies; do not exclude any model fields.
  const expectedReview=await ev('(async()=>{const m=JSON.parse(JSON.stringify(AXO.model)),s=JSON.parse(JSON.stringify(AXO.spec)),S=await import("/axo/sheets.mjs?v=46"),F=await import("/axo/foreman.mjs");S.inspect(m,s,F,S.levelsOf(m,s));return JSON.stringify({spec:s,parts:m.parts})})()');
  assert.equal(JSON.stringify(JSON.parse(expectedReview).spec),JSON.stringify(JSON.parse(initial).spec),'pre-existing Foreman review must not mutate source spec');
  await ev('document.querySelector("#sheets-go").click();true');const foreman='[...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Dibujar igual"&&b.offsetParent!==null)';await until('document.querySelector("#sheets [data-reference-palette-open]")||('+foreman+')');if(await ev(foreman))await ev('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Dibujar igual"&&b.offsetParent!==null).click();true');
  await until('document.querySelector("#sheets [data-vp^=plan]")');
  const before=await source();assert.equal(before,expectedReview,'actual sheet entry may only perform the exact existing detached Foreman review');
  console.log('OPENING SECTION ENTRY REVIEW',JSON.stringify({automaticDoorNormalization:initial!==before,fullModelAfterReviewMatches:true}));
  const select=(q,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(q)+');e.value='+JSON.stringify(String(v))+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()'),click=q=>ev('document.querySelector('+JSON.stringify(q)+').click();true');
  const pointer=async selector=>{const hit=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e)throw Error("Missing actual viewport "+'+JSON.stringify(selector)+');e.scrollIntoView({block:"nearest",inline:"nearest"});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}})()');assert(hit.w>0&&hit.h>0);await call('Input.dispatchMouseEvent',{type:'mousePressed',x:hit.x,y:hit.y,button:'left',buttons:1,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:hit.x,y:hit.y,button:'left',buttons:0,clickCount:1})};
  const pickPlan=async()=>{await pointer('#sheets [data-vp^=plan]');await until('document.querySelector("#sheets [data-opening-detail-candidate]")')};await pickPlan();
  const ops=await ev('[...document.querySelector("#sheets [data-opening-detail-candidate]").options].map(o=>[o.value,o.textContent])');
  assert.equal(ops.length,3);assert(ops.some(q=>q[1].includes("1.2 × 1.15")));assert(ops.some(q=>q[1].includes("0.92 × 2.1")));assert(ops.some(q=>q[1].includes("1.8 × 1.4")));
  const keys=ops.map(q=>q[0]),choice='#sheets [data-opening-detail-candidate]',kind='#sheets [data-opening-detail-kind]',add='#sheets [data-opening-detail-add]';
  const part=ops.find(q=>q[1].includes("1.2 × 1.15"))[0],door=ops.find(q=>q[1].includes("0.92 × 2.1"))[0],wide=ops.find(q=>q[1].includes("1.8 × 1.4"))[0];
  const model=await ev('JSON.parse(JSON.stringify(AXO.model))'),{hostedOpenings,openingDetailCard}=await import('../axo/opening-detail-viewport.mjs'),o=hostedOpenings(model).find(q=>q.key===part);
  const rendered=key=>ev('(()=>{const g=document.querySelector("#sheets [data-opening-detail="+JSON.stringify('+JSON.stringify(key)+')+"]"),p=g.querySelector("path[data-opening-layer]"),a=p.getAttribute("d").match(/-?\\d+(?:\\.\\d+)?/g).map(Number);return {scale:+g.dataset.openingScale,type:g.dataset.openingType,kind:g.dataset.openingKind,first:Math.hypot(a[2]-a[0],a[3]-a[1]),count:g.querySelectorAll("path[data-opening-layer]").length,text:g.textContent}})()');
  await select(choice,part);assert.deepEqual(await ev('[...document.querySelector("#sheets [data-opening-detail-kind]").options].map(x=>x.value)'),['vertical','head','sill','horizontal','jamb-left','jamb-right']);await click(add);await until('document.querySelector("#sheets [data-opening-detail="+JSON.stringify('+JSON.stringify(part)+')+"]")');
  const first=await rendered(part);assert.equal(first.scale,50);assert.equal(first.type,'vertical');assert(first.count>8);assert.match(first.text,/No es un detalle ejecutivo/);assert.equal(await source(),before);
  const pickDetail=async key=>{const id=await ev('(()=>{const art=document.querySelector("#sheets [data-opening-detail="+JSON.stringify('+JSON.stringify(key)+')+"]"),p=art.closest("[data-vp-art]");return p?.getAttribute("data-vp-art")})()');assert(id);await pointer('#sheets [data-vp='+JSON.stringify(id)+']');await until('document.querySelector("#sheets [data-opening-detail-type]")')};
  await pickDetail(part);await select('#sheets [data-cut-detail-scale]',15);let enlarged=await rendered(part);assert.equal(enlarged.scale,15);assert(Math.abs(enlarged.first/first.first-50/15)<.002);await select('#sheets [data-opening-detail-type]','head');let changed=await rendered(part);assert.equal(changed.type,'head');assert.equal(changed.scale,15);
  const compare=(actual,key,type,k)=>{const O=hostedOpenings(model).find(v=>v.key===key),C=openingDetailCard({id:'x',ref:'x',scale:k,openingType:type},O,model,(a,b)=>b),l=C.prims.find(p=>p.t==='line');assert.equal(actual.count,C.geometryCount);assert(Math.abs(actual.first-Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1]))<.002)};
  compare(changed,part,'head',15);
  await pickPlan();await select(choice,door);assert.deepEqual(await ev('[...document.querySelector("#sheets [data-opening-detail-kind]").options].map(x=>x.value)'),['vertical','head','threshold','horizontal','jamb-left','jamb-right']);await select(kind,'threshold');await click(add);await until('document.querySelector("#sheets [data-opening-detail="+JSON.stringify('+JSON.stringify(door)+')+"]")');await pickDetail(door);await select('#sheets [data-cut-detail-scale]',10);const D=await rendered(door);assert.equal(D.kind,'door');assert.equal(D.type,'threshold');assert.equal(D.scale,10);compare(D,door,'threshold',10);
  await pickPlan();await select(choice,wide);await select(kind,'jamb-right');await click(add);await until('document.querySelector("#sheets [data-opening-detail="+JSON.stringify('+JSON.stringify(wide)+')+"]")');await pickDetail(wide);await select('#sheets [data-cut-detail-scale]',20);const W=await rendered(wide);assert.equal(W.kind,'window');assert.equal(W.type,'jamb-right');assert.equal(W.scale,20);compare(W,wide,'jamb-right',20);
  const state=await ev('(()=>{const s=document.querySelector("#sheets").sheet();return {w:s.w,h:s.h,k:s.k,clash:s.clash,out:s.out,model:s.linkedDetails.filter(q=>q.opening)}})()');assert.equal(state.model.length,3);assert.equal(state.clash,0);assert.equal(state.out,0);assert.equal(await source(),before);
  console.log('OPENING SECTION ACTUAL EVIDENCE',JSON.stringify({original:first,head:changed,threshold:D,jamb:W,paper:{w:state.w,h:state.h,k:state.k},sourceUnchanged:true}));
  const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');
  assert.equal((printed.match(/data-opening-detail=/g)||[]).length,3);assert.match(printed,/data-opening-type="head"/);assert.match(printed,/data-opening-scale="10"/);assert.match(printed,/data-opening-type="jamb-right"/);
  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});await until('document.querySelectorAll("[data-opening-detail]").length===3');const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);const media=pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(media&&Math.abs(+media[1]-state.w*72/25.4)<3&&Math.abs(+media[2]-state.h*72/25.4)<3);const dir=process.env.OPENING_DETAIL_EVIDENCE_DIR;if(dir){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'opening-details.pdf'),pdf)}console.log('OPENING SECTION PDF',pdf.length,state.w,state.h);
  assert.deepEqual(errors.filter(e=>/opening-detail-viewport|sheets.mjs/.test(e)),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
