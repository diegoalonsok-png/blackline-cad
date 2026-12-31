'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: actual CAD handoff isolates tagged workspace detail and prints physical viewport', {timeout:360000},async t=>{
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
const layer='DETAIL-2D';
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))freeze(v)}return o};
const line=(l,x,y,X,Y)=>[0,'LINE',8,l,10,x,20,y,30,0,11,X,21,Y,31,0];
const insert=(l,n,x,y)=>[0,'INSERT',8,l,2,n,10,x,20,y,30,0,41,1,42,1,43,1,50,0];
const block=(n,entities)=>[0,'BLOCK',8,'0',2,n,70,0,10,0,20,0,30,0,3,n,1,'',...entities,0,'ENDBLK',8,'0'];
function fixture(detail=true,units=4){
 const perimeter=(x,y,w,h)=>[...line('MUROS',x,y,x+w,y),...line('MUROS',x+w,y,x+w,y+h),...line('MUROS',x+w,y+h,x,y+h),...line('MUROS',x,y+h,x,y)];
 const blocks=[...block('ARCH_LINE',line('MUROS',0,0,1000,0)),...block('DETAIL_CHILD',[...line('MUROS',0,0,1000,0),...line('MUROS',0,150,1000,150),0,'CIRCLE',8,'SANITARIOS',10,500,20,50,30,0,40,200]),...block('DETAIL_PARENT',insert('MUROS','DETAIL_CHILD',200,100))];
 const model=[...perimeter(0,0,6000,4000),...perimeter(180,180,5640,3640),...insert('DETAIL-2D-FUZZ','ARCH_LINE',800,1000),...line('A-DETAIL-2D',100,2200,800,2200)];
 const refs=[...insert('DETAIL-2D','DETAIL_PARENT',150000,200000),...line('detail-2d',150000,201000,151000,201000),0,'TEXT',8,'DETAIL-2D',10,150000,20,201200,30,0,40,200,1,'Detail note'];
 return [0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,units,0,'ENDSEC',0,'SECTION',2,'BLOCKS',...blocks,0,'ENDSEC',0,'SECTION',2,'ENTITIES',...model,...(detail?refs:[]),0,'ENDSEC',0,'EOF'].join('\n')+'\n';
}

  async function handoff(hasDetails){
   await call('Page.navigate',{url:base+'/?mode=workspace&lang=es'});await until('window.CAD2D_CORE&&window.CAD2D_IMPORT_REPORT&&window.BlacklineTransfer');
   const filename=hasDetails?'tagged-detail.dxf':'plan-only.dxf',dxf=fixture(hasDetails);
   await ev('(()=>{const i=document.querySelector("#fileInput"),D=new DataTransfer();D.items.add(new File(['+JSON.stringify(dxf)+'],'+JSON.stringify(filename)+',{type:"application/dxf"}));i.files=D.files;i.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('CAD2D_IMPORT_REPORT.last()?.file==='+JSON.stringify(filename));
   const raw=await ev('JSON.stringify({entities:CAD2D_CORE.state.entities,blocks:CAD2D_CORE.state.blocks})'),native=await ev('CAD2D_CORE.state.entities.filter(e=>e.type==="blockRef").length');assert(native>0);
   const transfer=await ev('(()=>{window.__transferUrl=null;const old=window.open;window.open=url=>{window.__transferUrl=url;return {closed:false}};try{if(!BlacklineTransfer.axo([]))throw Error("transfer failed")}finally{window.open=old}return window.__transferUrl})()');assert(transfer?.startsWith('/axo/?sheet=handoff'));
   const id=transfer.split('#plan=')[1];let present=false;for(let n=0;n<100&&!present;n++){present=await ev('(async()=>!!await (await caches.open("blackline-paso")).match("/axo/paso/'+id+'"))()');if(!present)await sleep(100)}assert(present,'actual CAD transfer cache written');
   assert.equal(await ev('JSON.stringify({entities:CAD2D_CORE.state.entities,blocks:CAD2D_CORE.state.blocks})'),raw,'CAD source unchanged by handoff');
   const exported=await ev('(async()=>{const x=await (await caches.open("blackline-paso")).match("/axo/paso/'+id+'");return x.text()})()');assert(exported.includes('ARCH_LINE'));if(hasDetails)assert(exported.includes('DETAIL-2D')&&exported.includes('DETAIL_PARENT'));
   await call('Page.navigate',{url:base+transfer});await until('AXO?.ready&&AXO.spec.planRaised&&AXO.model.parts.some(p=>p.t==="wall")');
   await until('document.querySelector("#sheets")?.open&&document.querySelector("#sheets").sheet()?.views.length');
   return ev('(()=>{const s=AXO.spec,m=AXO.model;return {extra:s.extra,bounds:m.bounds,area:m.area,parts:m.parts.length,refs:s.detailReferences||[],wall:m.parts.filter(p=>p.t==="wall").length,paper:document.querySelector("#sheets").sheet().k}})()');
  }
  const baseline=await handoff(false);assert.equal(baseline.refs.length,0);const result=await handoff(true);assert.equal(result.refs.length,2);assert.equal(result.parts,baseline.parts);assert.equal(result.wall,baseline.wall);assert.equal(result.area,baseline.area);assert.deepEqual(result.bounds,baseline.bounds);assert.deepEqual(result.extra,baseline.extra);assert.equal(result.paper,baseline.paper);
  const ref=result.refs.find(q=>q.title==='DETAIL_PARENT');assert(ref);const sourceLine=ref.entities.find(e=>e.type==='line');assert(ref.metresPerUnit>0&&Math.abs(Math.hypot(sourceLine.b.x-sourceLine.a.x,sourceLine.b.y-sourceLine.a.y)*ref.metresPerUnit-1)<1e-6,'physical CAD handoff line remains 1m');const pick=(s,value)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(s)+');e.value='+JSON.stringify(String(value))+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await until('document.querySelector("#sheets [data-workspace-detail-select]")');await pick('#sheets [data-workspace-detail-select]',ref.id);await pick('#sheets [data-workspace-detail-scale]',20);
  assert.equal(await ev('document.querySelector("#sheets [data-workspace-detail-insert]").disabled'),false);await ev('document.querySelector("#sheets [data-workspace-detail-insert]").click();true');await until('document.querySelector("#sheets [data-source-detail=true]")');
  const metric=await ev('(()=>{const g=document.querySelector("#sheets [data-source-detail=true]"),p=g.querySelector("path[data-reference-layer]"),m=p.getAttribute("d").match(/-?[0-9]+(?:\\.[0-9]+)?/g).map(Number);return {length:Math.hypot(m[2]-m[0],m[3]-m[1]),text:g.textContent,s:document.querySelector("#sheets").sheet().k}})()');
  assert(Math.abs(metric.length-50)<.01,'1m at 1:20 gives 50mm physical paper');assert.match(metric.text,/1:20/);assert.equal(metric.s,baseline.paper);
  assert.equal(await ev('AXO.model.parts.length'),baseline.parts);assert.equal(await ev('JSON.stringify(AXO.spec.extra)'),JSON.stringify(baseline.extra));
  const original=await ev('JSON.stringify(AXO.spec.detailReferences)');assert.equal(JSON.stringify(result.refs),original);
  const printControl=await ev('(()=>{const d=document.querySelector("#sheets[open]"),buttons=[...d.querySelectorAll("footer button")].map(b=>({id:b.id,label:b.textContent,disabled:b.disabled})),current=d.querySelector("#axo-sheet-print-current"),set=d.querySelector("#axo-sheet-print-set"),b=current||set;return {lang:document.documentElement.lang,buttons,action:b?.id,paper:{w:d.sheet().w,h:d.sheet().h}}})()');console.log("ACTUAL PRINT DOM",JSON.stringify(printControl));assert(["axo-sheet-print-current","axo-sheet-print-set"].includes(printControl.action));
  const printed=await ev('(()=>{const b=document.querySelector("#sheets[open] #'+printControl.action+'");if(!b||b.disabled)throw Error("print action missing or disabled");b.click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);if(!f)throw Error("print iframe missing");const html=f.srcdoc;f.onload=null;f.remove();return html})()');assert.match(printed,/data-source-detail="true"/);assert.match(printed,/(De la capa de origen DETAIL-2D|From the DETAIL-2D source layer)/);
  const q=process.env.WORKSPACE_DETAIL_EVIDENCE_DIR;if(q){fs.mkdirSync(q,{recursive:true});fs.writeFileSync(path.join(q,'source-detail-sheet.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'))}
  const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:printed});await until('document.querySelector("[data-source-detail=true]")');
  const printMetric=await ev('(()=>{const g=document.querySelector("[data-source-detail=true]"),p=g.querySelector("path[data-reference-layer]"),m=p.getAttribute("d").match(/-?[0-9]+(?:\\.[0-9]+)?/g).map(Number);return Math.hypot(m[2]-m[0],m[3]-m[1])})()');assert(Math.abs(printMetric-50)<.01,"physical 50mm source line preserved in actual print artwork");
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);const boxes=[...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];assert(boxes.some(b=>Math.abs(+b[1]-printControl.paper.w*72/25.4)<3&&Math.abs(+b[2]-printControl.paper.h*72/25.4)<3),"actual PDF contains correct source paper size");if(q)fs.writeFileSync(path.join(q,'source-detail-sheet.pdf'),pdf);
  console.log('SOURCE DETAIL EVIDENCE',JSON.stringify({before:baseline.parts,after:result.parts,ref:result.refs.length,lineMM:metric.length,pdfBytes:pdf.length}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
