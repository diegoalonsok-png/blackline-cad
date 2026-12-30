'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO movable detail palette inserts independent scaled reference viewports', {timeout:360000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-construction-'));
 const asset=path.join(root,'assets/detalles/v1/index.json');assert.ok(fs.existsSync(asset),'Exact developed catalogue is required');
 const items=JSON.parse(fs.readFileSync(asset,'utf8')),item=items[1],catalogId=item.id,windows=JSON.parse(fs.readFileSync(path.join(root,'assets/arq-details/v1/window-door-reference-details.json'),'utf8')).items,{MATURE_IDS,LEGACY_IDS}=await import('../axo/reference-detail-sources.mjs'),richIds=[...items,...windows].map(q=>q.id).concat(MATURE_IDS.map(id=>'arq-detail-'+id));assert.equal(items.length,12);assert.equal(catalogId,'det-02');
 console.log('REFERENCE FIXTURE','actual shared catalogue',catalogId);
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

  const model={type:'blank',extra:[{o:'wall',x:0,y:0,p:{w:5,h:2.7,t:.22},op:[{at:0,w:1.2,sill:.9,h:1.1}]},{o:'wall',x:2.5,y:2,r:90,p:{w:4,h:2.7,t:.22}},{o:'wall',x:0,y:4,p:{w:5,h:2.7,t:.22}},{o:'wall',x:-2.5,y:2,r:90,p:{w:4,h:2.7,t:.22}},{o:'slab',x:0,y:2,z:-.2,p:{w:5,d:4,h:.2}}]};
  await ev('AXO.put('+JSON.stringify(model)+');document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheets [data-reference-palette-open]")&&document.querySelector("#sheets").sheet()?.views.length');
  const state=()=>ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();return {spec:JSON.stringify(AXO.spec),views:[...d.querySelectorAll("[data-vp-art]")].map(x=>x.getAttribute("data-vp-art")),references:s.linkedDetails.filter(x=>x.reference),all:s.linkedDetails,paper:{w:s.w,h:s.h,k:s.k,clash:s.clash,out:s.out}}})()');
  const initial=await state();assert(initial.views.length>0);assert.equal(initial.references.length,0);
  const select=(q,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(q)+');e.value='+JSON.stringify(String(v))+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const click=q=>ev('document.querySelector('+JSON.stringify(q)+').click();true');
  assert.equal(await ev('document.querySelector("#sheets [data-reference-palette-open]").textContent'),'Biblioteca de detalles constructivos');assert.equal(await ev('document.querySelector("#sheet-construction").textContent'),'Generar desde el modelo');await click('#sheets [data-reference-palette-open]');await until('document.querySelector("#sheets [data-reference-card]")');
  assert.deepEqual(await ev('[...document.querySelectorAll("#sheets [data-reference-card]")].slice(0,3).map(x=>x.dataset.referenceCard)'),['det-01','det-02','det-03']);assert.deepEqual(await ev('[...document.querySelectorAll("#sheets [data-reference-card]")].map(x=>x.dataset.referenceCard)'),richIds);
  const suggestionIds=()=>ev('[...document.querySelectorAll("#sheets [data-reference-card]")].map(x=>x.dataset.referenceCard)');
  await click('#sheets [data-reference-suggested]');assert.deepEqual(new Set(await suggestionIds()),new Set(['det-04','det-05','ref-alu-vertical-section']));assert.equal((await state()).references.length,0,'suggestions never insert automatically');assert.equal(await ev('[...document.querySelector("#sheets [data-reference-scale]").options].some(q=>q.value==="15")'),true);
  await select('#sheets [data-reference-category]','rich');
  assert.ok(await ev('document.querySelector("#sheets [data-reference-carousel]").scrollWidth>document.querySelector("#sheets [data-reference-carousel]").clientWidth'));
  assert.ok(await ev('(()=>{const a=document.querySelector("#sheets [data-reference-palette]"),foot=a.querySelector("[data-reference-insert]"),b=a.getBoundingClientRect(),x=foot.getBoundingClientRect(),labels=[...a.querySelectorAll("[data-reference-card] strong")];return x.bottom<=b.bottom&&labels.every(l=>getComputedStyle(l).whiteSpace==="normal"&&l.scrollWidth<=l.clientWidth+1)})()'),'footer and wrapped card titles fit actual palette');
  await click('#sheets [data-reference-arrow="right"]');await until('document.querySelector("#sheets [data-reference-carousel]").scrollLeft>100');
  await click('#sheets [data-reference-arrow="left"]');await until('document.querySelector("#sheets [data-reference-carousel]").scrollLeft<3');
  await select('#sheets [data-reference-category]','model');assert.equal(await ev('document.querySelectorAll("#sheets [data-reference-card]").length'),10);await select('#sheets [data-reference-category]','legacy');assert.deepEqual(await ev('[...document.querySelectorAll("#sheets [data-reference-card]")].map(x=>x.dataset.referenceCard)'),LEGACY_IDS.map(id=>'arq-detail-'+id));assert.equal(await ev('document.querySelector("#sheets [data-reference-insert]").disabled'),true);assert.ok(await ev('document.querySelector("#sheets [data-reference-palette] [data-reference-dxf]").href.includes(".dxf")'));await select('#sheets [data-reference-category]','rich');assert.deepEqual(await ev('[...document.querySelectorAll("#sheets [data-reference-card]")].map(x=>x.dataset.referenceCard)'),richIds);
  assert.equal(await ev('getComputedStyle(document.querySelector("#sheets [data-reference-palette]")).resize'),'both');
  const region=()=>ev('(()=>{const r=document.querySelector("#sheets [data-reference-palette]").getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()');
  const rect=await region(),header=await ev('(()=>{const r=document.querySelector("#sheets [data-reference-palette-drag]").getBoundingClientRect();return [r.x+12,r.y+r.height/2]})()');
  const pointer=async(type,x,y)=>call('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
  await pointer('mousePressed',...header);await pointer('mouseMoved',header[0]-120,header[1]+25);await pointer('mouseReleased',header[0]-120,header[1]+25);
  const moved=await region();assert(Math.abs(moved[0]-rect[0])>80,'floating panel actually moves');assert.notEqual(moved[1],rect[1]);
  const br=[moved[0]+moved[2]-3,moved[1]+moved[3]-3];await pointer('mousePressed',...br);await pointer('mouseMoved',br[0]+65,br[1]+25);await pointer('mouseReleased',br[0]+65,br[1]+25);const resized=await region();assert(resized[2]>moved[2]+30,'native palette resize grip moves');
  await ev('(()=>{const e=document.querySelector("#sheets [data-reference-search]");e.value='+JSON.stringify(catalogId)+';e.dispatchEvent(new Event("input",{bubbles:true}));return true})()');
  assert.equal(await ev('document.querySelectorAll("#sheets [data-reference-card]").length'),1);
  await click('#sheets [data-reference-card="det-02"]');await select('#sheets [data-reference-scale]',20);
  await until('document.querySelector("#sheets [data-reference-card] img").complete&&document.querySelector("#sheets [data-reference-card] img").naturalWidth>0');
  assert.ok(await ev('document.querySelector("#sheets [data-reference-card] img").getAttribute("src").includes("/assets/detalles/v1/det-02.svg")'));
  const dxf=await ev('document.querySelector("#sheets [data-reference-palette] [data-reference-dxf]").getAttribute("href")');assert.equal(dxf,item.url);
  const dwg=await ev('document.querySelector("#sheets [data-reference-palette] [data-reference-dwg]").getAttribute("href")');assert.equal(dwg,item.dwg);const dwgHeader=await ev('(async()=>{const r=await fetch('+JSON.stringify(dwg)+');const b=await r.arrayBuffer();return new TextDecoder().decode(b.slice(0,6))})()');assert.match(dwgHeader,/^AC10/);
  {const src=await ev('(async()=>{const r=await fetch('+JSON.stringify(dxf)+');return r.ok?(await r.text()).slice(0,1000):""})()');assert.match(src,/SECTION/)}
  await click('#sheets [data-reference-insert]');await until('document.querySelector("#sheets [data-reference-detail]")');
  const added=await state();assert.equal(added.references.length,1);assert.equal(added.references[0].kind,catalogId);assert.equal(added.references[0].k,20);assert.equal(added.references[0].available,true);assert.equal(added.spec,initial.spec);assert.equal(added.paper.k,initial.paper.k);assert.equal(added.paper.clash,0);assert.equal(added.paper.out,0);assert(initial.views.every(x=>added.views.includes(x)));
  const id=added.references[0].id;
  assert.ok(await ev('document.querySelector("#sheets [data-reference-detail]").textContent.includes("no apta para obra")'));assert.equal(await ev('+document.querySelector("#sheets [data-reference-detail]").dataset.referenceEntities'),141);assert.equal(await ev('+document.querySelector("#sheets [data-reference-detail]").dataset.referenceHatches'),34);assert.ok(await ev('document.querySelectorAll("#sheets [data-reference-fill]").length>10&&document.querySelectorAll("#sheets [data-reference-hatch]").length>10'));assert.match(await ev('document.querySelector("#sheets [data-reference-detail]").textContent'),/cielorraso/i);
  await click('#sheets [data-reference-palette] button[title]');await until('document.querySelector("#sheets [data-reference-palette]").hidden');
  const pick=()=>ev('(()=>{const e=document.querySelector("#sheets [data-vp='+id+']");e?.focus();return !!e})()');assert(await pick());
  await until('document.querySelector("#sheets [data-cut-detail-scale]")');
  await select('#sheets [data-cut-detail-scale]',50);
  await ev('(()=>{const e=document.querySelector("#sheets [data-cut-detail-title]");e.value="DETALLE DE PRUEBA";e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const edited=await state();assert.equal(edited.references[0].k,50);assert.equal(edited.references[0].title,'DETALLE DE PRUEBA');assert.equal(edited.spec,initial.spec);assert.equal(edited.paper.k,initial.paper.k);
  const frame=()=>ev('(()=>{const e=document.querySelector("#sheets [data-vp='+id+']");e.scrollIntoView({block:"nearest",inline:"nearest"});const r=e.getBoundingClientRect();return {x:+e.getAttribute("x"),y:+e.getAttribute("y"),sx:r.x+r.width/2,sy:r.y+r.height/2}})()');
  const p=await frame();await pointer('mousePressed',p.sx,p.sy);await pointer('mouseMoved',p.sx+18,p.sy+12);await pointer('mouseReleased',p.sx+18,p.sy+12);
  const q=await frame();assert(Math.abs(q.x-p.x)+Math.abs(q.y-p.y)>1,'inserted reference viewport really moves');
  if((await state()).paper.clash){await ev('Array.from(document.querySelectorAll("#sheets button")).find(x=>x.textContent==="Acomodar de nuevo")?.click();true')}
  const current=await state();assert.equal(current.spec,initial.spec);assert.equal(current.references[0].k,50);assert.equal(current.paper.out,0);assert.equal(current.paper.clash,0);
  const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');
  assert.match(printed,/data-reference-detail=/);assert.match(printed,/data-reference-hatch=/);assert.match(printed,/data-reference-fill=/);assert.match(printed,/DETALLE DE PRUEBA/);assert.match(printed,/1:50/);assert.doesNotMatch(printed,/data-reference-palette=/);
  // Remove through the same real selected viewport's keyboard path.
  await pick();await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Delete',code:'Delete',windowsVirtualKeyCode:46});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Delete',code:'Delete',windowsVirtualKeyCode:46});
  await until('!document.querySelector("#sheets [data-reference-detail]")');const removed=await state();assert.equal(removed.references.length,0);assert.equal(removed.spec,initial.spec);assert(initial.views.every(x=>removed.views.includes(x)));
   // Deletion only changes paper-space visibility. The same reference must return with exact scale, title and source, then disappear again.
   await call('Input.dispatchKeyEvent',{type:'keyDown',key:'z',code:'KeyZ',modifiers:2,windowsVirtualKeyCode:90});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'z',code:'KeyZ',modifiers:2,windowsVirtualKeyCode:90});await until('document.querySelector("#sheets [data-reference-detail]")');
   const restored=await state();assert.equal(restored.references.length,1);assert.deepEqual(restored.references[0],current.references[0]);assert.equal(restored.spec,initial.spec);assert.equal(restored.paper.k,current.paper.k);
   await call('Input.dispatchKeyEvent',{type:'keyDown',key:'y',code:'KeyY',modifiers:2,windowsVirtualKeyCode:89});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'y',code:'KeyY',modifiers:2,windowsVirtualKeyCode:89});await until('!document.querySelector("#sheets [data-reference-detail]")');const again=await state();assert.equal(again.references.length,0);assert.equal(again.spec,initial.spec);console.log("Reference actual Delete, undo, redo",JSON.stringify({removed:removed.references.length,restored:restored.references[0],redo:again.references.length}));
  // Actual model opening supports schematic wall/window suggestions, not a
  // specific assembly inference; add two independent native references at 1:10/1:15.
  await click('#sheets [data-reference-palette-open]');await click('#sheets [data-reference-suggested]');assert.deepEqual(new Set(await suggestionIds()),new Set(['det-04','det-05','ref-alu-vertical-section']));
  await click('#sheets [data-reference-card=det-04]');assert.equal(await ev('+document.querySelector("#sheets [data-reference-scale]").value'),10);await click('#sheets [data-reference-insert]');await until('document.querySelector("#sheets [data-reference-detail=det-04]")');
  await click('#sheets [data-reference-suggested]');assert(!((await suggestionIds()).includes('det-04')),'already inserted reference is not suggested twice');await click('#sheets [data-reference-card=ref-alu-vertical-section]');assert.equal(await ev('+document.querySelector("#sheets [data-reference-scale]").value'),15);await click('#sheets [data-reference-insert]');await until('document.querySelector("#sheets [data-reference-detail=ref-alu-vertical-section]")');
  const suggestions=await state();assert.deepEqual(suggestions.references.map(q=>[q.kind,q.k]),[['det-04',10],['ref-alu-vertical-section',15]]);assert.equal(suggestions.spec,initial.spec);assert.equal(suggestions.paper.k,initial.paper.k);assert.equal(suggestions.paper.clash,0);assert.equal(suggestions.paper.out,0);
  const p15=await ev('(()=>{const g=document.querySelector("#sheets [data-reference-detail=ref-alu-vertical-section]"),p=g.querySelector("path[data-reference-layer]"),m=p.getAttribute("d").match(/-?\\d+(?:\\.\\d+)?/g).map(Number);return {length:Math.hypot(m[2]-m[0],m[3]-m[1]),text:g.textContent}})()');
  const S15=await import('../axo/reference-detail-palette.mjs'),G15=S15.parseReferenceDetails(JSON.parse(fs.readFileSync(path.join(root,'assets/arq-details/v1/window-door-reference-details.json'),'utf8'))).find(q=>q.id==='ref-alu-vertical-section'),C15=S15.referenceCard({id:'test',kind:G15.id,ref:'test',scale:15},G15,(e,s)=>s),L15=C15.prims.find(q=>q.t==='line');assert(Math.abs(p15.length-Math.hypot(L15.b[0]-L15.a[0],L15.b[1]-L15.a[1]))<.003,'1:15 physical line length');assert.match(p15.text,/1:15/);
  await click('#sheets [data-reference-palette] button[title]');const id15=suggestions.references.find(q=>q.k===15).id;await ev('document.querySelector("#sheets [data-vp='+id15+']").focus();true');await until('document.querySelector("#sheets [data-cut-detail-scale]")');assert.equal(await ev('+document.querySelector("#sheets [data-cut-detail-scale]").value'),15);
  const printedSuggested=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');assert.match(printedSuggested,/Referencia independiente de catálogo · 1:10/);assert.match(printedSuggested,/Referencia independiente de catálogo · 1:15/);
  console.log('SUGGESTED ARCHITECTURAL DETAILS',JSON.stringify({items:suggestions.references.map(q=>[q.kind,q.k]),unchanged:suggestions.spec===initial.spec,paper:suggestions.paper,physicalLineMM:p15.length}));
  // A new flat drawing has no modeled stairs, slabs, beams, columns or
  // foundations. The original catalogue remains independent of the model.
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  const flat={type:'blank',extra:[{o:'group',parts:[{t:'mesh',k:'line',polys:[[[0,0,0],[5,0,0],[5,.01,0],[0,.01,0]]],c:1}]}]};
  await ev('AXO.put('+JSON.stringify(flat)+');document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheet-construction")&&document.querySelector("#sheets").sheet()?.views.length');
  const flatBefore=await state();
  assert.equal(await ev('document.querySelector("#sheet-construction").disabled&&document.querySelector("#sheet-construction").hidden'),true);assert.equal(await ev('document.querySelectorAll("#sheets [data-construction-kind]").length'),0);assert.ok(await ev('document.querySelector("#sheets [data-model-detail-missing]").textContent.includes("No se insertan detalles sin geometría")'));
  await click('#sheets [data-reference-palette-open]');await until('document.querySelector("#sheets [data-reference-card=det-01]")');await click('#sheets [data-reference-suggested]');assert.equal((await suggestionIds()).length,0,'flat model cannot invent a suggestion');await select('#sheets [data-reference-category]','rich');await click('#sheets [data-reference-card=det-01]');await select('#sheets [data-reference-scale]',50);await click('#sheets [data-reference-insert]');
  await until('document.querySelector("#sheets [data-reference-detail=det-01]")');
  const flatAfter=await state();assert.equal(flatAfter.references[0].kind,'det-01');assert.equal(flatAfter.references[0].k,50);assert.equal(flatAfter.spec,flatBefore.spec);assert.equal(flatAfter.paper.clash,0);assert.equal(flatAfter.paper.out,0);
  assert.equal(await ev('document.querySelectorAll("#sheets [data-construction-detail]").length'),0);assert.equal(await ev('document.querySelectorAll("#sheets [data-cut-detail-ref]").length'),0);
  assert.equal(await ev('+document.querySelector("#sheets [data-reference-detail=det-01]").dataset.referenceEntities'),140);
  await select('#sheets [data-reference-category]','windows');assert.deepEqual(await ev('[...document.querySelectorAll("#sheets [data-reference-card]")].map(x=>x.dataset.referenceCard)'),windows.map(q=>q.id));assert(windows.some(q=>q.id==='ref-door-operation-typologies'));await click('#sheets [data-reference-card=ref-door-operation-typologies]');await select('#sheets [data-reference-scale]',50);await click('#sheets [data-reference-insert]');await until('document.querySelector("#sheets [data-reference-detail=ref-door-operation-typologies]")');
  const two=await state();assert.equal(two.references.length,2);assert.equal(two.spec,flatBefore.spec);assert.equal(two.paper.clash,0);assert.equal(two.paper.out,0);assert.ok(two.references.some(x=>x.kind==='ref-door-operation-typologies'&&x.k===50));assert.equal(await ev('document.querySelectorAll("#sheets [data-cut-detail-ref]").length'),0);
  console.log('FLAT SOURCE EVIDENCE',JSON.stringify({modelDetailSources:0,references:two.references.map(x=>[x.kind,x.k]),sourceUnchanged:two.spec===flatBefore.spec}));
  // Remove the D-series control card, then insert every original user-reference
  // drawing into the same real AXO sheet. All eight source geometries remain
  // independently editable, at 1:20 for the seven and 1:50 for the chart.
  const d01=two.references.find(q=>q.kind==='det-01').id;
  await click('#sheets [data-reference-palette] button[title]');const d01Rect=await ev('(()=>{const e=document.querySelector("#sheets [data-vp='+d01+']");e.scrollIntoView({block:"nearest",inline:"nearest"});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()');await pointer('mousePressed',...d01Rect);await pointer('mouseReleased',...d01Rect);await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Delete',code:'Delete',windowsVirtualKeyCode:46});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Delete',code:'Delete',windowsVirtualKeyCode:46});await until('!document.querySelector("#sheets [data-reference-detail=det-01]")');await click('#sheets [data-reference-palette-open]');await select('#sheets [data-reference-category]','windows');
  for(const item of windows.filter(q=>q.id!=='ref-door-operation-typologies')){
   await click('#sheets [data-reference-card="'+item.id+'"]');await select('#sheets [data-reference-scale]',20);await click('#sheets [data-reference-insert]');
   await until('document.querySelector("#sheets [data-reference-detail='+item.id+']")');
  }
  const eight=await state();assert.equal(eight.references.length,windows.length);assert.equal(eight.spec,flatBefore.spec);assert.equal(eight.paper.clash,0);assert.equal(eight.paper.out,0);assert.equal(eight.paper.k,flatBefore.paper.k);
  const {parseReferenceDetails,referenceCard,minimumTextMM}=await import('../axo/reference-detail-palette.mjs'),geometry=parseReferenceDetails(JSON.parse(fs.readFileSync(path.join(root,'assets/arq-details/v1/window-door-reference-details.json'),'utf8')));
  const dimensions=await ev('[...document.querySelectorAll("#sheets [data-reference-detail]")].map(g=>{const paths=[...g.querySelectorAll("path[data-reference-layer]")],circles=[...g.querySelectorAll("circle[data-reference-layer]")],n=paths[0].getAttribute("d").match(/-?\\d+(?:\\.\\d+)?/g).map(Number);return {id:g.dataset.referenceDetail,count:paths.length+circles.length,length:Math.hypot(n[2]-n[0],n[3]-n[1]),minText:Math.min(...[...g.querySelectorAll("text[data-reference-layer]")].map(x=>+x.getAttribute("font-size"))),small:g.textContent.includes("Textos de origen pequeños"),label:g.textContent}})');
  for(const item of geometry){const k=item.id==='ref-door-operation-typologies'?50:20,r=eight.references.find(q=>q.kind===item.id),actual=dimensions.find(x=>x.id===item.id),expected=referenceCard({id:'x',kind:item.id,ref:'x',scale:k},item,(e,s)=>s),line=expected.prims.find(p=>p.t==='line');
   assert.equal(r.k,k);assert.equal(actual.count,expected.geometryCount,item.id+' retains source segments/circles');assert(Math.abs(actual.length-Math.hypot(line.b[0]-line.a[0],line.b[1]-line.a[1]))<.003,item.id+' physical paper segment');
   assert(Math.abs(actual.minText-minimumTextMM(item,k))<.001,item.id+' source annotation height');assert.equal(actual.small,actual.minText<1.5,item.id+' explicit small label warning');assert.ok(actual.label.includes(item.es));
  }
  const printedEight=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');
  assert.equal((printedEight.match(/data-reference-detail=/g)||[]).length,windows.length);assert.doesNotMatch(printedEight,/data-reference-palette=/);
  console.log('ALL EIGHT SOURCE SCALE EVIDENCE',JSON.stringify({paper:eight.paper,items:dimensions.map(({id,count,length,minText,small})=>({id,count,length,minText,small}))}));
  const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:printed});await until('document.querySelector("[data-reference-detail]")');
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);
  const box=pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(box&&Math.abs(+box[1]-current.paper.w*72/25.4)<3&&Math.abs(+box[2]-current.paper.h*72/25.4)<3);
  console.log('REFERENCE PALETTE EVIDENCE',JSON.stringify({catalogId,actualAsset:true,initial:initial.paper,added:added.paper,edited:edited.paper,moved:{x:q.x-p.x,y:q.y-p.y},pdfBytes:pdf.length}));
  const output=process.env.REFERENCE_PALETTE_EVIDENCE_DIR;if(output){fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'reference-palette.pdf'),pdf)}
  const suggestTree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:suggestTree.frameTree.frame.id,html:printedSuggested});await until('document.querySelectorAll("[data-reference-detail]").length===2');const suggestedPdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');const suggestedMedia=suggestedPdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(suggestedMedia&&Math.abs(+suggestedMedia[1]-suggestions.paper.w*72/25.4)<3&&Math.abs(+suggestedMedia[2]-suggestions.paper.h*72/25.4)<3);if(output)fs.writeFileSync(path.join(output,'reference-suggested-10-15.pdf'),suggestedPdf);console.log('SUGGESTED PDF EVIDENCE',suggestedPdf.length,suggestions.paper);
  const secondTree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:secondTree.frameTree.frame.id,html:printedEight});await until('document.querySelectorAll("[data-reference-detail]").length==='+windows.length);
  const allPdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(allPdf.length>30000);
  const media=allPdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(media&&Math.abs(+media[1]-eight.paper.w*72/25.4)<3&&Math.abs(+media[2]-eight.paper.h*72/25.4)<3);
  const inspectDir=output||temp,pdfPath=path.join(inspectDir,'reference-all-eight.pdf'),rasterPrefix=path.join(inspectDir,'reference-all-eight');fs.writeFileSync(pdfPath,allPdf);
  const txt=spawnSync('pdftotext',['-raw',pdfPath,'-'],{encoding:'utf8'});assert.equal(txt.status,0,txt.stderr);const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
  for(const item of windows)assert(norm(txt.stdout).includes(norm(item.es)),item.id+' original reference title extracted from actual PDF');assert(norm(txt.stdout).includes(norm('Textos de origen pequeños')),'small physical text warning is printed');
  const render=spawnSync('pdftoppm',['-r','120','-png','-singlefile',pdfPath,rasterPrefix],{encoding:'utf8'});assert.equal(render.status,0,render.stderr);const png=fs.readFileSync(rasterPrefix+'.png');assert(png.length>10000);
  assert(Math.abs(png.readUInt32BE(16)-eight.paper.w*120/25.4)<3&&Math.abs(png.readUInt32BE(20)-eight.paper.h*120/25.4)<3,'actual raster page corresponds to physical PDF paper');
  console.log('ALL EIGHT PDF EVIDENCE',JSON.stringify({bytes:allPdf.length,paper:eight.paper,raster:[png.readUInt32BE(16),png.readUInt32BE(20)],textExtracted:windows.length}));
  assert.deepEqual(errors.filter(s=>s.includes('reference-detail-palette')||s.includes('sheets.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
