'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: 390px AXO mobile review uses a separate canvas, touch, live layers and read-only house data', {timeout:240000},async t=>{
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  await ev(`AXO.put({type:'blank',ground:'none',levels:[{n:'PB',z:0},{n:'PA',z:3.2}],extra:[{o:'wall',x:0,y:2,p:{w:6,h:3,t:.2}},{o:'wall',x:0,y:-2,p:{w:6,h:3,t:.2}},{o:'wall',x:-3,y:0,r:90,p:{w:4,h:3,t:.2}},{o:'wall',x:3,y:0,r:90,p:{w:4,h:3,t:.2}},{o:'slab',z:3,p:{w:6,d:4,h:.2}},{o:'wc',x:1,y:1,p:{w:.4,d:.7}}]});true`);
  await until('document.querySelector("#axo-review-launch")&&getComputedStyle(document.querySelector("#axo-review-launch")).display!=="none"');
  const click=async q=>{const r=await ev(`(()=>{const n=document.querySelector(${JSON.stringify(q)}),b=n.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x,y:r.y}]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
  const snapshot=()=>ev('JSON.stringify({spec:AXO.spec,saved:localStorage.getItem("axo-last"),hash:location.hash,count:AXO.model.parts.length})');
  const before=await snapshot();
  assert.equal(await ev('innerWidth'),390);
  await click('#axo-review-launch');await until('document.querySelector("#axo-review")?.open');
  const size=await ev(`(()=>{let c=document.querySelector("#review-canvas"),r=c.getBoundingClientRect();return [r.width,r.height,document.querySelector("#axo-review").scrollWidth]})()`);
  assert.ok(size[0]>330&&size[0]<=390&&size[1]>350&&size[2]<=390,'review viewport '+size);
  const signature=`(()=>{const c=document.querySelector('#review-canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let i=0;i<d.length;i+=16)h=Math.imul(h^(d[i]|d[i+1]<<8|d[i+2]<<16|d[i+3]<<24),16777619);return h})()`;
  const image=()=>ev(signature);
  const rendered="(()=>{const c=document.querySelector(\"#review-canvas\"),d=c.getContext(\"2d\").getImageData(0,0,c.width,c.height).data;let colors=new Set(),different=0,first=d[0]+\":\"+d[1]+\":\"+d[2];for(let i=0;i<d.length;i+=128)if(d[i+3]===255){const k=d[i]+\":\"+d[i+1]+\":\"+d[i+2];colors.add(k);if(k!==first)different++}return colors.size>=3&&different>50})()";
  const changed=old=>until(`(${rendered})&&(${signature})!==${old}`);
  await until(`document.querySelector("#review-canvas").width>300`);
  // Resize and first paint run on separate frames; require actual opaque model pixels.
  await until(rendered);
  const original=await image();
  await click('[data-review-view="plan"]');await until('!document.querySelector(".review-cut").hidden');await changed(original);
  // Horizontal cut must render actual filled wall faces, not a roof-only top projection.
  await until(`(()=>{const c=document.querySelector("#review-canvas"),d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]===120&&d[i+1]===125&&d[i+2]===130)n++;return n>50})()`);
  const plan=await image(),r=await ev(`(()=>{const b=document.querySelector("#review-canvas").getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:r.x-30,y:r.y},{id:2,x:r.x+30,y:r.y}]});await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:r.x-65,y:r.y},{id:2,x:r.x+65,y:r.y}]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await changed(plan);
  const zoomed=await image();await click('[data-review-view="section"]');await changed(zoomed);const section=await image();assert.notEqual(section,plan);
  await ev('document.querySelector("#review-cut").value=1.5;document.querySelector("#review-cut").dispatchEvent(new Event("input",{bubbles:true}));true');await changed(section);
  await click('#axo-review .review-footer button:first-child');await until('!document.querySelector(".review-drawer").hidden');assert.ok(await ev('document.querySelector(".review-drawer").textContent.includes("Muros")'));
  const visible=await image();await click('#axo-review .review-layer input');await changed(visible);
  await click('#axo-review .review-footer button:last-child');await until('document.querySelector(".review-drawer").textContent.includes("Superficie")');
  assert.ok(await ev('document.querySelector(".review-drawer .review-data").textContent.includes("m²")'));
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Delete',code:'Delete',windowsVirtualKeyCode:46});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Delete',code:'Delete',windowsVirtualKeyCode:46});
  assert.equal(await snapshot(),before);
  await click('#axo-review .review-top button');await until('!document.querySelector("#axo-review")');assert.equal(await snapshot(),before);
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});await until('getComputedStyle(document.querySelector("#axo-review-launch")).display==="none"');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
