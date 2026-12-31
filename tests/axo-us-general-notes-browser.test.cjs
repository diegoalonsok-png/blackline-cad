'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: optional U.S. notes on native AXO sheet and exact printed pages', {timeout:300000},async t=>{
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



  await call('Page.navigate',{url:base+'/axo/?lang=en'});await until('window.AXO?.ready');
  const wall=(x,y,w,r=0)=>({o:'wall',x,y,z:0,r,mt:'brick',p:{w,t:.2,h:2.7}}),fixture={type:'blank',ground:'plate',accessGrade:{presentation:{region:'US',reference:'house'}},extra:[wall(0,-3,10),wall(0,3,10),wall(-5,0,6,90),wall(5,0,6,90),{o:'window',x:-2,y:-3,p:{w:1.5,h:1.1,sill:1}},{o:'door',x:2,y:-3,p:{w:.9,h:2.1}},{o:'slab',x:0,y:0,z:-.2,p:{w:10,d:6,h:.2,drainageUse:'off'}}]};
  await ev('AXO.put('+JSON.stringify(fixture)+');true');await until('AXO.model.parts.some(p=>p.t==="wall")');
  const source=await ev('JSON.stringify(AXO.spec.extra)'),opts={name:'D',family:'arch',scale:96,portrait:false,only:['plan0'],tables:false,cuts:false,initialDims:false,border:true};
  const open=async()=>{await ev('AXO.sheet('+JSON.stringify(opts)+',{open:true})');await until('document.querySelector("#sheets[open]")?.sheet?.()')};
  const set=(id,value)=>ev('(()=>{const e=document.getElementById('+JSON.stringify(id)+');if(!e)throw Error("missing "+'+JSON.stringify(id)+');if(e.type==="checkbox")e.checked='+JSON.stringify(value)+';else e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const slim=()=>ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();return {w:s.w,h:s.h,k:s.k,clash:s.clash,out:s.out,views:s.views,notes:s.notes,hasNotes:s.svg.includes("data-us-general-notes"),preflight:s.preflight.collisions.length}})()');
  await open();if(!await ev('!!document.querySelector("#us-general-notes-enabled")')){await set('sheet-title-template','US');await until('!!document.querySelector("#us-general-notes-enabled")')}
  const before=await slim();assert.equal(before.hasNotes,false);assert.equal(await ev('document.getElementById("us-general-notes-enabled").checked'),false);
  await set('us-general-notes-enabled',true);await set('us-general-notes-datum','Project benchmark 101.32 ft');await set('us-general-notes-body','Verify this project before issue; local codes and survey govern.');
  await until('document.querySelector("#sheets[open]").sheet().notes?.reason==="fit"');
  const after=await slim();assert(after.hasNotes&&after.notes.box&&after.preflight===0);assert.deepEqual([after.w,after.h,after.k,after.views],[before.w,before.h,before.k,before.views]);assert.equal(await ev('JSON.stringify(AXO.spec.extra)'),source);
  const dom=await ev('(()=>{const d=document.querySelector("#sheets[open]"),g=d.querySelector("[data-us-general-notes]"),s=g.ownerSVGElement,r=g.querySelector("rect"),q=[...g.querySelectorAll("text")].slice(1).map(x=>+x.getAttribute("font-size"));const B=g.getBBox(),O=[...s.querySelectorAll("[data-vp-art]")].map(x=>{try{const a=x.getBBox(),m=x.getScreenCTM(),inv=s.getScreenCTM().inverse(),P=[[a.x,a.y],[a.x+a.width,a.y],[a.x,a.y+a.height],[a.x+a.width,a.y+a.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m).matrixTransform(inv));const X=P.map(p=>p.x),Y=P.map(p=>p.y);return {x:Math.min(...X),y:Math.min(...Y),w:Math.max(...X)-Math.min(...X),h:Math.max(...Y)-Math.min(...Y)}}catch{return null}}).filter(Boolean);return {body:q,box:[+r.getAttribute("x"),+r.getAttribute("y"),+r.getAttribute("width"),+r.getAttribute("height")],overlap:O.some(a=>a.x<B.x+B.width&&a.x+a.w>B.x&&a.y<B.y+B.height&&a.y+a.h>B.y),text:g.textContent}})()');
  assert(dom.body.length>8&&dom.body.every(x=>Math.abs(x-2.38125)<1e-8));assert.equal(dom.overlap,false);assert.match(dom.text,/Project benchmark 101.32 ft/);assert.match(dom.text,/PROJECT-SPECIFIC REVIEW REQUIRED/);console.log('Actual native notes panel',JSON.stringify({before,after,dom}));
  await set('us-general-notes-placement','G-001');await until('document.querySelector("#sheets[open]").pages()?.some(q=>q.noteCode==="G-001")');const pages=await ev('document.querySelector("#sheets").pages().map(q=>({code:q.noteCode,contains:q.svg.includes("data-us-general-notes"),w:q.w,h:q.h,notes:q.notes}))');
  assert.equal(pages.length,2);assert.equal(pages[0].contains,false);assert.equal(pages[1].code,'G-001');assert.equal(pages[1].contains,true);
  await ev('document.querySelector("#sheets").close();true');await open();await until('document.querySelector("#sheets").pages()?.some(q=>q.noteCode==="G-001")');assert.equal(await ev('document.querySelector("#us-general-notes-datum").value'),'Project benchmark 101.32 ft');assert.equal(await ev('document.querySelector("#us-general-notes-body").value'),'Verify this project before issue; local codes and survey govern.');
  // Actual print button assembles both native SVGs. Neutralize duplicate native modal only in this test.
  const printed=await ev('(()=>{document.querySelector("#axo-sheet-print-set").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);const h=f.srcdoc;f.onload=null;f.remove();return h})()');
  assert.match(printed,/GENERAL NOTES/);assert.match(printed,/G-001/);assert.match(printed,/font-size="2.38125"/);assert.match(printed,/Project benchmark 101.32 ft/);
  const blank=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});
  const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');const outfile=path.join(temp,'general-notes.pdf');fs.writeFileSync(outfile,bytes);const info=spawnSync('pdfinfo',[outfile],{encoding:'utf8'});assert.equal(info.status,0,String(info.error||info.stderr));assert.match(info.stdout,/Pages:\s+2(?:\r?\n|$)/);
  const txt=spawnSync('pdftotext',[outfile,'-'],{encoding:'utf8'});assert.equal(txt.status,0);assert.match(txt.stdout,/GENERAL NOTES/);assert.match(txt.stdout,/G-001/);assert.match(txt.stdout,/Project benchmark 101.32 ft/);console.log('Actual notes PDF',bytes.length,info.stdout.match(/Pages:[^\n]+/)?.[0],pages);
  if(process.env.AXO_US_NOTES_PROOF){fs.mkdirSync(process.env.AXO_US_NOTES_PROOF,{recursive:true});fs.copyFileSync(outfile,path.join(process.env.AXO_US_NOTES_PROOF,'general-notes.pdf'))}
  await connect(target);await set('us-general-notes-enabled',false);await until('document.querySelector("#sheets").pages()===null');assert.equal((await slim()).hasNotes,false);assert.equal(await ev('JSON.stringify(AXO.spec.extra)'),source);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
