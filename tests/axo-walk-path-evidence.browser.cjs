'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO editable route records and decodes real MP4', {timeout:900000},async t=>{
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
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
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
  await call('Page.navigate',{url:base+'/axo/?lang=en'});await until('window.AXO?.ready');


  const raw={type:'blank',ground:'none',extra:[{o:'slab',x:0,y:0,z:-.2,p:{w:8,d:6,h:.2}},{o:'wall',p:{w:8,h:2.7,t:.2},x:0,y:-3,z:0,op:[{at:0,w:1.2,h:2.1,sill:0,door:true},{at:2,w:1.4,h:1.3,sill:.8}]},{o:'wall',p:{w:8,h:2.7,t:.2},x:0,y:3,z:0},{o:'wall',p:{w:6,h:2.7,t:.2},x:-4,y:0,z:0,r:90},{o:'wall',p:{w:6,h:2.7,t:.2},x:4,y:0,z:0,r:90}]};
  await ev('AXO.put('+JSON.stringify(raw)+');true');const saved=await ev('JSON.stringify(AXO.spec)');await ev('AXO.ed.setSun({on:true,hour:12,month:3});true');await ev('AXO.ed.see("film");true');await until('document.querySelector("#film[open]")');
  const set=async(label,val)=>ev('(()=>{let q=[...document.querySelectorAll("#film select")].find(x=>x.getAttribute("aria-label")==='+JSON.stringify(label)+');q.value='+JSON.stringify(val)+';q.dispatchEvent(new Event("change"));return true})()');
  await set('Camera','path');await set('Format','640x360');await set('Length','5');await set('Sun','still');
  const clear=()=>ev('Array.from(document.querySelectorAll("#walk-path button")).find(x=>x.textContent.includes("Clear")).click();true');
  const add=async(x,y)=>ev('(()=>{const m=document.querySelector("[data-walk-map]"),p=new DOMPoint('+x+','+(-y)+').matrixTransform(m.getScreenCTM());m.dispatchEvent(new MouseEvent("click",{clientX:p.x,clientY:p.y,bubbles:true}));return true})()');
  await clear();await add(2,-4.2);await add(2,-1.2);assert.equal(await ev('document.querySelector("#film button.go").disabled'),true);
  await clear();await add(0,-4.2);await add(0,-1.2);assert.equal(await ev('document.querySelector("#film button.go").disabled'),false);
  await ev('(()=>{const u=URL.createObjectURL;URL.createObjectURL=b=>{if(b instanceof Blob&&b.type.startsWith("video/"))window.walkBlob=b;return u.call(URL,b)};HTMLAnchorElement.prototype.click=function(){window.walkName=this.download};document.querySelector("#film button.go").click();return true})()');
  for(let end=Date.now()+240000;Date.now()<end;){if(await ev('!!window.walkBlob'))break;await sleep(500)}
  assert.equal(await ev('!!window.walkBlob'),true,await ev('document.querySelector("#film footer").textContent'));
  const decoded=await ev('(async()=>{const b=window.walkBlob,h=new Uint8Array(await b.slice(0,12).arrayBuffer()),v=document.createElement("video");v.muted=true;v.src=URL.createObjectURL(b);await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error("video decode"))});const c=document.createElement("canvas");c.width=80;c.height=45;const q=c.getContext("2d");q.drawImage(v,0,0,80,45);const a=q.getImageData(0,0,80,45).data;await new Promise((ok,no)=>{v.onseeked=ok;v.onerror=no;v.currentTime=2.5});q.drawImage(v,0,0,80,45);const d=q.getImageData(0,0,80,45).data;let changed=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-d[i])+Math.abs(a[i+1]-d[i+1])+Math.abs(a[i+2]-d[i+2])>24)changed++;return {mime:b.type,name:window.walkName,box:String.fromCharCode(...h.slice(4,8)),bytes:b.size,w:v.videoWidth,h:v.videoHeight,duration:v.duration,changed}})()');
  console.log('Decoded walking video',decoded);assert.equal(decoded.box,'ftyp');assert.match(decoded.mime,/video\/mp4/);assert.match(decoded.name,/\.mp4$/);assert.equal(decoded.w,640);assert.equal(decoded.h,360);assert.ok(decoded.duration>=4.8&&decoded.duration<=5.2);assert.ok(decoded.changed>20);assert.equal(await ev('JSON.stringify(AXO.spec)'),saved);
  const first=await ev('(async()=>{const v=document.createElement("video");v.src=URL.createObjectURL(walkBlob);await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=no});await new Promise((ok,no)=>{v.onseeked=ok;v.onerror=no;v.currentTime=1});const c=document.createElement("canvas");c.width=80;c.height=45;const q=c.getContext("2d");q.drawImage(v,0,0,80,45);return Array.from(q.getImageData(0,0,80,45).data)})()');
  await set('Visual style','amber');
  const toggle=async(label,on)=>ev('(()=>{let q=[...document.querySelectorAll("#film input")].find(x=>x.getAttribute("aria-label")==='+JSON.stringify(label)+');q.checked='+on+';q.dispatchEvent(new Event("change"));return true})()');
  const range=async(label,v)=>ev('(()=>{let q=[...document.querySelectorAll("#film input")].find(x=>x.getAttribute("aria-label")==='+JSON.stringify(label)+');q.value='+JSON.stringify(v)+';q.dispatchEvent(new Event("change"));return true})()');
  await toggle('Shadows',true);await range('Shadow strength',90);await toggle('Sunlight',true);await range('Sunlight strength',90);await toggle('Room lights',true);await toggle('Object lights',true);await toggle('Transparent glass',true);await toggle('Enhanced details',true);
  await ev('window.walkBlob=null;document.querySelector("#film button.go").click();true');
  for(let end=Date.now()+360000;Date.now()<end;){if(await ev('!!window.walkBlob'))break;await sleep(500)}
  assert.equal(await ev('!!window.walkBlob'),true,await ev('document.querySelector("#film footer").textContent'));
  const styled=await ev('(async()=>{const b=walkBlob,h=new Uint8Array(await b.slice(0,12).arrayBuffer()),v=document.createElement("video");v.src=URL.createObjectURL(b);await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=no});await new Promise((ok,no)=>{v.onseeked=ok;v.onerror=no;v.currentTime=1});const c=document.createElement("canvas");c.width=80;c.height=45;const q=c.getContext("2d");q.drawImage(v,0,0,80,45);return {mime:b.type,box:String.fromCharCode(...h.slice(4,8)),duration:v.duration,bytes:b.size,w:v.videoWidth,h:v.videoHeight,pixels:Array.from(q.getImageData(0,0,80,45).data)}})()');
  let changed=0,delta=0;for(let i=0;i<first.length;i+=4){const d=Math.abs(first[i]-styled.pixels[i])+Math.abs(first[i+1]-styled.pixels[i+1])+Math.abs(first[i+2]-styled.pixels[i+2]);delta+=d;if(d>24)changed++}
  console.log('Styled MP4', {mime:styled.mime,box:styled.box,w:styled.w,h:styled.h,duration:styled.duration,bytes:styled.bytes,changed,meanRgbDelta:delta/(first.length/4)});
  assert.equal(styled.box,'ftyp');assert.equal(styled.w,640);assert.equal(styled.h,360);assert.ok(styled.duration>=4.8&&styled.duration<=5.2);assert.ok(changed>100);assert.equal(await ev('JSON.stringify(AXO.spec)'),saved);
  if(process.env.AXO_WALK_SAMPLE){const data=await ev('(async()=>await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(",")[1]);r.onerror=no;r.readAsDataURL(window.walkBlob)}))()');fs.writeFileSync(process.env.AXO_WALK_SAMPLE,Buffer.from(data,'base64'))}

 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
