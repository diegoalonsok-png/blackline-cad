'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO actual cold handoff and warm raise preserve geometry while reusing viewport buffers', {timeout:480000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-a1-handoff-'));
 const old=spawnSync('git',['show','7e71d9ed6d9947106dc635308ae988f977235c3e:axo/app.js'],{cwd:root,encoding:'utf8',maxBuffer:4e6});assert.equal(old.status,0,old.stderr);const app0=old.stdout,app1=fs.readFileSync(path.join(root,'axo/app.js'),'utf8');
 const instrument=app=>{const tag="const stage=make($('stage'));";assert.ok(app.includes(tag));return app.replace(tag,tag+`
window.__perf={start:0,loadN:0,loadMs:0,resizeN:0,resizeMs:0,first:null};
for(const key of ['load','resize','render']){const f=stage[key];stage[key]=function(...a){const p=window.__perf,t=performance.now(),r=f.apply(this,a);if(key==='load'){p.loadN++;p.loadMs+=performance.now()-t;if(this.model?.spec?.type==='blank'&&!this.model.spec.planRaised)p.sawTrace=true}if(key==='resize'){p.resizeN++;p.resizeMs+=performance.now()-t}if(key==='render'&&p.first===null&&p.sawTrace&&this.model?.spec?.planRaised&&this.model.parts.some(x=>x.t==='wall')){this.r?.getContext().finish();p.first=performance.now()-p.start;p.visibleWallCount=this.model.parts.filter(x=>x.t==='wall').length}return r}}
`)};
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(p==='/perf-seed'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>handoff fixture seed</title>');return}
  if(p==='/axo/app.js'){res.setHeader('Content-Type','application/javascript');res.end(instrument(req.headers.host.startsWith('localhost:')?app0:app1));return}
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
   res.setHeader('Content-Type',T[path.extname(file)]||'application/octet-stream');res.end(data)
  })
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port,baseline='http://localhost:'+server.address().port;
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
 let ws=null,stderr='';browser.stderr.on('data',c=>{stderr=(stderr+c).slice(-3000)});
 try{
  const portFile=path.join(temp,'DevToolsActivePort');for(let i=0;i<200&&!fs.existsSync(portFile);i++)await sleep(100);
  assert.ok(fs.existsSync(portFile),'Chrome startup: '+stderr);
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0],target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
  ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
  let next=0;const pending=new Map(),errors=[];
  const handle=e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(m.params?.type)){const s=m.params.args.map(a=>a.value||a.description).join(' ');errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)};ws.addEventListener('message',handle);
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+120000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' ')+' state='+JSON.stringify(await ev('({url:location.href,perf:window.__perf,ready:window.AXO?.ready,raised:window.AXO?.spec?.planRaised,parts:window.AXO?.model?.parts.length,say:document.querySelector(\"#say\")?.textContent})').catch(e=>String(e))))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1200,height:800,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});

  const crypto=require('node:crypto'),hash=s=>crypto.createHash('sha256').update(s).digest('hex');
  const snapshot=()=>ev('(async()=>{const M=AXO.model,F=await import("/axo/ficha.mjs?v=4"),H=F.readHouse(M,AXO.spec);return JSON.stringify({spec:AXO.spec,parts:M.parts,bounds:M.bounds,rooms:H?.levels?.map(l=>({z:l.z,rooms:l.rooms.map(r=>({x:r.x,y:r.y,area:r.area,name:r.name}))}))})})()');
  const actual=async(origin)=>{await call('Page.navigate',{url:origin+'/perf-seed'});await until('document.title==="handoff fixture seed"');
   const realSource=await ev('(async()=>{localStorage.setItem("axo-rich","0");const p="/assets/ambientes/v1/amb-casa-2p-01.dxf",{stockText}=await import("/assets/stock-layers.mjs"),d=await stockText(await fetch(p),p),c=await caches.open("blackline-paso");await c.put("/axo/paso/benchmark01",new Response(d));return d})()');const source=JSON.stringify(realSource);
   await call('Page.navigate',{url:origin+'/axo/?lang=en#plan=benchmark01'});await until('window.__perf?.first!==null&&window.__perf?.first>0&&AXO?.spec?.planRaised&&document.querySelector("#say").textContent.includes("all editable")');
   const cold=await ev('({...__perf,wallCount:AXO.model.parts.filter(p=>p.t==="wall").length,webgl:!!AXO.stage.r,geometry:AXO.model.parts.length})'),coldHash=hash(await snapshot());assert.ok(cold.webgl);assert.ok(cold.wallCount>=12);assert.ok(cold.geometry>=cold.wallCount);assert.ok(cold.first>0);
   // The first measured frame has been rendered and its WebGL work completed.
   const image=await call('Page.captureScreenshot',{format:'png'});assert.ok(image.data.length>1000);
   const warm=[];
   for(let i=0;i<2;i++){const ok=await ev('(async()=>{window.__perf={start:performance.now(),loadN:0,loadMs:0,resizeN:0,resizeMs:0,first:null};return AXO.bring(new File(['+source+'],"native-plan.dxf",{type:"application/dxf"}))})()');assert.equal(ok,true);await until('window.__perf?.first>0');
     const p=await ev('({...__perf,elapsed:performance.now()-__perf.start})');warm.push(p);assert.equal(hash(await snapshot()),coldHash,'warm cold geometry parity')}
   return {cold,warm,coldHash,bytes:realSource.length,sourceHash:hash(realSource)};
  };
  const a=await actual(baseline),b=await actual(base);
  console.log('AXO HANDOFF PERF',JSON.stringify({fixture:'public stock Casa Gabriela, two floors',baseline:a,candidate:b}));
  assert.equal(a.sourceHash,b.sourceHash,'identical native DXF');assert.equal(a.coldHash,b.coldHash,'exact native source/model and room parity');assert.ok(b.cold.resizeN<a.cold.resizeN,'cold avoids redundant viewport allocation');assert.ok(b.warm.every(p=>p.resizeN===0),'warm does not reallocate identical viewport targets');assert.ok(a.warm.every(p=>p.resizeN>0));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
