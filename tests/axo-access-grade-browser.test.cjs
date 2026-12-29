'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO access levels preserve measured geometry and apply new native house only with explicit datum', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-access-grade-'));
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
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  await ev('AXO.put({type:"house",p:{floors:1,pilotis:false,pool:false}});true');await until('AXO.model.parts.some(p=>p.t==="wall")');
  const wallBaseline=await ev('JSON.stringify(AXO.model.parts.filter(p=>p.t==="wall").map(p=>[p.x,p.y,p.z,p.h]))');
  await ev('document.querySelector("#access-grade").click();true');await until('document.querySelector("#access-grade-dialog[open]")');
  await ev('(()=>{const d=document.querySelector("#access-grade-dialog"),f=(id,v)=>{const n=d.querySelector("#access-grade-"+id);n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}))};f("sidewalk",.2);f("floor",.27);return true})()');
  assert.match(await ev('document.querySelector("#access-grade-warnings").textContent'),/menor al criterio/);
  await ev('document.querySelector("#access-grade-apply").click();true');await until('!document.querySelector("#access-grade-dialog")&&AXO.spec.accessGrade?.mode==="measured"');
  assert.equal(await ev('JSON.stringify(AXO.model.parts.filter(p=>p.t==="wall").map(p=>[p.x,p.y,p.z,p.h]))'),wallBaseline);
  await ev('document.querySelector("#access-grade").click();true');await until('document.querySelector("#access-grade-dialog[open]")');
  await ev('(()=>{const d=document.querySelector("#access-grade-dialog"),f=(id,v)=>{const n=d.querySelector("#access-grade-"+id);n.value=v;n.dispatchEvent(new Event("input",{bubbles:true}))};f("mode","proposed");f("sidewalk",.35);f("floor",.4);const n=d.querySelector("#access-grade-native");n.checked=true;n.dispatchEvent(new Event("input",{bubbles:true}));return true})()');
  assert.match(await ev('document.querySelector("#access-grade-status").textContent'),/0.55 m/);
  await ev('document.querySelector("#access-grade-apply").click();true');await until('!document.querySelector("#access-grade-dialog")&&AXO.spec.accessGrade?.applyNative');
  const result=await ev('({saved:JSON.parse(localStorage.getItem("axo-last")).accessGrade,min:Math.min(...AXO.model.parts.filter(p=>p.t==="wall").map(p=>p.z))})');assert.ok(Math.abs(result.min-.55)<1e-6);assert.ok(Math.abs(result.saved.floor-.55)<1e-6);assert.equal(result.saved.sidewalk,.35);
  await ev('AXO.ed.run("undo");true');await until('AXO.spec.accessGrade?.mode==="measured"');assert.equal(await ev('JSON.stringify(AXO.model.parts.filter(p=>p.t==="wall").map(p=>[p.x,p.y,p.z,p.h]))'),wallBaseline);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
