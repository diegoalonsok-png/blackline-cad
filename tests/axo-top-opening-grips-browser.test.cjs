'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: actual Arriba camera selects hosted openings, resizes and moves native door/window grips without detaching or changing camera', {timeout:240000},async t=>{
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
  const initial={type:'blank',ground:'none',extra:[{o:'wall',p:{w:6,h:2.7,t:.2}},{o:'door',x:-1.5,p:{w:.9,h:2.1,hg:'left',sg:'in',st:'panel'}},{o:'window',x:1.2,p:{w:1.2,h:1.2,sill:.8}},{o:'column',x:0,y:2,p:{w:.3,d:.3,h:2.5}}]};
  await ev('AXO.put('+JSON.stringify(initial)+');document.querySelector(".bim-palette button[title=Cerrar]")?.click();document.querySelector("#bar [data-see=top]").click();true');
  await until('AXO.stage.el===90&&Math.abs(AXO.stage.az)<1e-6&&!AXO.stage.persp&&AXO.stage.u.cut.value>1e8');
  const mouse=async(type,p,button='left',buttons=(type==='mouseReleased'?0:1))=>call('Input.dispatchMouseEvent',{type,x:p[0],y:p[1],button,buttons,clickCount:type==='mouseMoved'?0:1});
  const at=(x,y=0,z=2.7)=>ev('AXO.stage.screen('+x+','+y+','+z+')');
  const click=async p=>{await mouse('mousePressed',p);await mouse('mouseReleased',p)};
  const owner=id=>until(`AXO.ed.sel.length===1&&AXO.ed.sel[0]===${id}&&document.querySelector('#opening-grips').dataset.openingOwner==='${id}'&&!document.querySelector('#opening-grips').hidden`);
  const grip=key=>ev('(()=>{const e=document.querySelector("#opening-grips [data-grip="+ '+JSON.stringify(key)+' +"]");if(!e||e.hidden||e.closest("#opening-grips").hidden)return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()');
  const drag=async(key,from,to)=>{await owner(await ev('AXO.ed.sel[0]'));const p=await grip(key);assert.ok(p,key);const end=[p[0]+to[0]-from[0],p[1]+to[1]-from[1]];await mouse('mousePressed',p);for(let i=1;i<=4;i++)await mouse('mouseMoved',[p[0]+(end[0]-p[0])*i/4,p[1]+(end[1]-p[1])*i/4]);await mouse('mouseReleased',end)};
  const op=id=>ev('AXO.model.parts.find(w=>w.t==="wall").openings.find(o=>o.own==='+id+')');
  const other=await ev('JSON.stringify([AXO.spec.extra[0],AXO.spec.extra[2],AXO.spec.extra[3]])'),camera=await ev('({az:AXO.stage.az,el:AXO.stage.el,cut:AXO.stage.u.cut.value,persp:AXO.stage.persp})');
  const doorPoint=await at(-1.5);const raw=await ev('(async()=>{const {pick}=await import("./pick.mjs");return pick(AXO.stage,'+doorPoint[0]+','+doorPoint[1]+')?.own})()');
  assert.equal(raw,1,'unclipped TOP physically hits the visible wall cap, not the leaf');
  await click(doorPoint);await owner(2);
  for(const key of ['left','right','move','hinge','swing'])assert.ok(await grip(key),key);
  const oldDoor=await op(2),oldJamb=oldDoor.at-oldDoor.w/2;
  await drag('right',await at(-1.05,0,.02),await at(-.8,0,.02));await until('AXO.spec.extra[1].p.w>1.05');
  let o=await op(2);assert.ok(Math.abs(o.at-o.w/2-oldJamb)<.025);assert.equal(o.h,oldDoor.h);
  const moveStart=o.at;await drag('move',await at(moveStart,0,.02),await at(moveStart+.25,0,.02));await until('AXO.model.parts.find(w=>w.t==="wall").openings.find(o=>o.own===2).at>'+String(moveStart+.15));
  o=await op(2);assert.ok(Math.abs(o.at-moveStart-.25)<.035);assert.equal(await ev('JSON.stringify([AXO.spec.extra[0],AXO.spec.extra[2],AXO.spec.extra[3]])'),other);
  await owner(2);await click(await grip('hinge'));await until('AXO.spec.extra[1].p.hg==="right"');
  await owner(2);await click(await grip('swing'));await until('AXO.spec.extra[1].p.sg==="out"');
  await ev('AXO.ed.run("deshacer");true');await until('AXO.spec.extra[1].p.sg==="in"');
  await ev('AXO.ed.run("rehacer");true');await until('AXO.spec.extra[1].p.sg==="out"');
  assert.deepEqual(await ev('({az:AXO.stage.az,el:AXO.stage.el,cut:AXO.stage.u.cut.value,persp:AXO.stage.persp})'),camera,'camera and whole-model top cut preserved');
  // Deliberate same-JS-task selection change: old controls must be removed immediately,
  // including retained references receiving an already queued click or keyboard event.
  await owner(2);
  const lifecycle=await ev(`(()=>{const h=document.querySelector('#opening-grips'),old=h.querySelector('[data-grip=hinge]'),move=h.querySelector('[data-grip=move]'),before=JSON.stringify(AXO.spec);AXO.ed.choose([3]);const stale=old.isConnected||move.isConnected||h.dataset.openingOwner==='2';old.click();move.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));return {stale,unchanged:before===JSON.stringify(AXO.spec),hinge:!!h.querySelector('[data-grip=hinge]')}})()`);
  assert.deepEqual(lifecycle,{stale:false,unchanged:true,hinge:false});await owner(3);
  await ev('AXO.ed.choose([2]);true');await owner(2);
  await click(await at(1.2));await owner(3);
  for(const key of ['left','right','move'])assert.ok(await grip(key),key);
  assert.equal(await grip('hinge'),null);assert.equal(await grip('swing'),null);
  const old=await op(3);await drag('right',await at(1.8,0,.82),await at(2.1,0,.82));await until('AXO.spec.extra[2].p.w>1.4');let w=await op(3);assert.ok(Math.abs(w.at-w.w/2-(old.at-old.w/2))<.025);assert.equal(w.h,old.h);assert.equal(w.sill,old.sill);
  await drag('move',await at(w.at,0,.82),await at(w.at,1.5,.82));assert.ok(Math.abs((await op(3)).at-w.at)<.025,'perpendicular motion does not detach from host');
  assert.equal(await ev('AXO.spec.extra[2].y'),0);
  // Real edit inspector changes instance height and sill; width stays native.
  const param=async(label,value)=>ev('(()=>{const n=document.querySelector("#edit input[aria-label="+ '+JSON.stringify(label)+' +"]");n.value='+JSON.stringify(value)+';n.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await param('Alto','1,35');await until('AXO.spec.extra[2].p.h===1.35');await param('Antepecho','0,75');await until('AXO.spec.extra[2].p.sill===.75');
  w=await op(3);assert.equal(w.h,1.35);assert.equal(w.sill,.75);assert.ok(w.w>1.4);
  assert.equal(await ev('AXO.spec.extra.length'),4);assert.deepEqual(await ev('({az:AXO.stage.az,el:AXO.stage.el,cut:AXO.stage.u.cut.value,persp:AXO.stage.persp})'),camera);
  const native=await ev('(async()=>{const {toCAD}=await import("./model.mjs");return toCAD(AXO.model).records.find(q=>q.type==="wall").openings})()');assert.equal(native.length,2);assert.ok(native.some(q=>q.kind==='door'&&q.hinge==='right'&&q.swing==='out'));assert.ok(native.some(q=>q.kind==='window'&&q.h===1.35&&q.sill===.75));
  await ev('AXO.put('+JSON.stringify({...initial,extra:[...initial.extra,{o:'slab',x:0,y:0,z:2.7,p:{w:6,d:3,h:.2}}]})+');document.querySelector("#bar [data-see=top]").click();true');await until('AXO.stage.el>89.8&&AXO.stage.u.cut.value>1e8');
  await click(await at(-1.5,0,2.9));assert.notEqual(await ev('AXO.ed.sel[0]'),2,'actual roof/slab blocks selecting the door through it');assert.ok(await ev('document.querySelector("#opening-grips").hidden'));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
