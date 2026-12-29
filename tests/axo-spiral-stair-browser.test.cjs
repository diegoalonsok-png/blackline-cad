'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO spiral metal tool, native diameter change, circular opening, section and undo', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-spiral-'));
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

  await ev('AXO.put({type:"blank",extra:[{o:"slab",z:3,p:{w:10,d:10,h:.2}},{o:"stair-spiral-metal",x:1,y:1,r:35,p:{h:3.2,diameter:2.2,n:18,innerRadius:.1,turnAngle:360}}]});true');await until('AXO.model.stairOpenings.length===1');
  assert.ok(await ev('[...document.querySelectorAll("#bar button")].some(b=>b.title==="Escalera caracol metálica · pasamanos")'));
  await ev('AXO.ed.choose([2]);AXO.ed.open("edit");true');await until('document.querySelector("#edit input[aria-label=\\"Diámetro exterior\\"][type=text]")');
  const before=await ev('AXO.model.stairOpeningReport.areaRemoved');
  await ev('(()=>{const n=document.querySelector("#edit input[aria-label=\\"Diámetro exterior\\"][type=text]");n.value="2.4";n.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('AXO.spec.extra[1].p.diameter===2.4');
  assert.ok(await ev('AXO.model.stairOpeningReport.areaRemoved')>before);
  await ev('(()=>{const n=document.querySelector("#edit input[aria-label=\\"Radio interior\\"][type=text]");n.value="2";n.dispatchEvent(new Event("change",{bubbles:true}));return true})()');assert.equal(await ev('AXO.spec.extra.length'),2);assert.equal(await ev('AXO.spec.extra[1].p.innerRadius'),.1);
  await ev('AXO.ed.see("section");true');await until('AXO.stage.u.side.value.toArray().some(Number.isFinite)');await ev('AXO.ed.see("model");AXO.ed.run("undo");true');await until('AXO.spec.extra[1].p.diameter===2.2');
  const dx=await ev('(async()=>{const P=await import("/axo/plan.mjs"),M=await import("/axo/model.mjs"),C=await import("/axo/colors.mjs");return P.toDXF(AXO.model,"3d",{layerOf:C.layerOf,solids:M.solids,faces:M.faces,names:{}})})()');assert.match(dx,/3DFACE/);assert.match(dx,/STAIRS/);
  // Actual family selector: change the same existing, connected native stair to material-specific geometry.
  const chooseFamily=(label,value)=>ev(`(()=>{const f=[...document.querySelectorAll('#edit label')].find(q=>q.textContent.startsWith(${JSON.stringify(label)}));const s=f?.querySelector('select');if(!s||![...s.options].some(o=>o.value===${JSON.stringify(value)}))return false;s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  const field=(label,value)=>ev(`(()=>{const f=document.querySelector('#edit input[type=text][aria-label='+JSON.stringify(${JSON.stringify(label)})+']');if(!f)return false;f.value=${JSON.stringify(value)};f.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  const oldSource=await ev('JSON.stringify(AXO.spec.extra[0])'),place=await ev('JSON.stringify([AXO.spec.extra[1].x,AXO.spec.extra[1].y,AXO.spec.extra[1].r])');
  await ev('AXO.ed.choose([2]);AXO.ed.open("edit");true');assert.equal(await chooseFamily('Familia / tipo de caracol','stair-spiral-concrete'),true);await until('AXO.spec.extra[1].o==="stair-spiral-concrete"&&AXO.model.parts.some(p=>p.spiralWaist&&p.m==="concrete")');
  assert.equal(await ev('JSON.stringify(AXO.spec.extra[0])'),oldSource);assert.equal(await ev('JSON.stringify([AXO.spec.extra[1].x,AXO.spec.extra[1].y,AXO.spec.extra[1].r])'),place);assert.equal(await ev('AXO.model.stairOpenings[0].target'),3.2);assert.equal(await ev('AXO.spec.extra[1].p.diameter'),2.2);
  assert.equal(await field('Espesor vertical de losa','0.18'),true);await until('AXO.spec.extra[1].p.waistThickness===.18');assert.equal(await field('Poste cada N huellas','3'),true);await until('AXO.spec.extra[1].p.postEvery===3');
  await ev('AXO.ed.see("section");true');await until('AXO.stage.u.side.value.toArray().some(Number.isFinite)');
  const proof=process.env.AXO_STAIR_RAIL_EVIDENCE_DIR;if(proof){fs.mkdirSync(proof,{recursive:true});const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(proof,'actual-concrete-section.png'),Buffer.from(shot.data,'base64'))}
  await ev('AXO.ed.see("model");AXO.ed.choose([2]);AXO.ed.open("edit");true');assert.equal(await chooseFamily('Familia / tipo de caracol','stair-spiral-wood'),true);await until('AXO.spec.extra[1].o==="stair-spiral-wood"&&AXO.model.parts.some(p=>p.spiralSupport&&p.m==="metal")');assert.ok(await ev('AXO.model.parts.some(p=>p.spiralTread&&p.m==="wood")&&AXO.model.parts.some(p=>p.spiralHandrail&&p.m==="wood")'));
  await ev('AXO.ed.open("insert");true');const newIds=['stair-spiral-concrete','stair-spiral-wood','stair-l-steel','stair-u-wood','rail-glass-frameless','rail-timber-balusters','rail-metal-cross','rail-concrete-parapet','rail-wall-handrail'];assert.equal(await ev('JSON.stringify('+JSON.stringify(newIds)+'.filter(o=>document.querySelector("#insert [data-o="+o+"]")))'),JSON.stringify(newIds));
  // Palette entry calls the real insertion tool, then actual native add/selection handler.
  await ev('document.querySelector("#insert [data-o=rail-glass-frameless]").click();true');await until('AXO.ed.tool?.o==="rail-glass-frameless"');await ev('AXO.ed.arm(null);AXO.ed.add({o:"rail-glass-frameless",x:0,y:4,z:3.2,p:{w:4,h:1.05,postSpacing:1.2}});AXO.ed.open("edit");true');await until('AXO.spec.extra[2]?.o==="rail-glass-frameless"');
  const oldPanels=await ev('AXO.model.parts.filter(p=>p.own===3&&p.railRole==="panel").length');assert.equal(await field('Módulo de panel','0.5'),true);await until('AXO.spec.extra[2].p.postSpacing===.5');assert.ok(await ev('AXO.model.parts.filter(p=>p.own===3&&p.railRole==="panel").length')>oldPanels);
  assert.equal(await chooseFamily('Familia / tipo','rail-timber-balusters'),true);await until('AXO.spec.extra[2].o==="rail-timber-balusters"');assert.ok(await ev('AXO.model.parts.filter(p=>p.own===3&&p.railRole==="baluster"&&p.m==="wood").length>4'));
  const preserved=await ev('JSON.stringify(AXO.spec.extra[2])');assert.equal(await field('Módulo de balaustre','0.07'),true);await until('AXO.spec.extra[2].p.infillSpacing===.07');const valid=await ev('JSON.stringify(AXO.spec.extra[2])');assert.equal(await field('Ancho de relleno','0.1'),true);assert.equal(await ev('JSON.stringify(AXO.spec.extra[2])'),valid,'invalid edit preserves existing native rail');await ev('AXO.ed.run("undo");true');await until('JSON.stringify(AXO.spec.extra[2])==='+JSON.stringify(preserved));
  // Use the real AXO export action, and prove class/material source bridge data.
  const native=await ev('(async()=>{const M=await import("/axo/model.mjs");return M.toCAD(AXO.model).records.filter(r=>r.ifcNativeProps?.NativeType?.startsWith("stair-spiral-wood")||r.ifcNativeProps?.NativeType?.startsWith("rail-timber-balusters")).map(r=>[r.ifcClass,r.ifcMaterial,r.setId,r.ifcNativeProps.NativeType,r.meshVertices.length])})()');assert.ok(native.some(r=>r[0]==='stair'&&r[1]==='wood-oak'&&r[4]>0));assert.ok(native.some(r=>r[0]==='railing'&&r[1]==='wood-oak'&&r[4]>0));
  const download=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{AXO.ed.file("dxf3d");for(let i=0;i<300&&!blob;i++)await new Promise(r=>setTimeout(r,100));if(!blob)throw Error("No native DXF download");return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');assert.match(download,/3DFACE/);assert.match(download,/ESCALERAS|STAIRS/);if(proof)fs.writeFileSync(path.join(proof,'actual-axo-family-3d.dxf'),download);
  await call('Page.reload');await until('window.AXO?.ready&&AXO.spec.extra[1].o==="stair-spiral-wood"&&AXO.spec.extra[2].o==="rail-timber-balusters"');assert.ok(await ev('AXO.model.stairOpenings.length===1'));
  // Gallery of separate examples for visual inspection only; never saved to user catalog.
  await ev('AXO.put({type:"blank",ground:"none",extra:[{o:"stair-spiral-metal",x:-3,y:0},{o:"stair-spiral-concrete",x:0,y:0},{o:"stair-spiral-wood",x:3,y:0},{o:"stair-l-steel",x:-3,y:4},{o:"stair-u-wood",x:3,y:4}]});AXO.ed.see("model");AXO.ed.open("model");true');await until('AXO.model.parts.some(p=>p.spiralWaist)&&AXO.model.parts.some(p=>p.nativeStairRole==="landing")');if(proof){await sleep(250);const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(proof,'actual-native-stair-gallery.png'),Buffer.from(shot.data,'base64'))}
  await ev('AXO.put({type:"blank",ground:"none",extra:'+JSON.stringify(['rail-glass-frameless','rail-timber-balusters','rail-metal-cross','rail-concrete-parapet','rail-wall-handrail'].map((o,i)=>({o,x:0,y:i*1.6,p:{w:3.5,railRise:0}})))+'});AXO.ed.see("model");AXO.ed.open("model");true');await until('AXO.model.parts.some(p=>p.railRole==="cross")');if(proof){await sleep(250);const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(proof,'actual-native-rail-gallery.png'),Buffer.from(shot.data,'base64'))}
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
