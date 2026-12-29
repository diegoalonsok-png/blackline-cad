'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO direct storey-height palette edits first and second relative heights, without XY movement', {timeout:240000},async t=>{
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
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  await ev(`AXO.put({type:'blank',ground:'none',levels:[{n:'PB',z:0},{n:'PA',z:3.2},{n:'P2',z:6.4}],extra:[{o:'wall',p:{w:6,h:3,t:.2}},{o:'wall',z:3.2,p:{w:6,h:3,t:.2}},{o:'wall',z:6.4,p:{w:6,h:3,t:.2}},{o:'slab',z:3,p:{w:10,d:10,h:.2}},{o:'slab',z:6.2,p:{w:10,d:10,h:.2}},{o:'stair-u',x:1,y:1,p:{h:3.2,n:18,w:5.04,d:1.1}},{o:'stair-u',x:1,y:1,z:3.2,p:{h:3.2,n:18,w:5.04,d:1.1}}]});AXO.ed.open('model');true`);
  const xy=await ev('JSON.stringify(AXO.spec.extra.map(e=>[e.x,e.y,e.r]))');
  await ev('document.querySelector("#floor-heights").click();true');
  await until(`!document.querySelector('#layers').hidden&&document.querySelectorAll('#layers .lev input[aria-label="Altura entre pisos"]').length===2`);
  const rel=()=>ev(`[...document.querySelectorAll('#layers .lev input[aria-label="Altura entre pisos"]')].map(q=>q.value)`);
  assert.deepEqual(await rel(),['3,20','3,20']);
  const set=(i)=>ev(`(()=>{const n=document.querySelectorAll('#layers .lev input[aria-label="Altura entre pisos"]')[${i}];if(!n)return false;n.value='3,00';n.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  assert.equal(await set(0),true);await until('AXO.spec.levels[1].z===3&&AXO.spec.levels[2].z===6.2&&AXO.model.stairOpenings.some(q=>q.target===3)');
  assert.deepEqual(await rel(),['3,00','3,20']);
  assert.equal(await set(1),true);await until('AXO.spec.levels[2].z===6&&AXO.model.stairOpenings.some(q=>q.target===6)');
  assert.deepEqual(await rel(),['3,00','3,00']);assert.equal(await ev('JSON.stringify(AXO.spec.extra.map(e=>[e.x,e.y,e.r]))'),xy);
  assert.deepEqual(await ev('AXO.spec.extra.filter(e=>e.o==="stair-u").map(e=>e.p.n)'),[17,17]);
  await ev('AXO.ed.run("deshacer");true');await until('AXO.spec.levels[2].z===6.2&&AXO.model.stairOpenings.some(q=>q.target===6.2)');
  await ev(`AXO.put({type:'blank',ground:'none',extra:[{o:'wall',p:{w:5,h:2.7,t:.2}}]});AXO.ed.open('model');document.querySelector("#floor-heights").click();true`);
  await until('document.querySelector("#layers").textContent.includes("Reimportá el DXF de varias plantas")');
  assert.equal(await ev(`document.querySelectorAll('#layers .lev input[aria-label="Altura entre pisos"]').length`),0);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
