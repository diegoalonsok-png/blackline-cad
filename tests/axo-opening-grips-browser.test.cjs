'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO plan actual selected door hinge grip and window jamb drag, host and undo', {timeout:240000},async t=>{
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
  await ev(`AXO.put({type:'blank',ground:'none',extra:[{o:'wall',p:{w:6,h:2.7,t:.2}},{o:'door',x:-1.5,p:{w:.9,h:2.1,hg:'left',sg:'in',st:'panel'}},{o:'window',x:1.2,p:{w:1.2,h:1.2,sill:.8}}]});AXO.ed.see('plan');document.querySelector('.bim-palette button[title="Cerrar"]')?.click();true`);
  await until('AXO.stage.el>89.8&&!AXO.stage.persp');
  const mouse=async(type,p,button='left',buttons=(type==='mouseReleased'?0:1))=>call('Input.dispatchMouseEvent',{type,x:p[0],y:p[1],button,buttons,clickCount:type==='mouseMoved'?0:1});
  async function select(x,z){const p=await ev('AXO.stage.screen('+x+',0,'+z+')');await mouse('mousePressed',p);await mouse('mouseReleased',p)}
  const grip=key=>ev(`(()=>{const e=document.querySelector('#opening-grips [data-grip="${key}"]');if(!e||e.hidden)return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
  await select(-1.5,.5);await until('AXO.ed.sel[0]===2&&!document.querySelector("#opening-grips").hidden');
  const hinge=await grip('hinge');assert.ok(hinge);await mouse('mousePressed',hinge);await mouse('mouseReleased',hinge);
  await until('AXO.spec.extra[1].p.hg==="right"');assert.equal(await ev('AXO.spec.extra[1].x'),-1.5);
  const swing=await grip('swing');assert.ok(swing);await mouse('mousePressed',swing);await mouse('mouseReleased',swing);
  await until('AXO.spec.extra[1].p.sg==="out"');assert.equal(await ev('AXO.model.parts.find(w=>w.t==="wall").openings.find(o=>o.own===2).swing'),'out');
  await ev('AXO.ed.run("deshacer");true');await until('AXO.spec.extra[1].p.sg==="in"');
  await select(1.2,.9);await until('AXO.ed.sel[0]===3&&!document.querySelector("#opening-grips").hidden');
  const clickEdit=name=>ev(`(()=>{const b=[...document.querySelectorAll('#edit button')].find(q=>q.textContent===${JSON.stringify(name)});if(!b)return false;b.click();return true})()`);
  await ev(`document.querySelector('#edit input[aria-label="Nombre del tipo"]').value='VGrip';true`);
  assert.equal(await clickEdit('Crear tipo y vincular'),true);await until('AXO.spec.extra[2].typeId==="ft-1"');
  const blocked=await grip('right');assert.ok(blocked);await mouse('mousePressed',blocked);
  await mouse('mouseMoved',[blocked[0]+30,blocked[1]]);await mouse('mouseReleased',[blocked[0]+30,blocked[1]]);
  await until('document.querySelector("#say").textContent.includes("vinculado a un tipo")');assert.equal(await ev('AXO.spec.extra[2].p.w'),1.2);
  assert.equal(await clickEdit('Desvincular esta instancia'),true);await until('!AXO.spec.extra[2].typeId');
  const right=await grip('right');assert.ok(right);const dropPoint=await ev('AXO.stage.screen(2.2,0,.82)');
  const old=await ev('AXO.model.parts.find(w=>w.t==="wall").openings.find(o=>o.own===3)');await mouse('mousePressed',right);
  for(let i=1;i<=4;i++)await mouse('mouseMoved',[right[0]+(dropPoint[0]-right[0])*i/4,right[1]+(dropPoint[1]-right[1])*i/4]);
  await mouse('mouseReleased',dropPoint);await until('AXO.spec.extra[2].p.w>1.5');
  const now=await ev('AXO.model.parts.find(w=>w.t==="wall").openings.find(o=>o.own===3)');
  assert.ok(Math.abs(now.at-now.w/2-(old.at-old.w/2))<.025);assert.equal(now.h,old.h);assert.equal(now.sill,old.sill);assert.equal(await ev('AXO.spec.extra.length'),3);
  await ev('AXO.ed.run("deshacer");true');await until('AXO.spec.extra[2].p.w===1.2');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
