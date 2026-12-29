'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO right click on actual hosted opening, change style, edit family, guard dimensions and undo', {timeout:240000},async t=>{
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
  await ev(`AXO.put({type:'blank',ground:'none',extra:[{o:'wall',p:{w:6,h:2.7,t:.2}},{o:'door',x:-1.5,p:{w:.9,h:2.1}},{o:'window',x:1.3,p:{w:1.2,h:1.2,sill:.9}}]});AXO.ed.see('front');document.querySelector('.bim-palette button[title=\"Cerrar\"]')?.click();true`);
  await until('Math.abs(AXO.stage.el)<.2&&Math.abs(Math.sin(AXO.stage.az*Math.PI/180))<.005&&Math.cos(AXO.stage.az*Math.PI/180)>.99');
  const clickOpening=async (x,z,side='right')=>{
   const pt=await ev('AXO.stage.screen('+x+',0,'+z+')');assert.ok(pt&&pt.length>=2);
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x:pt[0],y:pt[1],button:side,buttons:side==='right'?2:1,clickCount:1});
   await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt[0],y:pt[1],button:side,buttons:0,clickCount:1});
  };
  await clickOpening(-1.5,1.0);await until('!document.querySelector("#openmenu").hidden&&document.querySelector("#openmenu").textContent.includes("Cambiar puerta")');
  assert.equal(await ev('AXO.spec.extra.length'),3);
  assert.equal(await ev(`(()=>{const b=[...document.querySelectorAll('#openmenu [role=menuitemradio]')].find(q=>q.textContent==='De tableros');if(!b)return false;b.click();return true})()`),true);
  await until('AXO.spec.extra[1].p.st==="panel"');
  assert.equal(await ev('AXO.spec.extra[1].x'),-1.5);
  await clickOpening(-1.5,1.0);await until('!document.querySelector("#openmenu").hidden');
  assert.equal(await ev(`(()=>{const b=[...document.querySelectorAll('#openmenu button')].find(q=>q.textContent==='Editar parámetros y familia');if(!b)return false;b.click();return true})()`),true);
  await until('AXO.ed.sel[0]===2&&!document.querySelector("#edit").hidden&&document.querySelector("#edit").textContent.includes("Familia paramétrica")');
  await ev(`(()=>{const f=document.querySelector('#edit input[type=text][aria-label=Ancho]');f.value='4,80';f.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  await until('document.querySelector("#say").textContent.includes("vano")');assert.equal(await ev('AXO.spec.extra[1].p.w'),.9);
  await ev('AXO.ed.run("deshacer");true');await until('AXO.spec.extra[1].p.st==="plain"');
  await clickOpening(1.3,1.4);await until('!document.querySelector("#openmenu").hidden&&document.querySelector("#openmenu").textContent.includes("Cambiar ventana")');
  assert.equal(await ev(`(()=>{const b=[...document.querySelectorAll('#openmenu [role=menuitemradio]')].find(q=>q.textContent==='Paño entero');if(!b)return false;b.click();return true})()`),true);
  await until('AXO.spec.extra[2].p.st==="fixed"');assert.equal(await ev('AXO.spec.extra[2].x'),1.3);assert.equal(await ev('AXO.spec.extra[2].p.w'),1.2);assert.equal(await ev('AXO.spec.extra.length'),3);
  await clickOpening(1.3,1.4);await until('!document.querySelector("#openmenu").hidden');
  await ev(`[...document.querySelectorAll('#openmenu button')].find(q=>q.textContent==='Editar parámetros y familia').click();true`);await until('AXO.ed.sel[0]===3');
  await ev(`document.querySelector('#edit input[aria-label="Nombre del tipo"]').value='VCTX';[...document.querySelectorAll('#edit button')].find(q=>q.textContent==='Crear tipo y vincular').click();true`);
  await until('AXO.spec.extra[2].typeId==="ft-1"');
  await clickOpening(1.3,1.4);await until('!document.querySelector("#openmenu").hidden&&document.querySelector("#openmenu").textContent.includes("Desvincular instancia")');
  await ev(`[...document.querySelectorAll('#openmenu button')].find(q=>q.textContent==='Desvincular instancia').click();true`);await until('!AXO.spec.extra[2].typeId');
  assert.equal(await ev('AXO.spec.extra[2].p.st'),'fixed');

 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
