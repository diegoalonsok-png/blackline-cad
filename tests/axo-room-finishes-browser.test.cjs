'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO optional room finish controls apply to one room, undo and survive reload', {timeout:240000},async t=>{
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
  await ev(`(async()=>{const response=await fetch('/assets/ambientes/v1/amb-casa-2p-01.dxf'),cache=await caches.open('blackline-paso');await cache.put('/axo/paso/roomfinishtest',response);return true})()`);
  await call('Page.navigate',{url:base+'/axo/?lang=es&roomfinish=1#plan=roomfinishtest'});await until('window.AXO?.spec?.roomLabels?.some(q=>q.s==="Lavadero")&&AXO.spec.planRaised');
  assert.ok(await ev('!AXO.model.parts.some(p=>p.roomFinish)'));
  await ev('document.querySelector("#room-finishes").click()');await until('document.querySelector("#room-finishes-dialog[open]")');
  await ev(`(()=>{const d=document.querySelector('#room-finishes-dialog'),sel=d.querySelector('select'),o=[...sel.options].find(o=>o.textContent.includes('Lavadero'));sel.value=o.value;sel.dispatchEvent(new Event('change'));d.querySelector('[data-finish-toggle=base]').checked=true;d.querySelector('[data-finish-toggle=upper]').checked=true;d.querySelector('[data-finish-toggle=floor]').checked=true;const box=d.querySelector('[data-finish-toggle=base]').closest('fieldset');box.querySelectorAll('input[type=checkbox]')[1].checked=true;box.querySelector('input[type=color]').value='#c27a46';d.querySelector('[data-room-finish-apply]').click();return true})()`);
  await until('AXO.spec.roomFinishes?.length===1&&AXO.model.parts.some(p=>p.roomFinish==="base")&&AXO.model.parts.some(p=>p.roomFinish==="upper")');
  const a=await ev('(()=>{const p=AXO.model.parts.filter(p=>p.roomFinish);return {n:p.length,keys:[...new Set(p.map(q=>q.roomKey))],base:p.filter(q=>q.roomFinish==="base").every(q=>q.finishHex==="#c27a46"),floor:p.filter(q=>q.roomFinish==="floor").length,planGraphics:AXO.model.roomFinishGraphics?.filter(q=>q.roomFinish==="floor").length,warning:AXO.model.roomFinishWarnings}})()');console.log('Casa Gabriela finish',JSON.stringify(a));assert.equal(a.keys.length,1);assert.ok(a.base);assert.ok(a.planGraphics>0,'room plan graphic survives missing model slab');
  await ev(`(()=>{const d=document.querySelector('#room-finishes-dialog'),s=d.querySelector('select'),i=[...s.options].findIndex(o=>!o.textContent.includes('Lavadero')&&o.textContent.includes('Dormitorio'));s.value=String(i);s.dispatchEvent(new Event('change'));d.querySelector('[data-finish-toggle=base]').checked=true;d.querySelector('[data-room-finish-apply]').click();d.close();return true})()`);
  await until('AXO.spec.roomFinishes?.length===2&&new Set(AXO.model.parts.filter(p=>p.roomFinish).map(p=>p.roomKey)).size===2');
  await ev('AXO.ed.run("undo")');await until('AXO.spec.roomFinishes?.length===1');
  await ev('AXO.ed.run("redo")');await until('AXO.spec.roomFinishes?.length===2');
  await call('Page.reload');await until('window.AXO?.spec?.roomFinishes?.length===2&&new Set(AXO.model.parts.filter(p=>p.roomFinish).map(p=>p.roomKey)).size===2');
  await ev('document.querySelector("#room-finishes").click()');await until('document.querySelector("#room-finishes-dialog[open]")');
  await ev(`(()=>{const d=document.querySelector('#room-finishes-dialog'),s=d.querySelector('select');s.value=[...s.options].find(o=>o.textContent.includes('Lavadero')).value;s.dispatchEvent(new Event('change'));d.querySelector('[data-room-finish-reset]').click();d.close();return true})()`);
  await until('AXO.spec.roomFinishes?.length===1&&new Set(AXO.model.parts.filter(p=>p.roomFinish).map(p=>p.roomKey)).size===1');
  await ev('document.querySelector("#sheet-auto").click()');await until('document.querySelector("#sheets[open]")?.sheet?.()');const q=await ev('(()=>{const s=document.querySelector("#sheets").sheet();return {w:s.w,h:s.h,svg:s.svg.length,views:s.views}})()');assert.ok(q.w>0&&q.h>0&&q.svg>1000&&q.views.length);

  // A deterministic two-room fixture verifies distinct visible floor colors in both 3D and the vector plan/PDF.
  await ev(`(()=>{document.querySelector('#sheets').close();const w=(x,y,len,r=0)=>({o:'wall',x,y,z:0,r,p:{w:len,t:.2,h:2.7}});AXO.put({type:'blank',ground:'none',extra:[{o:'slab',x:0,y:0,z:-.2,p:{w:8,d:4,h:.2,drainageUse:'off'}},w(0,-2,8),w(0,2,8),w(-4,0,4,90),w(4,0,4,90),w(0,0,4,90)]});return true})()`);
  await ev('document.querySelector("#room-finishes").click()');await until('document.querySelector("#room-finishes-dialog[open]")');
  await ev(`(()=>{const d=document.querySelector('#room-finishes-dialog'),sel=d.querySelector('select');for(const [i,color] of [[0,'#e35a42'],[1,'#2677c5']]){sel.value=String(i);sel.dispatchEvent(new Event('change'));const box=d.querySelector('[data-finish-toggle=floor]').closest('fieldset');box.querySelector('[data-finish-toggle=floor]').checked=true;box.querySelectorAll('input[type=checkbox]')[1].checked=true;box.querySelector('input[type=color]').value=color;d.querySelector('[data-room-finish-apply]').click()}d.close();return true})()`);
  await until('AXO.model.parts.some(p=>p.roomFinish==="floor"&&p.finishHex==="#e35a42")&&AXO.model.parts.some(p=>p.roomFinish==="floor"&&p.finishHex==="#2677c5")');
  const raster=await ev(`(async()=>{AXO.stage.az=35;AXO.stage.el=50;AXO.stage.u.cut.value=1.2;const url=AXO.stage.image(900,700),im=new Image();im.src=url;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let red=0,blue=0;for(let i=0;i<d.length;i+=4){const [r,g,b]=[d[i],d[i+1],d[i+2]];if(r>g*1.4&&g>b*1.07&&r>60)red++;if(b>r*1.6&&b>g*1.2&&b>70)blue++}return {red,blue}})()`);console.log('3D finish pixel evidence',JSON.stringify(raster));assert.ok(raster.red>100&&raster.blue>100,'distinct 3D room finish colors');
  await ev('document.querySelector("#sheet-auto").click()');await until('document.querySelector("#sheets[open]")?.sheet?.()');const artwork=await ev('document.querySelector("#sheets").sheet().svg');assert.ok(artwork.includes("data-room-finish")&&artwork.includes("#e35a42")&&artwork.includes("#2677c5"),'both room colors appear as actual SVG plan geometry');
  const print=await ev(`(()=>{const d=document.querySelector('#sheets'),b=[...d.querySelectorAll('footer button')].find(x=>/print|imprimir/i.test(x.textContent));b.click();const f=[...document.querySelectorAll('iframe[srcdoc]')].at(-1);return {html:f.srcdoc,w:d.sheet().w,h:d.sheet().h}})()`);assert.ok(print.html.includes('#e35a42')&&print.html.includes('#2677c5'));
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const documentTree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:documentTree.frameTree.frame.id,html:print.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert.ok(bytes.length>5000);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
