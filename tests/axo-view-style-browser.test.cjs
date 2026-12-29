'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO visual style shortcut syncs actual renderer, palette and mobile layout', {timeout:330000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-axo-view-style-'));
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
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage',...(process.env.AXO_VIEW_STYLE_GPU==='1'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-gpu','--disable-webgl']),'--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
 let ws=null,stderr='';browser.stderr.on('data',c=>{stderr=(stderr+c).slice(-3000)});
 try{
  const portFile=path.join(temp,'DevToolsActivePort');for(let i=0;i<200&&!fs.existsSync(portFile);i++)await sleep(100);
  assert.ok(fs.existsSync(portFile),'Chrome startup: '+stderr);
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0],target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
  ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
  let next=0;const pending=new Map(),errors=[];
  const handle=e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)};ws.addEventListener('message',handle);
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  await until('document.querySelector("#axo-view-style")');
  const GPU=process.env.AXO_VIEW_STYLE_GPU==='1';
  assert.equal(await ev('!!AXO.stage.u.style'),GPU,'actual renderer capability, not a fake style');
  const raw={type:'blank',ink:'plugin',p:{w:8,d:6},ground:'none',levels:[{n:'PB',z:0}],extra:[{o:'slab',p:{w:8,d:6,h:.2},x:0,y:0,z:-.2},... [{x:0,y:-3,r:0,w:8},{x:0,y:3,r:0,w:8},{x:-4,y:0,r:90,w:6},{x:4,y:0,r:90,w:6}].map(q=>({o:'wall',x:q.x,y:q.y,z:0,r:q.r,p:{w:q.w,h:2.7,t:.2}})),{o:'door',x:0,y:-3,z:0,p:{w:1,h:2.1}},{o:'window',x:1,y:3,z:0,p:{w:1.5,h:1.2,sill:.9}}]};
  await ev('AXO.put('+JSON.stringify(raw)+');true');
  const geom=()=>ev('JSON.stringify({extra:AXO.spec.extra,levels:AXO.spec.levels,ifcOrigin:AXO.spec.ifcOrigin,roomLabels:AXO.spec.roomLabels})'),camera=()=>ev('JSON.stringify([AXO.goal.az,AXO.goal.el,AXO.stage.zoom,AXO.stage.pan,AXO.stage.pivot])'),source=await geom(),view=await camera();
  const select=async value=>{await until('document.querySelector("#axo-view-style")');await ev('(()=>{const s=document.querySelector("#axo-view-style");s.value='+JSON.stringify(value)+';if(s.selectedOptions[0].disabled)throw Error("disabled");s.dispatchEvent(new Event("change"));return true})()');assert.equal(await ev('document.querySelector("#axo-view-style").value'),value)};
  const val=()=>ev('document.querySelector("#axo-view-style").value'),mode=()=>ev('AXO.stage.u.style?.value||0'),ink=()=>ev('AXO.spec.ink');
  assert.equal(await val(),'ink:plugin');assert.ok(await ev('document.querySelectorAll("#axo-view-style option").length>24'));assert.equal(await ev('document.querySelectorAll("#axo-view-style option:disabled").length'),GPU?0:3);
  // Actual existing rendering mode and ribbon share the same state, and keep the camera.
  if(GPU){
   const images=[];
   for(const [name,n] of [['ink:plugin',0],['mode:1',1],['mode:2',2],['mode:3',3]]){await select(name);assert.equal(await mode(),n);assert.equal(await geom(),source);assert.equal(await camera(),view);const data=await ev('AXO.stage.image(320,240)');assert.match(data,/^data:image\/png;base64,/);images.push(data);if(process.env.AXO_VIEW_STYLE_ARTIFACT)fs.writeFileSync(path.join(process.env.AXO_VIEW_STYLE_ARTIFACT,'mode-'+n+'.png'),Buffer.from(data.split(',')[1],'base64'))}
   assert.equal(new Set(images).size,4,'real renderer produces distinct actual images');
   await ev('document.querySelector('+JSON.stringify('#bar [data-sty="1"]')+').click();true');assert.equal(await val(),'mode:1');await select('mode:2');assert.equal(await ev('document.querySelector('+JSON.stringify('#bar [data-sty="2"]')+').getAttribute("aria-pressed")'),'true');await select('ink:plugin');
  }else{assert.equal(await mode(),0)}
  await select('ink:stone');assert.equal(await ink(),'stone');assert.equal(await geom(),source);assert.equal(await camera(),view);
  await ev('AXO.ed.run("undo");true');await until('AXO.spec.ink==="plugin"');assert.equal(await val(),'ink:plugin');assert.equal(await geom(),source);
  await ev('document.querySelector('+JSON.stringify('#bar [data-look="stone"]')+').click();true');assert.equal(await val(),'ink:stone');await ev('AXO.ed.run("undo");true');await until('AXO.spec.ink==="plugin"');assert.equal(await val(),'ink:plugin');
  const bg=(sel)=>ev('getComputedStyle(document.querySelector('+JSON.stringify(sel)+')).backgroundColor');
  assert.equal(await bg('#panel #fold'),'rgb(215, 215, 215)');assert.equal(await bg('#panel #tabs button[aria-selected=true]'),'rgb(215, 215, 215)');
  await ev('document.querySelector("#axo-brush").click();document.querySelector("#axo-look-dark").click();document.querySelector("#axo-brush").click();true');assert.equal(await bg('#panel #fold'),'rgb(53, 54, 57)');assert.equal(await bg('#panel #tabs button[aria-selected=true]'),'rgb(53, 54, 57)');
  await ev('document.querySelector("#axo-brush").click();document.querySelector("#axo-look-light").click();document.querySelector("#axo-brush").click();true');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const layout=await ev('(()=>{const v=document.querySelector(".axo-view-pickers"),b=v.getBoundingClientRect(),m=document.querySelector("#moves").getBoundingClientRect(),r=document.querySelector("#bar").getBoundingClientRect(),a=[...v.querySelectorAll("select")].map(q=>q.getBoundingClientRect());return {inside:b.left>=0&&b.right<=innerWidth,sameRow:Math.abs(a[0].top-a[1].top)<2,notOverlap:m.bottom<=r.top+2}})()');assert.deepEqual(layout,{inside:true,sameRow:true,notOverlap:true});
  await select('ink:techgrey');assert.equal(await ink(),'techgrey');assert.equal(await geom(),source);
  if(process.env.AXO_VIEW_STYLE_ARTIFACT){const data=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(process.env.AXO_VIEW_STYLE_ARTIFACT,GPU?'mobile-gpu.png':'mobile-flat.png'),Buffer.from(data.data,'base64'))}
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  if(process.env.AXO_VIEW_STYLE_ARTIFACT){const data=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(process.env.AXO_VIEW_STYLE_ARTIFACT,GPU?'desktop-gpu.png':'desktop-flat.png'),Buffer.from(data.data,'base64'))}
  console.log(JSON.stringify({renderer:GPU?'WebGL actual':'FlatStage actual',geometryPreserved:await geom()===source,layout}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
