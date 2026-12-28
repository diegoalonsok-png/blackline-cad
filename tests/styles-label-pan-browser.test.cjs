'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles section label selection during zoom pan', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-house-paper-'));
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
  ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)});
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});

 await call('Page.navigate',{url:base+'/styles/?lang=en'});
 await until('window.STYLES_APP?.last&&document.querySelector("#styles")');
 await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Perspective plan + perspective section").click();true');
 await until('document.querySelector("#sheet [data-perspective-plan]")&&document.querySelector("#sheet [data-section]")');
 await ev('Array.from(document.querySelectorAll("#styles button")).find(x=>x.textContent.trim()==="Amber").click();true');
 await until('document.querySelector("#sheet [data-perspective-plan]")&&document.querySelector("#sheet [data-section]")');
 const title='[...document.querySelectorAll("#sheet svg text")].find(x=>x.textContent.includes("02")&&x.textContent.includes("PERSPECTIVE SECTION"))';
 await ev(title+'.scrollIntoView({block:"center"});true');
 const rect=()=>ev('(()=>{const t='+title+',r=t.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,text:t.textContent,outer:t.outerHTML,select:getComputedStyle(t).userSelect}})()');
 let a=await rect();assert.ok(a.w>0&&a.h>0);assert.equal(a.select,'none');assert.match(a.outer,/<text /);assert.doesNotMatch(a.outer,/fill=|stroke=/);await until('document.querySelector("#sheet .blZoom")');
 await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:a.x+a.w/2,y:a.y+a.h/2,deltaY:-500,deltaX:0});await sleep(200);a=await rect();assert.equal(a.select,'none');const oldViewBox=await ev('document.querySelector("#sheet svg").getAttribute("viewBox")');
 const x=a.x+2,y=a.y+a.h/2;await call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'});await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});for(let i=1;i<=8;i++)await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+i*a.w/9,y,button:'left',buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+8*a.w/9,y,button:'left',buttons:0,clickCount:1});
 const sel=await ev('({text:window.getSelection().toString(),type:window.getSelection().type,zoom:document.querySelector("#sheet .blZoom output").textContent})');assert.equal(sel.text,'');assert.notEqual(sel.type,'Range');if(await ev('document.querySelector("#sheet svg").getAttribute("viewBox")')===oldViewBox){const p=await ev('(()=>{const r=document.querySelector("#sheet svg").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',buttons:1,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x-120,y:p.y,button:'left',buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x-120,y:p.y,button:'left',buttons:0,clickCount:1})}assert.notEqual(await ev('document.querySelector("#sheet svg").getAttribute("viewBox")'),oldViewBox,'preview pans normally');
 // A direct text drag at 100% can still highlight the SVG label even when no pan occurs.
 await ev('document.querySelector("#sheet .blZoom button:last-child").click();true');a=await rect();let x2=a.x+1,y2=a.y+a.h/2;await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x2,y:y2,button:'none'});await call('Input.dispatchMouseEvent',{type:'mousePressed',x:x2,y:y2,button:'left',buttons:1,clickCount:1});for(let i=1;i<=8;i++)await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x2+i*a.w/9,y:y2,button:'left',buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:x2+8*a.w/9,y:y2,button:'left',buttons:0,clickCount:1});const sel2=await ev('({text:window.getSelection().toString(),type:window.getSelection().type,zoom:document.querySelector("#sheet .blZoom output").textContent})');assert.equal(sel2.text,'');assert.notEqual(sel2.type,'Range');
 const svg=await ev('(async()=>{const saved=URL.createObjectURL,old=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return saved.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#svg").click();return await blob.text()}finally{URL.createObjectURL=saved;HTMLAnchorElement.prototype.click=old}})()');assert.match(svg,/02   PERSPECTIVE SECTION   A–A/);assert.doesNotMatch(svg,/user-select/);
 const printed=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');assert.match(printed,/02   PERSPECTIVE SECTION   A–A/);assert.doesNotMatch(printed,/user-select/);

 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});