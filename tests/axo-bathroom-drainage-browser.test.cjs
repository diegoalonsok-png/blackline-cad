'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO bathroom drainage source detail and true cut, two scales and printed colour', {timeout:420000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  // Deliberately schematic original fixture. Separate source layers and tags; no design/route calculations.
  const raw={type:'blank',ground:'none',levels:[{n:'PB',z:0}],roomLabels:[{x:-2,y:0,z:0,s:'BAÑO'},{x:2,y:0,z:0,s:'ESTAR'}],extra:[
   {o:'slab',x:0,y:0,z:-.2,p:{w:8,d:6,h:.2}},
   ...[{x:0,y:-3,r:0,w:8},{x:0,y:3,r:0,w:8},{x:-4,y:0,r:90,w:6},{x:4,y:0,r:90,w:6},{x:0,y:0,r:90,w:6}].map(q=>({o:'wall',x:q.x,y:q.y,r:q.r,z:0,p:{w:q.w,t:.2,h:2.7}})),
   {o:'wc',x:-3,y:-1.8,p:{w:.38,d:.65}},{o:'basin',x:-2.2,y:-1.8,p:{w:.9,d:.5}},{o:'shower',x:-3,y:1.8,p:{w:.95,d:.95}},
   {o:'group',l:'MEP source',z:0,parts:[{t:'bar',k:'line',a:[-3,-1,0.006],b:[-1,-1,0.006],s:.012,c:2,lay:'MEP AGUAS RESIDUALES'},{t:'bar',k:'line',a:[-1,-1,0.006],b:[-1,0,0.006],s:.012,c:2,lay:'MEP AGUAS RESIDUALES'},{t:'bar',k:'line',a:[-1,0,0.006],b:[2,0,0.006],s:.012,c:2,lay:'MEP CLOACAL TRONCAL'}]},
   {o:'water',l:'MEP CLOACAL TRONCAL',x:-1,y:0,z:0,pts:[[0,-2.5],[0,2.5]],p:{w:.10,z:.2}}
  ]};
  await ev('(async()=>{const M=await import("./mep-symbols.mjs?v=1"),q='+JSON.stringify(raw)+';q.extra.push(M.mepSymbolGroup({kind:"run",system:"sewer",role:"branch",lengthM:2,diameterM:.1,id:"bath-test-run",tag:"TEST 2m"},{x:-2,y:1,z:0}));AXO.put(q);AXO.ed.see("model");true})()');
  await until('AXO.model.parts.some(p=>p.lay==="MEP AGUAS RESIDUALES")');
  const original=await ev('JSON.stringify(AXO.spec)');
  const click=sel=>ev('document.querySelector('+JSON.stringify(sel)+').click();true');
  const set=(selector,value)=>ev('(()=>{const x=document.querySelector('+JSON.stringify(selector)+');x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  const select=async id=>{const sel=JSON.stringify('#sheets [data-vp="'+id+'"]');await until('document.querySelector('+sel+')');const p=await ev('(()=>{const e=document.querySelector('+sel+');e.scrollIntoView({block:"center",inline:"center"});const b=e.getBoundingClientRect();for(const yy of [.2,.34,.66,.8,.12,.88,.5])for(const xx of [.2,.34,.66,.8,.12,.88,.5]){const x=b.x+b.width*xx,y=b.y+b.height*yy;if(document.elementFromPoint(x,y)===e)return{x,y}}return null})()');assert.ok(p,'actual plan hit');await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});await until('document.querySelector("#sheets [data-viewport-title]")')};
  const open=()=>ev('document.querySelector("#sheet-auto").click();true');
  await open();await until('document.querySelector("#sheets[open]")?.sheet?.()');
  // The existing architectural auto-sheet command supplies a hidden roof when absent. Its model housekeeping precedes any MEP action.
  const source=await ev('JSON.stringify(AXO.spec)'),before=JSON.parse(original),after=JSON.parse(source);assert.deepEqual(after.extra.slice(0,before.extra.length),before.extra,'all original fixture and route geometry retained by auto sheet');const additional=after.extra.slice(before.extra.length);assert.ok(additional.length<=1&&additional.every(e=>e.o==='flatroof'),'only existing automatic roof allowed');
  const make=async k=>{await select('plan0');assert.equal(await ev('document.querySelector("#sheets").mepSourceAction("plan0","bathroom",'+k+',{template:true})'),true);await until('document.querySelector("#sheets [data-vp-art=\\"plan0~mep-bathroom~'+k+'\\"]")')};
  const audit=k=>ev(`(()=>{const s=document.querySelector('#sheets').sheet(),d=new DOMParser().parseFromString(s.svg,'image/svg+xml'),p=d.querySelector('[data-vp-art="plan0~mep-bathroom~${k}"]'),g=p.querySelector('[data-mep-symbol-id="bath-test-run"]'),a=[...g.querySelectorAll('path')].map(x=>(x.getAttribute('d').match(/-?\\d+(?:\\.\\d+)?/g)||[]).map(Number));return {k:s.k,w:s.w,h:s.h,clash:s.clash,crop:!!p.querySelector('[data-bathroom-crop=source]'),red:p.querySelector('[data-drain-role=main][data-mep-system=sewer]')?.getAttribute('stroke'),brown:p.querySelector('[data-drain-role=branch][data-mep-system=sewer]')?.getAttribute('stroke'),mode:g.dataset.mepRepresentation,paths:a,sections:[...d.querySelectorAll('[data-vp-art^="long~mep-bathroom"],[data-vp-art^="cross~mep-bathroom"]')].map(q=>({id:q.dataset.vpArt,source:!!q.querySelector('[data-drain-role][data-mep-system]')})),notice:d.documentElement.textContent}})()`);
  await make(100);
  assert.equal(await ev('document.querySelector("#sheets [data-draft-pick]")===null'),true,'actual documented sewer source never offers conceptual auto draft');
  let q=await audit(100);assert.equal(q.k,100);assert.equal(q.crop,true);assert.equal(q.red,'#c32222');assert.equal(q.brown,'#805027');assert.equal(q.mode,'symbolic');assert.equal(q.paths.length,1);assert.ok(Math.abs(Math.abs(q.paths[0][2]-q.paths[0][0])-20)<.05);assert.ok(q.sections.some(x=>x.source),'actual 3D cut intersection present');assert.match(q.notice,/Revisar y aprobar por profesional/);
  await until('document.querySelector("#sheets input[data-bathroom-crop]")?.checked===true');await click('#sheets input[data-bathroom-crop]');assert.equal((await audit(100)).crop,false);await until('document.querySelector("#sheets input[data-bathroom-crop]")?.checked===false');await click('#sheets input[data-bathroom-crop]');assert.equal((await audit(100)).crop,true);
  // Return to original architectural sheet and create a distinct measured 1:50 drainage view.
  await ev('document.querySelector("#sheets .vpPages button").click();true');await until('document.querySelector("#sheets [data-vp=plan0]")');
  await make(50);q=await audit(50);assert.equal(q.k,50);assert.equal(q.crop,true);assert.equal(q.red,'#c32222');assert.equal(q.brown,'#805027');assert.equal(q.mode,'explicit-width-outline');assert.equal(q.paths.length,2);assert.ok(q.paths.every(p=>Math.abs(Math.abs(p[2]-p[0])-40)<.05));assert.ok(Math.abs(Math.abs(q.paths[0][1]-q.paths[1][1])-2)<.05);assert.ok(q.sections.some(x=>x.source));
  assert.equal(await ev('JSON.stringify(AXO.spec)'),source,'presentation only, no invented routing or model edits');
  const printed=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();return [...document.querySelectorAll("iframe[srcdoc]")].at(-1).srcdoc})()');assert.match(printed,/#c32222/);assert.match(printed,/#805027/);assert.match(printed,/1:100/);assert.match(printed,/1:50/);
  const blank=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:printed});const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert.equal(pdf.subarray(0,4).toString(),'%PDF');assert.ok(pdf.length>5000);
  const out=path.join(temp,'bathroom.pdf');fs.writeFileSync(out,pdf);if(process.env.AXO_BATHROOM_SAMPLE)fs.writeFileSync(process.env.AXO_BATHROOM_SAMPLE,pdf);
  // Raster the actual emitted PDF with the site's pinned offline PDF.js engine (no host Poppler dependency).
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('location.origin==='+JSON.stringify(base)+'&&document.readyState==="complete"');
  const pixels=await ev('(async()=>{const M=await import("/assets/vendor/pdfjs/pdf.min.mjs");M.GlobalWorkerOptions.workerSrc="/assets/vendor/pdfjs/pdf.worker.min.mjs";const pdf=await M.getDocument({data:Uint8Array.from(atob('+JSON.stringify(pdf.toString('base64'))+'),c=>c.charCodeAt(0)),isEvalSupported:false}).promise;let red=0,brown=0;for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),viewport=page.getViewport({scale:96/72}),c=document.createElement("canvas");c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height);const ctx=c.getContext("2d",{willReadFrequently:true});await page.render({canvasContext:ctx,viewport}).promise;const b=ctx.getImageData(0,0,c.width,c.height).data;for(let i=0;i+3<b.length;i+=4){if(Math.abs(b[i]-195)<12&&Math.abs(b[i+1]-34)<12&&Math.abs(b[i+2]-34)<12)red++;if(Math.abs(b[i]-128)<12&&Math.abs(b[i+1]-80)<12&&Math.abs(b[i+2]-39)<12)brown++}page.cleanup()}const pages=pdf.numPages;await pdf.destroy();return {red,brown,pages}})()');const {red,brown,pages}=pixels;assert.ok(pages>=3,'actual architectural and both drainage PDF pages');
  console.log('Bathroom PDF colour pixels',red,brown);assert.ok(red>5&&brown>5,'both drainage conventions visibly rendered in PDF');
  assert.deepEqual(errors,[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
