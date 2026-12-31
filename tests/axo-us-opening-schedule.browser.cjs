'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const locale='es';test('browser: US opening schedules use native marks, manual specifications and physical PDF', {timeout:300000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});


  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  // Real public stock architecture DXF, not a synthetic schedule.
  await ev('localStorage.setItem("axo-rich","0");AXO.put({type:"blank",ground:"none",extra:[]});true');
  assert.equal(await ev('(async()=>AXO.bring(new File([await (await fetch("/styles/example.dxf")).blob()],"house75.dxf")))()'),true);await until('AXO.model?.parts?.some(p=>p.t==="wall")');
  const geometry=await ev('JSON.stringify(AXO.model.parts)');
  await ev('AXO.put({...AXO.spec,accessGrade:{...AXO.spec.accessGrade,presentation:{region:"US",reference:"house"}}});true');
  const source=await ev('(async()=>{const F=await import("/axo/ficha.mjs"),D=F.readHouse(AXO.model,AXO.spec);return {doors:D.doors,windows:D.windows}})()');
  assert(source.doors>0&&source.windows>0);
  const open=async()=>{await ev('AXO.sheet({auto:true,family:"arch",name:"E",only:["plan0","data"],scale:96,tables:true},{open:true}).then(q=>q?.k)');await until('document.querySelector("#sheets[open]")?.sheet()?.k&&document.querySelector("#sheets [data-us-opening-schedule=door]")&&document.querySelector("#sheets [data-us-opening-schedule=window]")')};
  await open();
  const inspect=()=>ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet(),svg=d.querySelector(".bsView svg"),g=k=>svg.querySelector("[data-us-opening-schedule="+k+"]"),tables=["door","window"].map(k=>{const e=g(k),b=e.getBBox(),art=e.closest("[data-vp-art]"),f=[...svg.querySelectorAll("[data-vp]")].find(q=>q.dataset.vp===art.dataset.vpArt),r={x:+f.getAttribute("x"),y:+f.getAttribute("y"),w:+f.getAttribute("width"),h:+f.getAttribute("height")};return {k,text:e.textContent,marks:[...e.querySelectorAll("[data-us-opening-mark]")].map(q=>q.dataset.usOpeningMark),bounds:[b.x,b.y,b.width,b.height],r,texts:[...e.querySelectorAll("text")].map(t=>t.textContent)}});return {w:s.w,h:s.h,k:s.k,clash:s.clash,out:s.out,tables,plan:[...svg.querySelectorAll("[data-tag]")].map(e=>e.textContent)}})()');
  const before=await inspect();assert.equal(before.k,96);assert.equal(before.clash,0);assert.equal(before.out,0);for(const q of before.tables){assert(q.marks.length>0);assert.equal(new Set(q.marks).size,q.marks.length);assert.match(q.text,/TBD/);assert.match(q.text,/Manufacturer|manufacturer/);assert.match(q.text,/not documented/);assert(q.bounds[0]>=q.r.x-.2&&q.bounds[1]>=q.r.y-.2&&q.bounds[0]+q.bounds[2]<=q.r.x+q.r.w+.2&&q.bounds[1]+q.bounds[3]<=q.r.y+q.r.h+.2,JSON.stringify(q));assert(q.marks.every(mark=>before.plan.some(t=>t===mark||t.startsWith(mark+' ='))),JSON.stringify({marks:q.marks,plan:before.plan}))}
  const counts=await ev('(()=>{const a=[...document.querySelectorAll("#sheets [data-us-opening-schedule]")];return a.map(g=>{const R=[...g.querySelectorAll("[data-us-opening-qty]")];return R.reduce((n,e)=>n+(+e.textContent||0),0)})})()');assert.deepEqual(counts,[source.doors,source.windows]);
  await ev('document.querySelector("#us-opening-specifications").click()');await until('document.querySelector("#us-opening-editor[open]")');
  await ev('(()=>{const d=document.querySelector("#us-opening-editor");for(const [k,v] of Object.entries({frame:"Manufacturer sample frame",fireRating:"45 min — manual entry",remarks:"TEST SPECIFICATION ONLY"}))d.querySelector("[data-us-opening-field="+k+"]").value=v;d.querySelector("[data-us-opening-save]").click();return true})()');
  await until('AXO.spec.openingSchedule?.length===1');await ev('document.querySelector("[data-us-opening-close]").click()');
  const edited=await inspect();assert(edited.tables[0].text.includes('45 min'));assert(edited.tables[0].text.includes('TEST SPECIFICATION'));assert.equal(await ev('JSON.stringify(AXO.model.parts)'),geometry);
  const key=await ev('AXO.spec.openingSchedule[0].key');assert.match(key,/^door\|/);
  await ev('document.querySelector("#sheets").close();true');await open();const re=await inspect();assert(re.tables[0].text.includes('TEST SPECIFICATION'));assert.equal(await ev('AXO.spec.openingSchedule[0].key'),key);
  const proof=await ev('(()=>{const d=document.querySelector("#sheets");[...d.querySelectorAll("footer button")].find(e=>/Print or save as PDF|Imprimir o guardar en PDF/.test(e.textContent)).click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);f.onload=null;window.__usPrint=f.srcdoc;f.remove();return window.__usPrint.length})()');let printed='';for(let i=0;i<proof;i+=200000)printed+=await ev('window.__usPrint.slice('+i+','+(i+200000)+')');assert(printed.includes('data-us-opening-schedule="door"')&&printed.includes('data-us-opening-schedule="window"'));
  // Reopen in AR: legacy Spanish combined schedule survives, no US table.
  await ev('document.querySelector("#sheets").close();AXO.put({...AXO.spec,accessGrade:{...AXO.spec.accessGrade,presentation:{region:"AR",reference:"sidewalk"}}});AXO.sheet({auto:true,family:"iso",name:"A0",only:["plan0","data"],scale:100,tables:true},{open:true}).then(q=>q?.k)');
  await until('document.querySelector("#sheets[open]")?.sheet()?.k');assert.equal(await ev('document.querySelectorAll("#sheets [data-us-opening-schedule]").length'),0);assert(await ev('document.querySelector("#sheets").sheet().svg.includes("PLANILLA DE PUERTAS Y VENTANAS")'));
  await call('Page.navigate',{url:'about:blank'});const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});await until('document.querySelector("svg")');const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64'),file=path.join(temp,'us-schedule.pdf');fs.writeFileSync(file,pdf);const txt=spawnSync('pdftotext',['-raw',file,'-'],{encoding:'utf8'});assert.equal(txt.status,0);assert.match(txt.stdout,/DOOR SCHEDULE/);assert.match(txt.stdout,/WINDOW SCHEDULE/);assert.match(txt.stdout,/45 min/);assert.match(txt.stdout,/TBD/);console.log('Actual US stock schedules',JSON.stringify({source,counts,marks:before.tables.map(t=>t.marks),paper:[before.w,before.h],scale:before.k,pdfBytes:pdf.length,geometryUnchanged:true}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
