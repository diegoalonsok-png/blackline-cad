'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const output=process.env.PORTAL_VIEWER_PROOF;if(output)fs.mkdirSync(output,{recursive:true});const requests=[];
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0)throw Error('Chrome unavailable');
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');requests.push(u.pathname);const p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2'};
   res.setHeader('Content-Type',T[path.extname(file)]||'application/octet-stream');const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');if(m){const from=+m[1],to=Math.min(data.length-1,m[2]?+m[2]:data.length-1);if(from>to){res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end();return}res.writeHead(206,{'Accept-Ranges':'bytes','Content-Length':to-from+1,'Content-Range':'bytes '+from+'-'+to+'/'+data.length}).end(data.subarray(from,to+1));return}res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',data.length);res.end(data)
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});

  await call('Network.enable');await call('Network.setBlockedURLs',{urls:['https://*']});
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await call('Page.navigate',{url:base+'/portal/?lang=es'});const frame='document.querySelector("#viewer .film")',vid=frame+'.querySelector("video")';
  await until('document.readyState==="complete"&&'+frame+'&&document.documentElement.lang==="es"&&'+vid+'.getAttribute("src").endsWith("viewer-es.mp4?v=courtyard-11-20261231")');
  const meta=await ev('(()=>{const f='+frame+',v=f.querySelector("video"),s=f.closest("section");return {prior:s.previousElementSibling.id,next:s.nextElementSibling.id,preload:v.getAttribute("preload"),w:+v.getAttribute("width"),h:+v.getAttribute("height"),poster:v.getAttribute("poster"),aria:v.getAttribute("aria-describedby"),lang:document.documentElement.lang,chapter:[...f.querySelectorAll("[data-start]")].map(b=>Number(b.dataset.startEs)),link:s.querySelector("a.pill").getAttribute("href"),nav:document.querySelector(".hero-modules a[data-portal-lang-path=\\\"/viewer/\\\"]")?.getAttribute("href")}})()');
  assert.deepEqual([meta.prior,meta.next,meta.preload,meta.w,meta.h,meta.lang],['convert','bim','none',1056,704,'es']);assert.equal(meta.poster,'media/viewer-es.webp?v=courtyard-11-20261231');assert.equal(meta.aria,'viewer-info');assert.deepEqual(meta.chapter,[0,2.5,5.5,8.25]);assert.equal(meta.link,'/viewer/?lang=es');assert.equal(meta.nav,'/viewer/?lang=es');
  await sleep(400);assert.equal(requests.filter(x=>/\/portal\/media\/viewer-.*\.mp4$/.test(x)).length,0,'no video bytes requested offscreen with preload none');
  await ev(frame+'.scrollIntoView({block:"center"});true');await until('!'+frame+'.querySelector(".transport").hidden');await ev(frame+'.querySelector("[data-start=\\\"5.5\\\"]").click();true');
  await until(vid+'.readyState>=2&&'+vid+'.currentTime>=5.4&&!'+vid+'.paused');const esVideo=await ev('({current:'+vid+'.currentTime,duration:'+vid+'.duration,width:'+vid+'.videoWidth,height:'+vid+'.videoHeight})');assert.ok(Math.abs(esVideo.duration-11)<.05);assert.deepEqual([esVideo.width,esVideo.height],[1056,704]);
  if(output){const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(output,'portal-viewer-es.png'),Buffer.from(shot.data,'base64'))}
  await ev('(()=>{const l=document.querySelector("#language");l.value="en";l.dispatchEvent(new Event("change",{bubbles:true}));return true})()');await until('document.documentElement.lang==="en"&&'+vid+'.getAttribute("src").endsWith("viewer-en.mp4?v=courtyard-11-20261231")');await ev(frame+'.querySelector("[data-start=\\\"8.25\\\"]").click();true');await until(vid+'.readyState>=2&&'+vid+'.currentTime>=8.1&&!'+vid+'.paused');
  const enVideo=await ev('({current:'+vid+'.currentTime,duration:'+vid+'.duration,width:'+vid+'.videoWidth,height:'+vid+'.videoHeight,poster:'+vid+'.getAttribute("poster")})');assert.ok(Math.abs(enVideo.duration-11)<.05);assert.deepEqual([enVideo.width,enVideo.height,enVideo.poster],[1056,704,'media/viewer-en.webp?v=courtyard-11-20261231']);
  if(output){const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(output,'portal-viewer-en.png'),Buffer.from(shot.data,'base64'))}
  assert.equal(await ev('document.querySelector("#viewer a.pill").getAttribute("href")'),'/viewer/?lang=en');
  await ev('document.querySelector("#viewer a.pill").click();true');await until('location.pathname==="/viewer/"&&window.VIEWER_STYLES_APP?.last&&document.documentElement.lang==="en"');
  console.log(JSON.stringify({meta,esVideo,enVideo,localVideoRequests:requests.filter(x=>/\/portal\/media\/viewer-.*\.mp4$/.test(x)).length}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
})().catch(e=>{console.error(e);process.exitCode=1});
