'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('AXO wood framing explicit wall assembly, native host preservation and editable dimensions', {timeout:240000},async t=>{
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
  await ev("AXO.put({type:'blank',ground:'none',extra:[{o:'wall',p:{w:8,h:3,t:.2}},{o:'window',x:-2,p:{w:1.2,h:1.1,sill:.9}},{o:'door',x:2,p:{w:.9,h:2.1}}]});AXO.ed.choose([1]);AXO.ed.open('edit');true");
  await until('document.querySelector("#wood-wall-panel")');
  const snap=()=>ev("(()=>{const w=AXO.model.parts.find(p=>p.t==='wall'&&p.own===1);return {t:AXO.spec.extra[0].p.t,actual:w.th,wood:AXO.spec.extra[0].wood||null,openings:w.openings.map(o=>[o.own,o.at,o.w,o.h,o.sill]),other:AXO.spec.extra.slice(1)}})()");
  const initial=await snap();assert.equal(initial.t,.2);assert.equal(initial.wood,null);
  const set=(aria,value)=>ev('(()=>{const n=document.querySelector("#wood-wall-panel [aria-label="+JSON.stringify('+JSON.stringify(aria)+')+"]");if(!n)throw Error("field");n.value='+JSON.stringify(String(value))+';n.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const button=name=>ev('(()=>{const b=[...document.querySelectorAll("#wood-wall-panel button")].find(q=>q.textContent==='+JSON.stringify(name)+');if(!b||b.disabled)return false;b.click();return true})()');
  await ev('document.querySelector("#wood-wall-panel").open=true;true');
  await set('Familia Wood Framing','2x4-interior');
  assert.match(await ev('document.querySelector("#wood-wall-panel").textContent'),/4\.5″/);
  assert.equal((await snap()).t,.2,'selection alone does not change source geometry');
  await button('Aplicar composición al muro');await until('AXO.spec.extra[0].wood?.id==="2x4-interior"');
  let a=await snap();assert.ok(Math.abs(a.t-.1143)<1e-9);assert.ok(Math.abs(a.actual-.1143)<1e-9);assert.deepEqual(a.openings,initial.openings);assert.deepEqual(a.other,initial.other);
  await set('Familia Wood Framing','2x6-exterior');await set('Revestimiento exterior (in)','0.875');await set('Tablero (in)','0.5');await set('Separación de montantes','24');await set('Referencia de cota','sheathing');
  await ev('document.querySelector("#wood-wall-panel").open=true;true');assert.match(await ev('document.querySelector("#wood-wall-panel svg").textContent'),/NO APTO PARA CONSTRUIR/);
  await button('Aplicar composición al muro');await until('AXO.spec.extra[0].wood?.id==="2x6-exterior"');
  a=await snap();assert.ok(Math.abs(a.t-(.5+5.5+.5+.875)*.0254)<1e-9,JSON.stringify(a));assert.deepEqual(initial.openings,a.openings);assert.equal(a.wood.spacing,24);assert.equal(a.wood.datum,'sheathing');
  await ev('(()=>{const orig=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{if(b instanceof Blob&&b.type==="application/dxf")window.__woodRef=b;return orig(b)};return true})()');
  await button('DXF líneas de referencia');await until('window.__woodRef?.type==="application/dxf"');const ref=await ev('window.__woodRef.text()');assert.match(ref,/\$INSUNITS\r\n70\r\n6/);assert.match(ref,/A-WALL-REFR/);
  const beforeReload=await snap();await call('Page.reload');await until('window.AXO?.spec?.extra?.[0]?.wood?.id==="2x6-exterior"');assert.deepEqual(await snap(),beforeReload);
  await ev('AXO.ed.choose([1]);AXO.ed.open("edit");true');await set('Familia Wood Framing','');await button('Aplicar composición al muro');await until('!AXO.spec.extra[0].wood');
  assert.ok(Math.abs((await snap()).t-beforeReload.t)<1e-9,'remove profile retains physical thickness');
  await ev('AXO.ed.run("deshacer");true');await until('AXO.spec.extra[0].wood?.id==="2x6-exterior"');assert.deepEqual(await snap(),beforeReload);
  console.log('Native wood assembly, actual metre wall, openings and saved spec verified',JSON.stringify(await snap()));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
