'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('AXO USA DXF copy: native 2D + 3D and independent ezdxf reopen', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){assert.fail('Chrome not installed')}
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+130000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});



  await call('Page.navigate',{url:base+'/axo/?lang=en'});await until('window.AXO?.ready&&document.querySelector("[data-usa-layer-export]")');
  const model={type:'blank',extra:[{o:'wall',x:0,y:0,p:{w:5,h:2.7,t:.22},op:[{at:0,w:1.2,sill:.9,h:1.1}]},{o:'wall',x:2.5,y:2,r:90,p:{w:4,h:2.7,t:.22}},{o:'slab',x:0,y:2,z:-.2,p:{w:5,d:4,h:.2}},{o:'group',parts:[{t:'bar',k:'line',a:[0,0,0],b:[3,1,0],w:.02,lay:'CUSTOM-UNCHANGED'}]}]};
  await ev('AXO.put('+JSON.stringify(model)+');true');const before=await ev('JSON.stringify(AXO.spec)');
  await ev('(()=>{const orig=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{if(b instanceof Blob&&["application/dxf","application/acad"].includes(b.type))window.__usaBlob=b;return orig(b)};document.querySelector("[data-usa-layer-export]").click();return true})()');
  await until('document.querySelector("dialog[open]")?.innerText.includes("29 USA layer definitions")');
  const dialog=()=>ev('document.querySelector("dialog[open]")?.innerText.slice(-700)');
  const button=fmt=>ev('(()=>{const e=[...document.querySelectorAll("dialog[open] button")].find(b=>b.textContent.startsWith('+JSON.stringify(fmt)+'));e.click();return true})()');
  await ev('(()=>{const d=document.querySelector("dialog[open]");for(const l of d.querySelectorAll("label")){const s=l.querySelector("select");if(l.firstChild?.textContent.trim()==="DOORS")s.value="A-DOOR"}return true})()');
  await button('DXF');await until('document.querySelector("dialog[open]")?.innerText.includes("Verified exported copy")||document.querySelector("dialog[open]")?.innerText.includes("Export stopped")');assert.match(await dialog(),/Verified exported copy/,await dialog());
  assert.equal(await ev('JSON.stringify(AXO.spec)'),before);
  const plan=await ev('window.__usaBlob.text()');assert.match(plan,/A-DOOR/);assert.match(plan,/CUSTOM-UNCHANGED/);fs.writeFileSync(path.join(temp,'plan.dxf'),plan);assert.equal(await ev('[...document.querySelectorAll("dialog[open] button")].find(b=>b.textContent.startsWith("DWG")).disabled'),true);
  await ev('(()=>{const s=document.querySelector("dialog[open] select");s.value="3d";s.dispatchEvent(new Event("change"));window.__usaBlob=null;return true})()');await until('document.querySelector("dialog[open]")?.innerText.includes("29 USA layer definitions")');await button('DXF');await until('document.querySelector("dialog[open]")?.innerText.includes("Verified exported copy")||document.querySelector("dialog[open]")?.innerText.includes("Export stopped")');assert.match(await dialog(),/Verified exported copy/,await dialog());assert.equal(await ev('JSON.stringify(AXO.spec)'),before);fs.writeFileSync(path.join(temp,'model3d.dxf'),await ev('window.__usaBlob.text()'));
  // Real converter and explicit independent 3DFACE, INSERT, member-layer block
  // and exact Z controls, including rejection of geometry loss.
  const fixture=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1009','9','$INSUNITS','70','6','9','$MEASUREMENT','70','1','0','ENDSEC','0','SECTION','2','TABLES','0','TABLE','2','LTYPE','70','1','0','LTYPE','2','CONTINUOUS','70','0','3','Solid','72','65','73','0','40','0','0','ENDTAB','0','TABLE','2','LAYER','70','3','0','LAYER','2','0','70','0','62','7','6','CONTINUOUS','0','LAYER','2','CUSTOM','70','0','62','3','6','CONTINUOUS','0','LAYER','2','DOORS','70','0','62','7','6','CONTINUOUS','0','ENDTAB','0','ENDSEC','0','SECTION','2','BLOCKS','0','BLOCK','8','CUSTOM','2','KEPT','70','0','10','0','20','0','30','0','3','KEPT','1','','0','LINE','8','CUSTOM','10','0','20','0','30','0','11','2','21','1','31','0','0','ENDBLK','8','CUSTOM','0','ENDSEC','0','SECTION','2','ENTITIES','0','3DFACE','8','CUSTOM','10','1','20','1','30','2','11','4','21','1','31','2','12','4','22','3','32','3','13','1','23','3','33','3','0','INSERT','8','DOORS','2','KEPT','10','1','20','2','30','3','41','1','42','1','43','1','50','30','0','ENDSEC','0','EOF'].join('\r\n')+'\r\n';
  const x=await ev(`(async()=>{const M=await import('/axo/us-layer-export.mjs'),P=globalThis.BlacklineUSLayerProfile,convert=(bytes,direction,allowPartial)=>new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'});w.onmessage=e=>{w.terminate();e.data.error?no(Error(e.data.error)):ok(e.data.output)};w.postMessage({bytes,direction,allowPartial},[bytes])});const v=await M.buildUSAExport(${JSON.stringify(fixture)},P,convert,{DOORS:'A-DOOR'});return {count:v.count,layers:v.layers,version:v.version,dxf:v.dxf}})()`);
  assert.equal(x.count,4);assert.equal(x.layers,32);assert.match(x.version,/^AC10/);fs.writeFileSync(path.join(temp,'fixture.dxf'),x.dxf);const independent=spawnSync('python3',[path.join(root,'tests/verify-axo-usa-dxf.py'),temp],{encoding:'utf8'});assert.equal(independent.status,0,independent.stdout+independent.stderr);console.log(independent.stdout);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
