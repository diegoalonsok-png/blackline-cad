'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO model construction details are optional and export source geometry', {timeout:300000},async t=>{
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
  const model={type:'blank',extra:[{o:'stair',x:3,y:2,p:{h:2.4,measured:true,d:.28,w:1.1}},{o:'slab',p:{w:4,d:5,h:.24}},{o:'column',p:{w:.3,d:.3,h:3}},{o:'beam',p:{w:3,d:.3,h:.4},z:2.8},{o:'group',parts:[{t:'box',k:'footing',x:0,y:0,z:-1,w:1.2,d:1.2,h:.35,c:4,rot:0}]}]};
  const open=async spec=>{await open_(spec);await ready()};
  const open_=async spec=>{await ev('AXO.put('+JSON.stringify(spec)+');document.querySelector("#sheets-go").click();true');let go='[...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="Dibujar igual"&&b.offsetParent!==null)';await until('document.querySelector("#sheet-construction")||('+go+')');if(await ev(go)){await ev('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Dibujar igual"&&b.offsetParent!==null).click();true');console.log('Confirmed the actual Foreman dialog without changing stock geometry')};await until('document.querySelector("#sheet-construction")')};
  const ready=()=>until('typeof document.querySelector("#sheets")?.sheet==="function"&&!document.querySelector("#sheets .host[inert]")');
  const state=()=>ev('({views:[...document.querySelectorAll("#sheets [data-vp-art]")].map(x=>x.getAttribute("data-vp-art")),details:[...document.querySelectorAll("#sheets [data-construction-detail]")].map(x=>[x.dataset.constructionDetail,x.textContent,x.querySelectorAll("path").length]),pressed:document.querySelector("#sheet-construction").getAttribute("aria-pressed"),spec:JSON.stringify(AXO.spec),paper:(()=>{const {w,h,k,clash,out}=document.querySelector("#sheets").sheet();return {w,h,k,clash,out}})()})');
  await open(model);const initial=await state();assert.equal(initial.pressed,'false');assert.equal(initial.details.length,0);assert.ok(initial.views.length);
  await ev('document.querySelector("#sheet-construction").click();true');await until('document.querySelectorAll("#sheets [data-construction-detail]").length===5');
  const on=await state();assert.equal(on.pressed,'true');assert.equal(on.spec,initial.spec);assert.ok(initial.views.every(id=>on.views.includes(id)));assert.equal(on.paper.k,initial.paper.k);assert.equal(on.paper.clash,0);assert.equal(on.paper.out,0);assert.ok(on.paper.w*on.paper.h>=initial.paper.w*initial.paper.h);
  for(const [kind,txt,paths] of on.details){assert.ok(paths>0,kind);assert.match(txt,/no apto para obra/)}
  assert.match(on.details.find(d=>d[0]==='slab')[1],/Espesor modelado: 0.24 m/);
  assert.match(on.details.find(d=>d[0]==='stair')[1],/Huella\/contrahuella modelada: 0.28/);
  await ev('document.querySelector("#sheets [data-construction-kind=footing]").click();true');assert.equal((await state()).details.length,4);
  await ev('document.querySelector("#sheets [data-construction-kind=footing]").click();true');assert.equal((await state()).details.length,5);
  const exported=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Descargar SVG").click();return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');
  assert.equal((exported.match(/data-construction-detail=/g)||[]).length,5);assert.match(exported,/no apto para obra/);
  const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');assert.equal((printed.match(/data-construction-detail=/g)||[]).length,5);assert.match(printed,/@page\{size:/);
  await ev('document.querySelector("#sheet-construction").click();true');assert.equal((await state()).details.length,0);assert.equal((await state()).spec,initial.spec);
  await ev('document.querySelector("#sheets").close();true');await until('!document.querySelector("#sheets")');
  await open({type:'blank',extra:[{o:'group',parts:[{t:'mesh',k:'line',polys:[[[0,0,0],[5,0,0],[5,.01,0],[0,.01,0]]],c:1}]}]});
  const flat=await state();assert.equal(flat.details.length,0);assert.equal(await ev('document.querySelector("#sheet-construction").disabled'),true);assert.equal(await ev('document.querySelectorAll("#sheets input[data-construction-kind]").length'),0);
  await ev('document.querySelector("#sheet-construction").click();true');assert.equal((await state()).details.length,0);assert.equal((await state()).spec,flat.spec);assert.equal(await ev('document.querySelector("#sheets [data-model-detail-missing]").textContent.includes("No se insertan detalles sin geometría")'),true);
  // New actual library remains available from the missing-source panel.
  assert.equal(await ev('Array.from(document.querySelectorAll("#sheets button")).some(b=>b.textContent==="Abrir biblioteca de detalles")'),true);
  await ev('document.querySelector("#sheets").close();true');await until('!document.querySelector("#sheets")');
  // A real native parametric two-storey model contains a complete stair flight;
  // one grouped candidate, not one card per tread. Other missing structure is
  // never printed as text-only placeholder.
  await open({type:'house',p:{w:15,d:10,floors:2,beds:3,fh:2.9,pool:false,roof:false}});
  const house=await state();assert.equal(house.details.length,0);
  await ev('document.querySelector("#sheet-construction").click();true');await until('document.querySelector("#sheets [data-construction-detail=stair]")');
  const stairChoices=await ev('document.querySelector("#sheets [data-construction-kind=stair]").closest(".row").querySelectorAll("option").length');assert.equal(stairChoices,1);
  const houseOn=await state();assert(houseOn.details.every(d=>d[2]>0));assert.equal(houseOn.spec,house.spec);assert.equal(houseOn.paper.k,house.paper.k);assert.equal(houseOn.paper.clash,0);assert.equal(houseOn.paper.out,0);
  assert.match(houseOn.details.find(d=>d[0]==='stair')[1],/1:25/);assert.match(houseOn.details.find(d=>d[0]==='stair')[1],/Huellas modeladas: 15/);
  assert.deepEqual(await ev('[...document.querySelectorAll("#sheets input[data-construction-kind]")].map(x=>x.dataset.constructionKind)'),['stair','slab']);
  // Click the actual selected stair viewport as a user does; focus alone
  // does not always select a paper viewport.
  const hit=await ev('(()=>{const e=document.querySelector("#sheets [data-vp=construction-stair]");if(!e)throw Error("Actual stair viewport missing");e.scrollIntoView({block:"nearest",inline:"nearest"});const b=e.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2,w:b.width,h:b.height}})()');assert(hit.w>0&&hit.h>0);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:hit.x,y:hit.y,button:'left',buttons:1,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:hit.x,y:hit.y,button:'left',buttons:0,clickCount:1});await until('document.querySelector("#sheets [data-stair-detail-scale]")');assert.equal(await ev('+document.querySelector("#sheets [data-stair-detail-scale]").value'),25);
  await ev('(()=>{const e=document.querySelector("#sheets [data-stair-detail-scale]");e.value="50";e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const scaled=await state();assert.match(scaled.details.find(d=>d[0]==='stair')[1],/1:50/);assert.equal(scaled.spec,house.spec);assert.equal(scaled.paper.k,house.paper.k);assert.equal(scaled.paper.out,0);assert.equal(scaled.paper.clash,0);
  const housePrinted=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');
  assert.equal((housePrinted.match(/data-construction-detail=/g)||[]).length,houseOn.details.length);assert.doesNotMatch(housePrinted,/No se supone una forma/);console.log("NATIVE STAIR SOURCE QA",JSON.stringify({stairChoices,details:houseOn.details.map(q=>[q[0],q[2]]),paper:houseOn.paper,sourceUnchanged:houseOn.spec===house.spec}));
  const oldTree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:oldTree.frameTree.frame.id,html:housePrinted});const housePdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(housePdf.length>10000);const media=housePdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(media&&Math.abs(+media[1]-scaled.paper.w*72/25.4)<3&&Math.abs(+media[2]-scaled.paper.h*72/25.4)<3);console.log('NATIVE STAIR PDF',housePdf.length,scaled.paper);const out=process.env.NATIVE_DETAIL_EVIDENCE_DIR;if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'native-two-level.pdf'),housePdf)}

  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});await until('document.querySelectorAll("[data-construction-detail]").length===5');const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(pdf.data.length>3000);
  assert.deepEqual(errors.filter(s=>s.includes('construction-details')||s.includes('sheets.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
