'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO Mind appearance, desktop/mobile, persistence and paper isolation', {timeout:330000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-axo-appearance-'));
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
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  await until('document.querySelector("#axo-brush:not([hidden])")');
  const raw={type:'blank',p:{w:8,d:6},ground:'none',levels:[{n:'PB',z:0}],extra:[{o:'slab',p:{w:8,d:6,h:.2},x:0,y:0,z:-.2},... [{x:0,y:-3,r:0,w:8},{x:0,y:3,r:0,w:8},{x:-4,y:0,r:90,w:6},{x:4,y:0,r:90,w:6}].map(q=>({o:'wall',x:q.x,y:q.y,z:0,r:q.r,p:{w:q.w,h:2.7,t:.2}}))]};
  await ev('AXO.put('+JSON.stringify(raw)+');true'); const source=await ev('JSON.stringify(AXO.spec)');
  const theme=()=>ev('(()=>{let r=document.documentElement,p=getComputedStyle(document.querySelector("#panel")),s=getComputedStyle(document.querySelector("#stage"));return {theme:r.dataset.axoTheme,cover:r.dataset.axoCover,card:p.backgroundColor,fg:p.color,radius:p.borderRadius,stage:s.backgroundColor,ink:JSON.stringify(AXO.spec.ink),controls:document.querySelectorAll("#tabs button").length,root:getComputedStyle(r).getPropertyValue("--paper")}})()');
  const click=async selector=>{await until('document.querySelector('+JSON.stringify(selector)+')');const xy=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.scrollIntoView({block:"nearest",inline:"nearest"});const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}})()');assert.ok(xy.hit,'visible button '+selector);await call('Input.dispatchMouseEvent',{type:'mousePressed',x:xy.x,y:xy.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:xy.x,y:xy.y,button:'left',clickCount:1})};
  const initial=await theme();assert.equal(initial.theme,'light');assert.equal(initial.radius,'14px');assert.ok(initial.controls>=4);
  // Header regression: the actual CAD handoff remains fully visible independently
  // of the scrollable tool row, including a high-DPR 1024 CSS / 2048 physical viewport.
  const headerSnapshot=()=>ev(`(()=>{const h=document.querySelector('body>header'),n=h.querySelector('nav'),a=document.querySelector('#cad'),m=h.querySelector('.mark'),b=x=>{const r=x.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}},A=b(a),N=b(n),M=b(m),inside=(x,r)=>x.left>=r.left-1&&x.right<=r.right+1&&x.top>=r.top-1&&x.bottom<=r.bottom+1;return {width:innerWidth,body:document.documentElement.scrollWidth,bodyX:scrollX,cta:A,nav:N,mark:M,navScroll:n.scrollWidth,navClient:n.clientWidth,items:[...n.children].map(x=>({id:x.id,shown:getComputedStyle(x).display!=='none',rect:b(x),inside:inside(b(x),N)})),label:a.textContent.trim(),href:a.getAttribute('href'),hit:a.contains(document.elementFromPoint(A.left+A.width/2,A.top+A.height/2)),navBelow:N.top>=Math.max(A.bottom,M.bottom)-1}})()`);
  async function checkHeader(label,atWidths){
   for(const [width,height,dpr=1] of atWidths){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:dpr,mobile:width<=900});
    await ev('document.fonts.ready.then(()=>true)');
    await until('innerWidth==='+width);
    await ev('document.querySelector("body>header nav").scrollLeft=0;true');
    const q=await headerSnapshot();
    assert.equal(q.label,label);
    assert.match(q.href,/^\/\?mode=workspace(?:#|$)/);
    assert.ok(q.cta.left>=0&&q.cta.right<=width+1&&q.cta.width>100&&q.cta.height>=34,JSON.stringify(q));
    assert.ok(q.hit,'CAD link not occluded at CSS width '+width);
    assert.ok(q.body<=width+1&&q.bodyX===0,'no horizontal page overflow at '+width);
    assert.ok(q.items.every(x=>x.shown),'all header commands retained at '+width);
    assert.ok(q.items.some(x=>x.id==='share'),'copy link retained at '+width);
    if(width>=1440)assert.ok(q.items.every(x=>x.inside),'all tools visible together at '+width+' '+JSON.stringify(q.items));
    if(width<=900)assert.ok(q.navBelow,'mobile tools form a bounded second row');
    else assert.ok(q.mark.right<=q.nav.left+1&&q.nav.right<=q.cta.left+1&&q.mark.top===q.cta.top,'no overlaps across desktop header columns');
    for(const item of q.items){
     const reachable=await ev(`(()=>{const e=document.getElementById(${JSON.stringify(item.id)}),n=document.querySelector('body>header nav');e.scrollIntoView({block:'nearest',inline:'nearest'});const p=e.getBoundingClientRect(),r=n.getBoundingClientRect();return p.left>=r.left-1&&p.right<=r.right+1&&e.contains(document.elementFromPoint(p.x+p.width/2,p.y+p.height/2))})()`);
     assert.ok(reachable,item.id+' reachable at '+width);
    }
    assert.ok((await headerSnapshot()).hit,'CAD handoff stays visible during tool scrolling');
    if(width===2048){const png=Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64');assert.equal(png.readUInt32BE(16),2048);assert.equal(png.readUInt32BE(20),height);if(process.env.AXO_HEADER_DESKTOP)fs.writeFileSync(process.env.AXO_HEADER_DESKTOP,png);console.log('AXO header 2048 screenshot',png.length,'bytes, CTA',JSON.stringify(q.cta))}
   }
   await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});await until('innerWidth===1440');
  }
  const widths=[[2048,1152],[1440,960],[1280,800],[1024,768,2],[390,844],[320,640]];
  await checkHeader('Abrir en CAD2D3D BIM',widths);
  await click('#lang');await checkHeader('Open in CAD2D3D BIM',widths);
  await click('#lang');
  await ev('window._headerCadClicked=0;document.querySelector("#cad").addEventListener("click",e=>{e.preventDefault();window._headerCadClicked++},{once:true});true');
  await click('#cad');assert.equal(await ev('window._headerCadClicked'),1,'real pointer activates CAD handoff link');

  await click('#axo-brush');await click('#axo-look-dark');let dark=await theme();assert.equal(await ev('getComputedStyle(document.querySelector("#bar .spr")).backgroundColor'),'rgb(233, 236, 235)');assert.equal(dark.theme,'dark');assert.equal(dark.cover,'search');assert.notEqual(initial.card,dark.card);assert.equal(dark.stage,initial.stage);assert.equal(dark.root,initial.root);
  await click('#axo-paint-on button[aria-label="#ff8c00"]');assert.equal(await ev('document.documentElement.style.getPropertyValue("--axo-ui-on")'),'#ff8c00');
  await click('#axo-paint-bg button[aria-label="#e3eef6"]');assert.equal((await theme()).theme,'light');assert.equal(await ev('document.documentElement.style.getPropertyValue("--axo-ui-bg")'),'#e3eef6');
  await click('#axo-paint-covers');await until('document.querySelector("#axo-cover-box[open]")');assert.ok(await ev('document.querySelectorAll("#axo-cover-list [data-cover]").length>=20'));
  await click('#axo-cover-list [data-cover="blueprint"]');assert.equal((await theme()).cover,'blueprint');await click('#axo-cover-close');assert.ok(await ev('(()=>{const n=document.querySelector("body>header nav"),a=document.querySelector("#cad");n.scrollLeft=n.scrollWidth;const b=a.getBoundingClientRect(),ok=b.right<=innerWidth+1&&b.left>=0;n.scrollLeft=0;return ok})()'),'last header command reachable through scrolling');assert.equal(await ev('JSON.stringify(AXO.spec)'),source,'interface never mutates model');
  await call('Page.reload',{ignoreCache:true});await until('window.AXO?.ready&&document.querySelector("#axo-brush:not([hidden])")');assert.equal((await theme()).cover,'blueprint');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await click('#axo-brush');assert.ok(await ev('(()=>{const p=document.querySelector("#axo-paint").getBoundingClientRect();return p.x>=0&&p.right<=innerWidth&&p.bottom<=innerHeight+1})()'));
  await click('#axo-look-light');assert.equal((await theme()).cover,'light');await click('#axo-brush');assert.ok(await ev('document.querySelector("#axo-paint").hidden'));
  if(process.env.AXO_APPEARANCE_MOBILE){const a=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(process.env.AXO_APPEARANCE_MOBILE,Buffer.from(a.data,'base64'))}
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});await click('#axo-brush');await click('#axo-look-dark');await click('#axo-brush');
  if(process.env.AXO_APPEARANCE_DESKTOP){const a=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(process.env.AXO_APPEARANCE_DESKTOP,Buffer.from(a.data,'base64'))}
  // The stock house and its actual data dialog use the same corner radii in either cover.
  await ev('AXO.put({type:"house"});AXO.ed.see("model");true');await until('AXO.model.parts.some(p=>p.t==="wall")');
  const stock=await ev('JSON.stringify(AXO.spec)');
  const dialogStyle=sel=>ev(`(()=>{const d=document.querySelector(${JSON.stringify(sel)}),s=getComputedStyle(d),r=d.getBoundingClientRect(),b=d.querySelector('button'),f=b&&getComputedStyle(b);return {radius:s.borderRadius,button:f?.borderRadius,inside:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,overflow:s.overflow,bg:s.backgroundColor,fg:s.color}})()`);
  const openDialog=async(button,sel)=>{await ev('document.querySelector('+JSON.stringify(button)+').click();true');await until('document.querySelector('+JSON.stringify(sel+'[open]')+')');const q=await dialogStyle(sel);assert.equal(q.radius,'14px',sel);assert.equal(q.button,'10px',sel+' button');assert.ok(q.inside,sel+' fits '+JSON.stringify(q));assert.notEqual(q.bg,q.fg,sel+' contrast');console.log('Actual round AXO dialog',sel,await ev('innerWidth'),q);return q};
  for(const cover of ['dark','light']){
   await click('#axo-brush');await click('#axo-look-'+cover);await click('#axo-brush');
   await openDialog('#house-data','#house');await click('#house header button');await until('!document.querySelector("#house[open]")');
   await openDialog('#access-grade','#access-grade-dialog');await click('#access-grade-dialog button[type=submit]');await until('!document.querySelector("#access-grade-dialog[open]")');
  }
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await openDialog('#house-data','#house');await click('#house header button');await until('!document.querySelector("#house[open]")');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  assert.equal(await ev('JSON.stringify(AXO.spec)'),stock,'opening, closing and rounding stock house dialogs never edits geometry');
  await click('#axo-brush');await click('#axo-look-dark');await click('#axo-brush');
  // The actual sheet entry point keeps its original paper and controls, even in dark chrome.
  await ev('AXO.put('+JSON.stringify(raw)+');document.querySelector("#sheets-go").click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()');
  assert.equal((await dialogStyle('#sheets')).radius,'14px','normal sheet dialog rounded');
  await ev('document.querySelector("#sheets .vpExpand").click();true');await until('document.querySelector("#sheets.vpExpanded")');assert.equal((await dialogStyle('#sheets')).radius,'0px','full-screen viewport editor flush to screen');
  await ev('document.querySelector("#sheets .vpExpand").click();true');await until('document.querySelector("#sheets[open]:not(.vpExpanded)")');assert.equal((await dialogStyle('#sheets')).radius,'14px','normal sheet restored');
  // Reflow is a text button, not the neighboring compact 36x40 border icon (existing button min-height).
  // Measure its actual line rectangles and scroll extent at Diego's desktop
  // size and a narrow mobile viewport, keeping the original action enabled.
  const reflowGeometry=()=>ev(`(()=>{const b=document.querySelector('#reflow-print-viewports'),layer=b.closest('.vpLayer'),icon=layer.querySelector('.row button'),br=b.getBoundingClientRect(),lr=layer.getBoundingClientRect(),ir=icon.getBoundingClientRect(),s=getComputedStyle(b),r=document.createRange();r.selectNodeContents(b);const lines=[...r.getClientRects()].map(q=>({left:q.left,right:q.right,top:q.top,bottom:q.bottom,width:q.width,height:q.height}));return {width:br.width,height:br.height,scrollWidth:b.scrollWidth,clientWidth:b.clientWidth,scrollHeight:b.scrollHeight,clientHeight:b.clientHeight,left:br.left,right:br.right,top:br.top,bottom:br.bottom,layer:[lr.left,lr.right],wrap:s.whiteSpace,cursor:s.cursor,opacity:s.opacity,disabled:b.disabled,label:b.textContent.trim(),icon:[ir.width,ir.height],lines}})()`);
  for(const [width,height,mobile] of [[1363,945,false],[390,844,true]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});await until('innerWidth==='+width);
   await ev('document.querySelector("#reflow-print-viewports").scrollIntoView({block:"nearest",inline:"nearest"});true');
   const q=await reflowGeometry();assert.equal(q.disabled,false);assert.match(q.label,/Reacomodar viewports a la escala actual/);
   assert.ok(q.width>100&&q.height>=36&&q.scrollWidth<=q.clientWidth+1&&q.scrollHeight<=q.clientHeight+1,JSON.stringify(q));
   assert.equal(q.wrap,'normal');assert.ok(q.left>=q.layer[0]-1&&q.right<=q.layer[1]+1,JSON.stringify(q));
   assert.ok(q.lines.length&&q.lines.every(r=>r.left>=q.left-1&&r.right<=q.right+1&&r.top>=q.top-1&&r.bottom<=q.bottom+1),JSON.stringify(q));
   assert.deepEqual(q.icon,[36,40]);console.log('Actual reflow button',width,q);
   await ev('document.querySelector("#reflow-print-viewports").disabled=true;true');const off=await reflowGeometry();assert.equal(off.disabled,true);assert.equal(off.cursor,'not-allowed');assert.equal(off.opacity,'0.5');assert.equal(off.width,q.width);assert.equal(off.height,q.height);
   await ev('document.querySelector("#reflow-print-viewports").disabled=false;true');assert.equal((await reflowGeometry()).disabled,false);
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});await until('innerWidth===1440');
  const priorScale=await ev('document.querySelector("#sheets").sheet().k');await click('#reflow-print-viewports');assert.equal(await ev('document.querySelector("#sheets").sheet().k'),priorScale,'reflow still works at selected scale');
  const printed=await ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet();[...d.querySelectorAll("footer button")].find(b=>b.textContent==="Imprimir o guardar en PDF").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);return {html:f.srcdoc,svg:s.svg,k:s.k,w:s.w,h:s.h}})()');
  assert.ok(printed.k&&printed.w&&printed.h);assert.match(printed.svg,/<svg/);assert.match(printed.html,/@page\{size:/);assert.doesNotMatch(printed.html,/axo-ui-|axo-cover-box|axo-paint/);
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const documentTree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:documentTree.frameTree.frame.id,html:printed.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.equal(Buffer.from(pdf.data,'base64').subarray(0,4).toString(),'%PDF');
  // Embedded AXO, called by Styles, deliberately does not apply or persist these chrome settings.
  await call('Page.navigate',{url:base+'/axo/?embed=styles&lang=es'});await until('document.querySelector("#axo-brush")');assert.equal(await ev('document.documentElement.hasAttribute("data-axo-theme")'),false);assert.equal(await ev('document.querySelector("#axo-brush").hidden'),true);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
