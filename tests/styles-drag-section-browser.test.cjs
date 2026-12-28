'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: draggable Styles A–A marks update actual section in both views and remain absent from export', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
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
  await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');

  const view=name=>ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==='+JSON.stringify(name)+').click();true');
  const state=()=>ev('({box:window.STYLES_APP.scene.box,pct:document.querySelector("#styles-cut-percent")?.value,svg:window.STYLES_APP.last?.svg,section:document.querySelector("#sheet [data-section]")?.outerHTML,cut:document.querySelector("#sheet [data-section-mark] path:not([data-cut-hit])")?.getAttribute("d")})');
  const drag=async (target,touch=false)=>{
   await until('window.STYLES_APP.last?.cutRail?.length===17&&document.querySelector("#sheet [data-cut-hit]")');
   await ev('document.querySelector("#sheet [data-section-mark]").scrollIntoView({block:"center",inline:"center"});true');
   const coords=await ev('(()=>{const g=document.querySelector("#sheet [data-section-mark]"),M=g.parentNode.getScreenCTM(),r=window.STYLES_APP.last.cutRail,pt=i=>{const p=new DOMPoint(...r[i]).matrixTransform(M);return [p.x,p.y]},k=Number(document.querySelector("#styles-cut-percent").value)/5;return {a:pt(k),b:pt('+target+')}})()');
   const [x,y]=coords.a,[u,v]=coords.b;
   if(touch){await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:0}]});for(let j=1;j<=6;j++)await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(u-x)*j/6,y:y+(v-y)*j/6,id:0}]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
   else{await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});for(let j=1;j<=6;j++)await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+(u-x)*j/6,y:y+(v-y)*j/6,button:'none',buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:u,y:v,button:'left',buttons:0,clickCount:1})}
   try{await until('document.querySelector("#styles-cut-percent").value==="'+(target*5)+'"&&window.STYLES_APP.last.svg.includes("data-section-mark")')}catch(e){if(touch)throw Error('Touch did not reach '+target*5+'%: '+JSON.stringify(await ev('({selected:document.querySelector("#styles-cut-percent").value,events:window.__cutTouchDebug})')));throw e}
  };
  await ev('(()=>{const x=document.querySelector("#try");x.value="T-2D-L-090b";x.dispatchEvent(new Event("change"));return true})()');
  await until('window.STYLES_APP.last&&document.querySelector("#sheet svg")');
  await view('Perspective plan + perspective section');const before=await state();
  await drag(8);const after=await state();assert.equal(after.pct,'40');assert.deepEqual(after.box,before.box);assert.notEqual(after.svg,before.svg);assert.notEqual(after.section,before.section,'actual section geometry is regenerated');assert.notEqual(after.cut,before.cut);assert.ok(!after.svg.includes('data-cut-hit')&&!after.svg.includes('role="slider"'));
  await ev('document.querySelector("#sheet [data-section-mark]").focus();true');await call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});await until('document.querySelector("#styles-cut-percent").value==="45"');
  await view('Plan + perspective section');const ortho=await state();assert.equal(ortho.pct,'45');
  await drag(3);const moved=await state();assert.equal(moved.pct,'15');assert.deepEqual(moved.box,before.box);assert.notEqual(moved.svg,ortho.svg);assert.notEqual(moved.section,ortho.section,'orthogonal plan redraws the actual cut');assert.notEqual(moved.cut,ortho.cut);
  assert.ok(!moved.svg.includes('data-cut-hit')&&!moved.svg.includes('aria-valuenow'));
  await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});await ev('window.__cutTouchDebug=[];for(const type of ["pointerdown","pointermove","pointerup","pointercancel","touchstart","touchmove","touchend","touchcancel"])document.addEventListener(type,e=>window.__cutTouchDebug.push([e.type,e.pointerType||"",e.target?.tagName,!!e.target.closest?.("[data-section-mark]"),e.clientX??e.changedTouches?.[0]?.clientX,e.clientY??e.changedTouches?.[0]?.clientY]),{capture:true,passive:true});true');await drag(5,true);const touched=await state();assert.equal(touched.pct,'25');assert.notEqual(touched.section,moved.section);assert.deepEqual(touched.box,before.box);
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/interior.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});