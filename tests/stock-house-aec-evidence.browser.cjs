'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: three public houses in Viewer DXF/DWG and AXO', {timeout:300000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-a1-handoff-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm'};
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
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});


 const {gunzipSync}=require('node:zlib'),{stockDXF}=await import('../assets/stock-layers.mjs');
 const plans=[['house75','styles/example.dxf'],['house110L','assets/arq-tipologias/v1/T-3D-L-110a.dxf.gz'],['house2levels','assets/ambientes/v1/amb-casa-2p-01.dxf']];
 const reports=[];
 for(const [name,p] of plans){
  const src=fs.readFileSync(path.join(root,p)),before=require('node:crypto').createHash('sha256').update(src).digest('hex'),raw=p.endsWith('.gz')?Buffer.from(stockDXF(gunzipSync(src).toString(),'/'+p)):src,dxf=raw.toString('base64');
  await call('Page.navigate',{url:base+'/viewer-legacy/?lang=en'});await until('window.BLACKLINE_VIEWER?.load');
  const derived=await ev(`(async()=>{const b=Uint8Array.from(atob(${JSON.stringify(dxf)}),c=>c.charCodeAt(0)).buffer;const out=await new Promise((resolve,reject)=>{const w=new Worker('/cad-dwg-local-worker.js?v=20261123-wasm-v4',{type:'module'});w.onmessage=e=>{w.terminate();e.data.error?reject(Error(e.data.error)):resolve(e.data.output)};w.onerror=e=>{w.terminate();reject(Error(e.message))};w.postMessage({bytes:b,direction:'dxf-dwg'},[b])});const u=new Uint8Array(out);let x='';for(let i=0;i<u.length;i+=8192)x+=String.fromCharCode(...u.subarray(i,i+8192));return {bytes:u.length,header:x.slice(0,6),raw:btoa(x)}})()`);
  assert.match(derived.header,/^AC10/);
  const formats=[['dxf',dxf],['dwg',derived.raw]],row={name,sourceBytes:raw.length,dwgBytes:derived.bytes};
  for(const [ext,bytes] of formats){
   await call('Page.navigate',{url:base+'/viewer-legacy/?lang=en'});await until('window.BLACKLINE_VIEWER?.load');
   const data=await ev(`(async()=>{window.confirm=q=>{throw Error('Ordinary house requested partial approval: '+q)};await BLACKLINE_VIEWER.load(new File([Uint8Array.from(atob(${JSON.stringify(bytes)}),c=>c.charCodeAt(0))],${JSON.stringify(name+'.'+ext)}));const V=BLACKLINE_VIEWER,G=await import('/viewer/geometry.mjs?v=4'),b=G.bounds(V.parsed?.entities||[]),f=G.unitFactor(V.unitCode);if(!b||!f)return {status:document.querySelector('#load-status').textContent,unit:V.unitCode};document.querySelector('#overall').click();if(!V.sheet.fit)document.querySelector('#suggest').click();const q=V.sheet;return {unit:V.unitCode,unitFactor:f,n:V.parsed.entities.length,w:b.w*f,h:b.h*f,fit:q.fit,overlays:V.overlays.length,paper:[q.w,q.h],status:document.querySelector('#load-status').textContent}})()`);
   assert.ok(data.n>10&&data.w>1&&data.h>1&&data.overlays>0&&data.fit,JSON.stringify({name,ext,data}));row[ext]=data;
   if(ext==='dwg'){
    const markup=await ev('(()=>{document.querySelector("#print-pdf").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);if(!f)throw Error("Print frame missing");f.onload=null;return f.srcdoc})()');
    assert.match(markup,/<svg/);await call('Page.navigate',{url:'about:blank'});const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:markup});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),buf=Buffer.from(pdf.data,'base64');assert.equal(buf.subarray(0,4).toString(),'%PDF');assert.ok(buf.length>5000);row.pdfBytes=buf.length;
   }
   await call('Page.navigate',{url:base+'/axo/?lang=en'});await until('window.AXO?.ready');
   await ev('localStorage.setItem("axo-rich","0");AXO.put({type:"blank",ground:"none",extra:[]});true');
   const raised=await ev(`AXO.bring(new File([Uint8Array.from(atob(${JSON.stringify(bytes)}),c=>c.charCodeAt(0))],${JSON.stringify(name+'.'+ext)}))`);
   assert.equal(raised,true,name+' '+ext+' actual raise');
   const model=await ev('(()=>{const m=AXO.model,s=AXO.spec;const w=m.parts.filter(p=>p.t==="wall"),b=m.bounds;return {walls:w.length,lengths:w.map(p=>p.len).sort((a,b)=>a-b),openings:w.reduce((n,p)=>n+(p.openings||[]).length,0),levels:(s.levels||[]).map(l=>l.z),unit:s.planImport?.unitCode,scale:s.planImport?.scale,partial:!!s.planImport?.requiresReview,bounds:[b.min,b.max]}})()');
   assert.ok(model.walls>=4&&!model.partial,JSON.stringify({name,ext,model}));if(model.unit!==undefined)assert.equal(model.unit,data.unit);
   if(ext==='dxf'){
    const expected=await ev(`(async()=>{const P=await import('/axo/plan.mjs?v=4'),R=await import('/axo/revision.mjs'),M=await import('/axo/model.mjs');const d=CAD2DDxfParser.parse(new TextDecoder().decode(Uint8Array.from(atob(${JSON.stringify(dxf)}),c=>c.charCodeAt(0))),{explodeInserts:true,tagBlocks:true}),p=P.planOf(d),L=P.layersOf(p);let chosen=null;if(!L.named&&L.names.length>1){const K=await import('/axo/check.mjs'),many=n=>p.segs.filter(q=>q[4]===n).length,len=n=>{try{return K.best(n?P.wallsOn(p,n):p,P.raiseOf).walls.reduce((a,w)=>a+(w.len||w.w||0),0)}catch{return 0}};let top=len(null);for(const n of L.names.slice().sort((a,b)=>many(b)-many(a)).slice(0,8)){const v=len(n);if(v>top*1.05){top=v;chosen=n}}}const q=R.revised(chosen?P.wallsOn(p,chosen):p),m=M.build({type:'blank',ground:'none',extra:P.piecesOf(q,2.7,{roof:true})});return {unit:d.unitCode,k:p.at.k,lengths:m.parts.filter(p=>p.t==='wall').map(p=>p.len).sort((a,b)=>a-b)}})()`);
    assert.equal(expected.unit,data.unit,name+' original DXF header');assert.ok(Math.abs(expected.k-data.unitFactor)<1e-9,name+' DXF unit-to-metre scale matches independent Viewer factor');assert.equal(model.lengths.length,expected.lengths.length,name+' actual source wall count');for(let i=0;i<expected.lengths.length;i++)assert.ok(Math.abs(model.lengths[i]-expected.lengths[i])<.01,name+' actual wall length in metres matches source reconstruction');row.sourceMeasure=expected;
   }
   row[ext].model=model;
  }
  assert.equal(row.dxf.unit,row.dwg.unit);for(const k of ['w','h'])assert.ok(Math.abs(row.dxf[k]-row.dwg[k])<=Math.max(.05,row.dxf[k]*.005),name+' preserved '+k);
  assert.equal(row.dxf.model.walls,row.dwg.model.walls,name+' native wall count');assert.equal(row.dxf.model.openings,row.dwg.model.openings,name+' native openings');for(let i=0;i<row.dxf.model.lengths.length;i++)assert.ok(Math.abs(row.dxf.model.lengths[i]-row.dwg.model.lengths[i])<.02,name+' native wall metric length');for(let axis=0;axis<3;axis++){const a=row.dxf.model.bounds[1][axis]-row.dxf.model.bounds[0][axis],b=row.dwg.model.bounds[1][axis]-row.dwg.model.bounds[0][axis];assert.ok(Math.abs(a-b)<Math.max(.10,a*.005),name+' model metre extent '+axis)}
  if(name==='house2levels')assert.deepEqual(row.dxf.model.levels.map(x=>+x.toFixed(2)),[0,3.2]);assert.deepEqual(row.dxf.model.levels,row.dwg.model.levels);
  assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex'),before,'original public fixture bytes unchanged');reports.push(row);console.log('Stock house actual Viewer/DWG/AXO',JSON.stringify(row));
 }
 assert.equal(reports.length,3);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
