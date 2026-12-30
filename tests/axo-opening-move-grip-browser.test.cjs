'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO selected opened door and linked window center Move grip actual top-view drag', {timeout:240000},async t=>{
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
 await ev(`AXO.put({type:'blank',ground:'none',extra:[{o:'wall',p:{w:10,h:3,t:.2}},{o:'door',x:-3,p:{w:.9,h:2.1,hg:'left',sg:'in',st:'panel'}},{o:'window',x:0,p:{w:1.2,h:1.2,sill:.8,st:'casement'}},{o:'window',x:3,p:{w:1.2,h:1.2,sill:.8,st:'fixed'}}]});AXO.ed.see('plan');document.querySelector('.bim-palette button[title="Cerrar"]')?.click();true`);
 await until('AXO.stage.el>89.8&&!AXO.stage.persp');
 const mouse=async(type,p,buttons=(type==='mouseReleased'?0:1))=>call('Input.dispatchMouseEvent',{type,x:p[0],y:p[1],button:'left',buttons,clickCount:type==='mouseMoved'?0:1});
 const select=async(x,z)=>{const p=await ev('AXO.stage.screen('+x+',0,'+z+')');await mouse('mousePressed',p);await mouse('mouseReleased',p)};
 const moveGrip=()=>ev('(()=>{const b=document.querySelector("#opening-grips [data-grip=move]");if(!b||b.hidden)return null;const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {p:[x,y],hit:document.elementFromPoint(x,y)===b||b.contains(document.elementFromPoint(x,y)),label:b.getAttribute("aria-label"),w:r.width}})()');
 const host=id=>ev('AXO.model.parts.find(w=>w.t==="wall").openings.find(o=>o.own==='+id+')');
 const fill=(x,z)=>ev('(async()=>{const M=await import("/axo/model.mjs");return M.solids(AXO.model.parts).filter(p=>p.k==="wall"&&p.t==="box").some(p=>Math.abs(p.x-('+x+'))<p.w/2-1e-4&&p.z<'+z+'&&p.z+p.h>'+z+')})()');
 const move=async(x,X,z)=>{const Q=await moveGrip();assert.ok(Q?.hit&&Q.w>=30&&/mover/i.test(Q.label),'visible distinct move grip '+JSON.stringify(Q));const a=await ev('AXO.stage.screen('+x+',0,'+z+')'),b=await ev('AXO.stage.screen('+X+',0,'+z+')');await mouse('mousePressed',Q.p);for(let i=1;i<=5;i++)await mouse('mouseMoved',[Q.p[0]+(b[0]-a[0])*i/5,Q.p[1]+(b[1]-a[1])*i/5]);await mouse('mouseReleased',[Q.p[0]+b[0]-a[0],Q.p[1]+b[1]-a[1]])};
 const equalCut=(a,b)=>{for(const k of ['w','h','sill','st','openFraction'])assert.equal(b[k],a[k],k+' retained')};
 const fixedBefore=await host(4);await select(-3,.5);await until('AXO.ed.sel[0]===2&&document.querySelector("#opening-motion-toggle")');await ev('document.querySelector("#opening-motion-toggle").click();true');await until('AXO.spec.extra[1].openFraction===1&&document.querySelector("#opening-grips [data-grip=move]")');assert.equal(await fill(-3,1),false);
 const D=await host(2),doorP=await ev('JSON.stringify(AXO.spec.extra[1].p)');await move(-3,-1.5,.5);await until('Math.abs(AXO.spec.extra[1].x+1.5)<.05');const placedD=await host(2);equalCut(D,placedD);assert.equal(await fill(-3,1),true);assert.equal(await fill(-1.5,1),false);assert.equal(await ev('JSON.stringify(AXO.spec.extra[1].p)'),doorP);assert.deepEqual(await host(4),fixedBefore);
 await select(0,1);await until('AXO.ed.sel[0]===3&&document.querySelector("#opening-motion-toggle")');await ev('document.querySelector("#opening-motion-toggle").click();true');await until('AXO.spec.extra[2].openFraction===1');
 await ev('document.querySelector(\'#edit input[aria-label="Nombre del tipo"]\').value="V-Mover";true');await ev('([...document.querySelectorAll("#edit button")].find(b=>b.textContent==="Crear tipo y vincular")).click();true');await until('AXO.spec.extra[2].typeId&&document.querySelector("#opening-grips [data-grip=move]")');const linked=await ev('JSON.stringify(AXO.spec.familyTypes)'),W=await host(3),windowP=await ev('JSON.stringify(AXO.spec.extra[2].p)');
 assert.equal(await fill(0,1.2),false);await move(0,1.5,1);await until('Math.abs(AXO.spec.extra[2].x-1.5)<.05');const placedW=await host(3);equalCut(W,placedW);assert.equal(await fill(0,1.2),true);assert.equal(await fill(1.5,1.2),false);assert.equal(await ev('JSON.stringify(AXO.spec.familyTypes)'),linked);assert.equal(await ev('JSON.stringify(AXO.spec.extra[2].p)'),windowP);assert.deepEqual(await host(4),fixedBefore);assert.deepEqual(await host(2),placedD);
 await move(1.5,3.5,1);await until('AXO.spec.extra[2].x>1.5');const clamped=await host(3);assert.ok(clamped.at+clamped.w/2<=fixedBefore.at-fixedBefore.w/2-.019);equalCut(W,clamped);
 await ev('AXO.ed.run("deshacer");true');await until('Math.abs(AXO.spec.extra[2].x-1.5)<.05');assert.deepEqual(await host(3),placedW);await ev('AXO.ed.run("deshacer");true');await until('Math.abs(AXO.spec.extra[2].x)<.05');equalCut(W,await host(3));assert.equal(await fill(0,1.2),false);assert.equal(await fill(1.5,1.2),true);
 console.log('Actual top view Move grips',JSON.stringify({door:[D.at,placedD.at],window:[W.at,placedW.at,clamped.at],openStatePreserved:true,oldHoleFilled:true,newHoleOpen:true,neighborUnchanged:true,linkedTypeUnchanged:true,undo:true}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
