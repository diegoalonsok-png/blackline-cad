'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO persistent type manager links two actual windows, edits definition, duplicates, unlinks, undo and reload', {timeout:240000},async t=>{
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
  await ev(`AXO.put({type:'blank',ground:'none',extra:[{o:'wall',p:{w:8,h:3,t:.2}},{o:'window',x:-2,p:{w:1.2,h:1.1,sill:.9}},{o:'window',x:2,r:180,p:{w:1.3,h:1.1,sill:1.2}}]});AXO.ed.choose([2]);AXO.ed.open('edit');true`);
  await until('document.querySelector("#edit").textContent.includes("Tipos del proyecto")');
  const click=name=>ev(`(()=>{const b=[...document.querySelectorAll('#edit button')].find(q=>q.textContent===${JSON.stringify(name)});if(!b)return false;b.click();return true})()`);
  await ev(`document.querySelector('#edit input[aria-label="Nombre del tipo"]').value='V01';true`);assert.equal(await click('Crear tipo y vincular'),true);
  await until('AXO.spec.familyTypes?.[0]?.name==="V01"&&AXO.spec.extra[1].typeId==="ft-1"');
  await ev('AXO.ed.choose([3]);AXO.ed.open("edit");true');
  await ev(`(()=>{let q=document.querySelector('#edit select[aria-label="Tipo asignado"]');q.value='ft-1';q.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  await until('AXO.spec.extra[2].typeId==="ft-1"&&AXO.spec.extra[2].p.w===1.2');
  assert.equal(await ev('AXO.ed.run("scale 2")'),true);assert.equal(await ev('AXO.spec.extra[2].s??1'),1);
  assert.equal(await ev('AXO.ed.run("estirar 2 2")'),true);assert.equal(await ev('AXO.spec.extra[2].p.w'),1.2);

  const width=v=>ev(`(()=>{const q=document.querySelector('#edit input[aria-label="Ancho (tipo)"]');if(!q)return false;q.value=${JSON.stringify(v)};q.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  assert.equal(await width('1,50'),true);await until('AXO.spec.extra[1].p.w===1.5&&AXO.spec.extra[2].p.w===1.5');
  assert.deepEqual(await ev('AXO.spec.extra.slice(1).map(e=>[e.x,e.r,e.p.sill])'),[[-2,0,.9],[2,180,1.2]]);
  await ev('AXO.ed.run("deshacer");true');await until('AXO.spec.extra[1].p.w===1.2&&AXO.spec.extra[2].p.w===1.2');
  assert.equal(await width('1,50'),true);await until('AXO.spec.extra[1].p.w===1.5');
  assert.equal(await width('7,00'),true);await until('document.querySelector("#say").textContent.includes("No se aplicaron cambios")');assert.equal(await ev('AXO.spec.extra[2].p.w'),1.5);
  await ev('AXO.ed.choose([2]);AXO.ed.open("edit");true');assert.equal(await click('Duplicar para esta'),true);await until('AXO.spec.familyTypes.length===2&&AXO.spec.extra[1].typeId==="ft-2"');
  assert.equal(await width('1,30'),true);await until('AXO.spec.extra[1].p.w===1.3&&AXO.spec.extra[2].p.w===1.5');
  await ev('AXO.ed.choose([3]);AXO.ed.open("edit");true');assert.equal(await click('Desvincular esta instancia'),true);await until('!AXO.spec.extra[2].typeId');
  await call('Page.reload');await until('window.AXO?.spec?.familyTypes?.length===2&&AXO.spec.extra[1].typeId==="ft-2"&&!AXO.spec.extra[2].typeId');
  assert.equal(await ev('AXO.spec.extra[1].p.w'),1.3);assert.equal(await ev('AXO.spec.extra[2].p.w'),1.5);
  await ev('AXO.put({...AXO.spec,extra:[]});true');await until('JSON.parse(localStorage.getItem("axo-last")).familyTypes.length===2');
  await call('Page.reload');await until('window.AXO?.spec?.familyTypes?.length===2&&!AXO.spec.extra?.length');

 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
