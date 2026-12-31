'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO section viewport creates, edits, moves, persists and removes linked source details', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-linked-cut-'));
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});
  await until('window.AXO?.ready');
  const open=async spec=>{
   await ev('AXO.put('+JSON.stringify(spec)+');document.querySelector("#sheets-go").click();true');
   for(let i=0;i<360&&!await ev('!!document.querySelector("#sheet-construction")');i++){await ev('document.querySelector("dialog.foreman [data-do=go]")?.click();true');await sleep(125)}
   await until('document.querySelector("#sheet-construction")');
   await ev('(()=>{const c=document.querySelector("#sheets [data-view=long]");if(c&&!c.checked)c.click();return true})()');
   await until('document.querySelector("#sheets [data-vp=long]")');
  };
  const select=async id=>{
   const selector='#sheets [data-vp='+JSON.stringify(id)+']';
   const point=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.scrollIntoView({block:"center",inline:"center"});const r=e.getBoundingClientRect(),L=Math.max(5,r.x),R=Math.min(innerWidth-5,r.right),T=Math.max(5,r.y),B=Math.min(innerHeight-5,r.bottom);for(const v of [.2,.35,.65,.8,.1,.9,.5])for(const u of [.2,.35,.65,.8,.1,.9,.5]){const x=L+u*(R-L),y=T+v*(B-T);if(document.elementFromPoint(x,y)===e)return{x,y}}return {miss:true,rect:[L,T,R,B],hit:document.elementFromPoint((L+R)/2,(T+B)/2)?.outerHTML?.slice(0,150)}})()');
   assert.ok(!point.miss,'No visible viewport target '+id+' '+JSON.stringify(point));
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x:point.x,y:point.y,button:'left',buttons:1,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x,y:point.y,button:'left',buttons:0,clickCount:1});await until('document.querySelector("#sheets .vpCard")&&document.querySelector('+JSON.stringify(selector)+')?.getAttribute("stroke")==="#1f6fd6"');
  };
  const st=()=>ev('(()=>{const d=document.querySelector("#sheets"),p=d.sheet();return {views:[...d.querySelectorAll("[data-vp-art]")].map(x=>x.dataset.vpArt),refs:[...d.querySelectorAll("[data-cut-detail-ref]")].map(x=>[x.dataset.cutDetailRef,x.dataset.linkedCutSource]),cards:[...d.querySelectorAll("[data-linked-cut-detail]")].map(x=>[x.dataset.linkedCutDetail,x.textContent,x.querySelectorAll("path").length]),spec:JSON.stringify(AXO.spec),paper:{k:p.k,w:p.w,h:p.h,clash:p.clash,out:p.out}}})()');
  const add=async pref=>{
   await select('long');await until('document.querySelector("#sheets [data-cut-detail-add]")&&!document.querySelector("#sheets [data-cut-detail-add]").disabled');
   const opt=await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-candidate]"),q=[...s.options].find(x=>x.value.startsWith('+JSON.stringify(pref)+'))||s.options[0];s.value=q.value;return q.value})()');assert.ok(opt);
   await ev('document.querySelector("#sheets [data-cut-detail-add]").click();true');return opt;
  };
  const house={type:'house',p:{floors:2}};
  await open(house);let before=await st();assert.equal(before.cards.length,0);
  await select('plan0');assert.equal(await ev('!!document.querySelector("#sheets [data-cut-detail-hint]")'),false,'withdrawn initial plan hint stays absent; actual section creation remains tested');
  await add('wall-slab');await until('document.querySelector("#sheets [data-linked-cut-detail=D01]")');
  let withOne=await st();assert.ok(before.views.every(id=>withOne.views.includes(id)));assert.equal(withOne.paper.k,before.paper.k);assert.equal(withOne.paper.clash,0);assert.equal(withOne.paper.out,0);assert.equal(withOne.spec,before.spec);assert.deepEqual(withOne.refs,[['D01','long']]);assert.ok(withOne.cards[0][2]>0);
  await select('cut-detail-1');await until('document.querySelector("#sheets [data-cut-detail-title]")');
  await ev('(()=>{const t=document.querySelector("#sheets [data-cut-detail-title]");t.value="Encuentro revisado";t.dispatchEvent(new Event("change"));return true})()');
  await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-scale]");s.value="20";s.dispatchEvent(new Event("change"));return true})()');
  const afterEdit=await st();assert.match(afterEdit.cards[0][1],/Encuentro revisado/);assert.match(afterEdit.cards[0][1],/1:20/);assert.equal(afterEdit.paper.k,before.paper.k);
  const pos=()=>ev('document.querySelector("#sheets [data-vp=cut-detail-1]").getAttribute("x")');
  const old=+(await pos());await ev('document.querySelector("#sheets [data-vp=cut-detail-1]").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));true');assert.ok(Math.abs(+(await pos())-old-1)<.1);
  await ev('document.querySelector("#sheets").close();true');await until('!document.querySelector("#sheets")');
  await open(house);await until('document.querySelector("#sheets [data-linked-cut-detail=D01]")');const restored=await st();assert.match(restored.cards[0][1],/Encuentro revisado/);assert.match(restored.cards[0][1],/1:20/);assert.deepEqual(restored.refs,[['D01','long']]);
  await select('cut-detail-1');await ev('[...document.querySelectorAll("#sheets .vpCard button")].find(b=>b.textContent==="Quitar").click();true');await until('!document.querySelector("#sheets [data-linked-cut-detail]")');assert.equal((await st()).refs.length,0);
  await ev('document.querySelector("#sheets").close();true');await until('!document.querySelector("#sheets")');
  const bim={type:'blank',ground:'none',extra:[{o:'wall',p:{w:6,h:2.7,t:.2},op:[{at:-1.5,w:1.2,sill:.9,h:1.1},{at:1.5,w:.9,sill:0,h:2.1,door:true}]},{o:'slab',z:2.7,p:{w:6,d:3,h:.23}},{o:'beam',z:2.4,p:{w:6,d:.25,h:.3}},{o:'column',x:2.7,p:{s:'square',w:.3,h:2.7}},{o:'group',parts:[{t:'box',k:'footing',x:0,y:0,z:-.35,w:1.2,d:1.2,h:.35,c:4,rot:0}]}]};
  await open(bim);before=await st();assert.equal(before.cards.length,0);const k=await add('wall-slab');assert.ok(k.startsWith('wall-slab'));await until('document.querySelector("#sheets [data-linked-cut-detail=D01]")');const fkey=await add('wall-footing');assert.ok(fkey.startsWith('wall-footing'));await until('document.querySelectorAll("#sheets [data-linked-cut-detail]").length===2');
  await select('cut-detail-1');await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-scale]");s.value="20";s.dispatchEvent(new Event("change"));return true})()');
  await select('cut-detail-2');await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-scale]");s.value="50";s.dispatchEvent(new Event("change"));return true})()');
  const result=await st();assert.deepEqual(result.refs,[['D01','long'],['D02','long']]);assert.ok(result.cards.every(q=>q[2]>0&&q[1].includes('no apto para obra')));assert.equal(result.spec,before.spec);assert.equal(result.paper.k,before.paper.k);assert.equal(result.paper.clash,0);assert.match(result.cards.find(x=>x[0]==='D01')[1],/1:20/);assert.match(result.cards.find(x=>x[0]==='D02')[1],/1:50/);
  // Independent library geometry must never claim a project reference. Both native CAD files must be present.
  await select('long');await until('document.querySelector("#sheets [data-cut-detail-library]")');
  const urls=await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-library]");if(s.options.length!==20)throw Error("Expected 10 verified static and 10 generated catalogue entries");s.value="wall-footing";s.dispatchEvent(new Event("change"));return [document.querySelector("#sheets [data-cut-library-dxf]").href,document.querySelector("#sheets [data-cut-library-dwg]").href]})()');
  assert.match(urls[0],/wall-footing\.dxf$/);assert.match(urls[1],/wall-footing\.dwg$/);const dx=await(await fetch(urls[0])).text(),dw=Buffer.from(await(await fetch(urls[1])).arrayBuffer());assert.match(dx,/SOLO EJEMPLO/);assert.match(dw.subarray(0,6).toString(),/^AC10\d\d$/);
  await ev('document.querySelector("#sheets [data-cut-library-add]").click();true');await until('document.querySelector("#sheets [data-library-example]")');
  await select('cut-detail-3');await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-scale]");s.value="50";s.dispatchEvent(new Event("change"));return true})()');
  const catalog=await st();assert.equal(catalog.cards.length,3);assert.match(catalog.cards.find(x=>x[0]==='D03')[1],/Encuentro muro \/ fundación/);assert.match(catalog.cards.find(x=>x[0]==='D03')[1],/Solo ejemplo/);assert.match(catalog.cards.find(x=>x[0]==='D03')[1],/1:50/);assert.deepEqual(catalog.refs,result.refs);assert.equal(catalog.spec,before.spec);
  assert.ok(await ev('!!document.querySelector("#sheets [data-cut-detail-download=dwg]")'));
  const download=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#sheets [data-cut-detail-download=dxf]").click();return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');assert.match(download,/SOLO EJEMPLO/);assert.match(download,/\$INSUNITS\r\n70\r\n6/);
  // A linked reference marker must be close to the actual cut anchor and inside paper.
  // The wall-span array must never be used as the numeric drawing width (NaN→0).
  const markers=await ev('(()=>{const svg=document.querySelector("#sheets [data-cut-detail-ref]").ownerSVGElement,vb=svg.viewBox.baseVal;return {paper:[vb.x,vb.y,vb.width,vb.height],points:[...svg.querySelectorAll("[data-cut-detail-ref]")].map(g=>[...g.querySelectorAll("circle")].map(c=>[+c.getAttribute("cx"),+c.getAttribute("cy"),+c.getAttribute("r")]))}})()');assert.equal(markers.points.length,2);for(const [a,b] of markers.points){const [x,y,w,h]=markers.paper;assert.ok(b.every(Number.isFinite)&&b[0]-b[2]>x&&b[1]-b[2]>y&&b[0]+b[2]<x+w&&b[1]+b[2]<y+h,'linked badge within paper '+JSON.stringify(b));assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<20,'badge near cut intersection '+JSON.stringify([a,b]));}
  const exported=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Descargar SVG").click();return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');assert.equal((exported.match(/data-linked-cut-detail=/g)||[]).length,3);assert.equal((exported.match(/data-cut-detail-ref=/g)||[]).length,2);assert.match(exported,/Referencia D01[^<]*1:20/);assert.match(exported,/Referencia D02[^<]*1:50/);
  // The ten new generated examples are independent native vector details. Their download
  // is dynamic, while the original ten audited static links stay unchanged.
  await select('long');await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-library]");s.value="wall-paving";s.dispatchEvent(new Event("change"));return true})()');
  assert.match(await ev('document.querySelector("#sheets [data-cut-library-dxf]").href'),/#$/);
  const generated=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#sheets [data-cut-library-dxf]").dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');
  assert.match(generated,/A-PAVING-CUT-HATCH/);assert.match(generated,/A-WALL/);assert.match(generated,/\$INSUNITS\r\n70\r\n6/);assert.match(generated,/\r\nINSERT\r\n/);assert.match(generated,/SOLO EJEMPLO/);
  await ev('(()=>{window.__detailDWG=null;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;window.__detailRestore=()=>{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click};URL.createObjectURL=b=>{window.__detailDWG=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};document.querySelector("#sheets [data-cut-library-dwg]").dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));return true})()');
  await until('window.__detailDWG instanceof Blob');const generatedDWG=await ev('(async()=>{const b=window.__detailDWG;window.__detailRestore();return Array.from(new Uint8Array(await b.arrayBuffer()))})()');const dwgBytes=Buffer.from(generatedDWG);assert.match(dwgBytes.subarray(0,6).toString(),/^AC10\d\d$/);assert.ok(dwgBytes.length>1000);
  await ev('document.querySelector("#sheets [data-cut-library-add]").click();true');await until('document.querySelectorAll("#sheets [data-linked-cut-detail]").length===4');
  await select('cut-detail-4');await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-scale]");s.value="50";s.dispatchEvent(new Event("change"));return true})()');
  const expanded=await st();assert.equal(expanded.cards.length,4);assert.match(expanded.cards.find(x=>x[0]==='D04')[1],/Encuentro muro \/ solado/);assert.match(expanded.cards.find(x=>x[0]==='D04')[1],/Trama de superficie cortada/);assert.match(expanded.cards.find(x=>x[0]==='D04')[1],/1:50/);assert.deepEqual(expanded.refs,result.refs);assert.equal(expanded.spec,before.spec);assert.equal(expanded.paper.clash,0);
  await ev('document.querySelector("#sheets").close();true');await until('!document.querySelector("#sheets")');await open(bim);await until('document.querySelectorAll("#sheets [data-linked-cut-detail]").length===4');
  const again=await st();assert.match(again.cards.find(x=>x[0]==='D04')[1],/1:50/);assert.equal(again.spec,before.spec);assert.deepEqual(again.refs,result.refs);
  await select('cut-detail-4');const editable=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#sheets [data-cut-detail-download=dxf]").click();return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');assert.match(editable,/A-PAVING-CUT-HATCH/);assert.match(editable,/\r\nINSERT\r\n/);
  const proof=process.env.BLACKLINE_CUT_DETAIL_EVIDENCE_DIR;if(proof){fs.mkdirSync(proof,{recursive:true});fs.writeFileSync(path.join(proof,'new-detail-1-50.dxf'),editable);fs.writeFileSync(path.join(proof,'new-detail-1-20.dxf'),generated);fs.writeFileSync(path.join(proof,'new-detail-1-20.dwg'),dwgBytes);}
  await ev('[...document.querySelectorAll("#sheets .vpCard button")].find(b=>b.textContent==="Quitar").click();true');await until('document.querySelectorAll("#sheets [data-linked-cut-detail]").length===3');assert.equal((await st()).spec,before.spec);
  // Insert again before PDF export to prove the generated detail survives print geometry.
  await select('long');await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-library]");s.value="wall-paving";s.dispatchEvent(new Event("change"));document.querySelector("#sheets [data-cut-library-add]").click();return true})()');await until('document.querySelectorAll("#sheets [data-linked-cut-detail]").length===4');await select('cut-detail-5');await ev('(()=>{const s=document.querySelector("#sheets [data-cut-detail-scale]");s.value="50";s.dispatchEvent(new Event("change"));return true})()');const finalSheet=await st();assert.equal(finalSheet.paper.clash,0);assert.match(finalSheet.cards.find(x=>x[0]==='D05')[1],/1:50/);
  const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),stub=()=>{const w=f.contentWindow;w.focus=()=>{};w.print=()=>w.dispatchEvent(new w.Event("afterprint"))};f.addEventListener("load",stub);stub();return f.srcdoc})()');assert.equal((printed.match(/data-linked-cut-detail=/g)||[]).length,4);assert.match(printed,/@page\{size:/);
  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});await until('document.querySelectorAll("[data-linked-cut-detail]").length===4');const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(pdf.data.length>3000);const media=Buffer.from(pdf.data,'base64').toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert.ok(media,'PDF physical size');assert.ok(Math.abs(+media[1]-finalSheet.paper.w*72/25.4)<3&&Math.abs(+media[2]-finalSheet.paper.h*72/25.4)<3,'PDF uses composed paper mm');
  if(proof)fs.writeFileSync(path.join(proof,'expanded-cut-details.pdf'),Buffer.from(pdf.data,'base64'));
  assert.deepEqual(errors.filter(s=>s.includes('cut-details')||s.includes('sheets.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
