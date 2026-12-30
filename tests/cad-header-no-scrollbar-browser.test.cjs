'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('CAD real header has no native horizontal scrollbar while navigation remains accessible', {timeout:240000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});


  await call('Page.navigate',{url:base+'/?lang=en'});await until('window.CAD2D_CORE&&document.querySelector(".app.blackline-modern > header.brandbar")&&document.querySelector("#blThemeToggle")');
  const state=()=>ev(`(()=>{const app=document.querySelector(".app.blackline-modern"),h=app.querySelector("header.brandbar"),r=h.querySelector(".right"),tabs=app.querySelector("#tabs"),box=e=>{const c=getComputedStyle(e),b=e.getBoundingClientRect();return {width:c.scrollbarWidth,overflow:c.overflowX,track:getComputedStyle(e,"::-webkit-scrollbar").display,reserved:e.offsetHeight-e.clientHeight-parseFloat(c.borderTopWidth)-parseFloat(c.borderBottomWidth),left:e.scrollLeft,client:e.clientWidth,scroll:e.scrollWidth,top:b.top,bottom:b.bottom}};return {theme:app.classList.contains("bl-light")?"light":"dark",outer:box(h),right:box(r),tabs:tabs.getBoundingClientRect().top,bodyWidth:document.body.clientWidth}})()`);
  const shot=async name=>{const dir=process.env.CAD_HEADER_EVIDENCE;if(!dir)return;fs.mkdirSync(dir,{recursive:true});const s=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(s.data,'base64'))};
  const check=q=>{assert.equal(q.outer.width,'none',JSON.stringify(q));assert.equal(q.outer.track,'none');assert.ok(q.outer.reserved<=1,JSON.stringify(q));assert.equal(q.outer.overflow,'auto');assert.equal(q.right.width,'none');assert.ok(q.right.reserved<=1);assert.ok(Math.abs(q.tabs-q.outer.bottom)<4,JSON.stringify(q));};
  for(const [width,height] of [[2048,887],[1280,720],[390,844]]){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});await sleep(150);
   await ev('document.querySelector(".brandbar").scrollLeft=0;document.querySelector(".brandbar .right").scrollLeft=0;true');let q=await state();check(q);console.log("Header no-track real box",width,height,JSON.stringify(q));await shot('header-'+width+'-'+q.theme);
   if(q.outer.scroll>q.outer.client+2){const pt=await ev('(()=>{const h=document.querySelector(".brandbar"),b=h.getBoundingClientRect();return {x:b.x+Math.min(60,b.width*.2),y:b.y+b.height/2}})()');await call('Input.dispatchMouseEvent',{type:'mouseWheel',...pt,deltaX:400,deltaY:0});await sleep(140);assert.ok((await state()).outer.left>0,'native horizontal trackpad/wheel still moves hidden-track header')}
   if(width<500)assert.ok(q.outer.scroll>q.outer.client+2,'narrow header actually overflows and remains reachable');
   // Focus the trailing real header button (native browser scrolling), not a synthetic control.
   const focus=await ev('(()=>{const b=document.querySelector("#blThemeToggle");b.focus();const r=b.getBoundingClientRect(),h=document.querySelector(".brandbar").getBoundingClientRect();return {active:document.activeElement===b,inView:r.left>=h.left-1&&r.right<=h.right+1,rect:[r.left,r.right,h.left,h.right]}})()');assert.ok(focus.active&&focus.inView,JSON.stringify(focus));const before=(await state()).theme;
   const point=await ev('(()=>{const b=document.querySelector("#blThemeToggle"),r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,hit:b===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)||b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}})()');assert.ok(point.hit,JSON.stringify(point));await call('Input.dispatchMouseEvent',{type:'mousePressed',x:point.x,y:point.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x,y:point.y,button:'left',clickCount:1});await until('document.querySelector(".app.blackline-modern").classList.contains("bl-light")==='+String(before==='dark'));q=await state();assert.notEqual(q.theme,before);check(q);await shot('header-'+width+'-'+q.theme);
   // The nested right cluster remains an independently scrollable row if needed.
   if(q.right.scroll>q.right.client+2){const next=await ev('(()=>{const r=document.querySelector(".brandbar .right");r.scrollLeft=r.scrollWidth;return r.scrollLeft})()');assert.ok(next>0);await ev('document.querySelector(".brandbar .right").scrollLeft=0;true')}
   await ev('document.querySelector("#cadSearchOpen").focus();true');const first=await ev('(()=>{const b=document.querySelector("#cadSearchOpen"),r=b.getBoundingClientRect(),h=document.querySelector(".brandbar").getBoundingClientRect();return document.activeElement===b&&r.left>=h.left-1&&r.right<=h.right+1})()');assert.ok(first,'Search still reachable after trailing controls');
  }
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
