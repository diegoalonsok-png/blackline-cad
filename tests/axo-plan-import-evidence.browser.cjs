'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO preserves partial AEC reference and never silently raises it', {timeout:180000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});

  const header=['0','SECTION','2','HEADER','9','$INSUNITS','70','6','0','ENDSEC','0','SECTION','2','ENTITIES'];
  const line=(x,y,X,Y)=>['0','LINE','8','A-WALL','10',x,'20',y,'30',0,'11',X,'21',Y,'31',0];
  const wallLines=[...line(0,0,8,0),...line(0,.2,8,.2),...line(0,6,8,6),...line(0,5.8,8,5.8),...line(0,0,0,6),...line(.2,0,.2,6),...line(8,0,8,6),...line(7.8,0,7.8,6)];
  const auxiliary=['0','SECTION','2','OBJECTS','0','AEC_WALL_STYLE','5','F1','100','AcDbObject','0','ENDSEC'];
  const opaque=['0','AEC_WALL','8','A-WALL','5','FE','100','AcDbEntity','100','AecDbWall'];
  const cache=Buffer.alloc(68);cache.writeUInt32LE(68,0);cache.writeUInt32LE(60,8);cache.writeUInt32LE(6,12);cache.writeUInt32LE(2,16);[1,1,0,2,1,0].forEach((v,i)=>cache.writeDoubleLE(v,20+i*8));const cached=['0','ACAD_PROXY_ENTITY','8','A-PROXY-REF','100','AcDbEntity','100','AcDbProxyEntity','92','68','310',cache.toString('hex')];
  const dxf=proxy=>[...header,...wallLines,...(proxy==='cached'?cached:proxy?opaque:[]),'0','ENDSEC',...auxiliary,'0','EOF'].join('\n')+'\n';
  await call('Page.navigate',{url:base+'/axo/?lang=en'});await until('window.AXO?.ready');await ev('localStorage.setItem("axo-rich","0");true');
  const bring=s=>ev('AXO.bring(new File(['+JSON.stringify(s)+'],"fixture.dxf",{type:"application/dxf"}))');
  assert.equal(await bring(dxf(false)),true);
  const m=await ev('({r:AXO.spec.planImport,parts:AXO.model.parts.filter(p=>p.t==="wall").length,note:document.querySelector("#plan-import-note")?.textContent})');console.log('Metadata only AEC',m);assert.ok(m.parts>=4);assert.equal(m.r.requiresReview,false);assert.ok(m.r.auxiliary>0);assert.match(m.note,/auxiliary AEC/i);
  assert.equal(await bring(dxf('cached')),false);const c=await ev('({r:AXO.spec.planImport,proxy:AXO.model.parts.filter(p=>p.lay==="A-PROXY-REF").length,walls:AXO.model.parts.filter(p=>p.t==="wall").length})');console.log('Recovered proxy reference',c);assert.equal(c.walls,0);assert.ok(c.proxy>=1);assert.ok(c.r.simplified>0);assert.equal(c.r.requiresReview,true);
  assert.equal(await bring(dxf(true)),false);
  const q=await ev('({r:AXO.spec.planImport,parts:AXO.model.parts.filter(p=>p.t==="wall").length,segments:AXO.model.parts.filter(p=>p.t==="bar").length,note:document.querySelector("#plan-import-note")?.textContent,toast:document.querySelector("#say").textContent})');
  console.log('AEC partial reference',q);assert.equal(q.parts,0);assert.ok(q.segments>=8);assert.equal(q.r.requiresReview,true);assert.ok(q.r.omitted>0);assert.equal(q.r.unitCode,6);assert.equal(q.r.scale,1);assert.ok(q.r.sourceOrigin?.length===2);assert.match(q.note,/Partial AEC reference/i);assert.match(q.toast,/Raise visible geometry \(estimate\)/i);
  await ev('Array.from(document.querySelectorAll("#say button")).find(b=>b.textContent.includes("Raise visible geometry")).click();true');
  await until('AXO.spec.planRaised===true&&AXO.model.parts.some(p=>p.t==="wall")');
  const lifted=await ev('({wall:AXO.model.parts.filter(p=>p.t==="wall").length,r:AXO.spec.planImport,note:document.querySelector("#plan-import-note")?.textContent})');assert.equal(lifted.wall,m.parts);assert.equal(lifted.r.requiresReview,true);assert.match(lifted.note,/Partial AEC reference/i);
  await call('Page.reload');await until('AXO?.ready&&AXO?.spec?.planImport');const saved=await ev('({r:AXO.spec.planImport,parts:AXO.model.parts.filter(p=>p.t==="wall").length,note:document.querySelector("#plan-import-note").textContent})');assert.equal(saved.r.requiresReview,true);assert.equal(saved.parts,lifted.wall);
  if(process.env.BLACKLINE_AEC_FIXTURES){
   const raw=fs.readFileSync(path.join(process.env.BLACKLINE_AEC_FIXTURES,'uncached-wall.dwg')).toString('base64'),prev=await ev('JSON.stringify(AXO.spec)');
   const load=raw=>ev('AXO.bring(new File([Uint8Array.from(atob('+JSON.stringify(raw)+'),c=>c.charCodeAt(0))],"synthetic-aec.dwg",{type:"application/acad"}))');
   assert.equal(await load(raw),false);assert.equal(await ev('JSON.stringify(AXO.spec)'),prev);
   assert.match(await ev('document.querySelector("#say").textContent'),/Open available geometry \(partial reference\)/i);
   const accept=()=>ev('Array.from(document.querySelectorAll("#say button")).find(b=>b.textContent.includes("Open available geometry")).click();true');await accept();
   await until('AXO?.spec?.planImport?.format==="DWG"&&AXO.spec.planImport.requiresReview===true&&!AXO.spec.planRaised');
   const native=await ev('({r:AXO.spec.planImport,parts:AXO.model.parts.length,walls:AXO.model.parts.filter(p=>p.t==="wall").length,note:document.querySelector("#plan-import-note").textContent})');console.log('Actual native DWG partial reference',native);assert.ok(native.parts>=1);assert.equal(native.walls,0);assert.ok(native.r.omitted>0);
   const empty=fs.readFileSync(path.join(process.env.BLACKLINE_AEC_FIXTURES,'all-omitted.dwg')).toString('base64'),last=await ev('JSON.stringify(AXO.spec)');
   assert.equal(await load(empty),false);assert.equal(await ev('JSON.stringify(AXO.spec)'),last);await accept();await until('document.querySelector("#say").textContent.includes("Partial AEC opening could not be completed")');assert.equal(await ev('JSON.stringify(AXO.spec)'),last);
  }
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
