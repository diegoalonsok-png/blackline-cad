'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: public Styles-clone Viewer mobile and tablet workflow controls', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm'};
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
  const handle=e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&['error','warning','warn'].includes(m.params?.type)){const s=m.params.args.map(a=>a.value||a.description).join(' ');errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)};ws.addEventListener('message',handle);
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async(expression,limit=45000)=>{const start=Date.now();for(let end=start+limit;Date.now()<end;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}const state=await ev('(()=>{const a=window.VIEWER_STYLES_APP;return {entities:a?.parsed?.entities?.length,whole:a?.scene?.fullDrawing,sceneLines:a?.scene?.lines?.length,box:a?.scene?.box,last:!!a?.last,fits:a?.last?.fits,scale:a?.last?.scale,msg:document.querySelector("#msg")?.textContent,sourceNote:document.querySelector("#viewer-source-note")?.textContent,selected:document.querySelector("#try")?.value,busy:document.querySelector("#sheet")?.getAttribute("aria-busy"),pdf:a?.pdf,partial:a?.partial}})()').catch(e=>String(e));throw Error(expression+' elapsed='+String(Date.now()-start)+' console='+errors.slice(-5).join(' ')+' state='+JSON.stringify(state))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/viewer/?lang=en'});await until('window.VIEWER_STYLES_APP&&VIEWER_STYLES_APP.last');
 await until('document.querySelector("#sheet .blZoom button")');await ev('window.print=()=>{};true');
 const proof=process.env.BLACKLINE_VIEWER_EVIDENCE,results=[];
 const coords=async sel=>ev('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');if(!e)return {missing:true};e.scrollIntoView({block:"center",inline:"nearest"});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);return {x,y,w:r.width,h:r.height,visible:x>=0&&x<=innerWidth&&y>=0&&y<=innerHeight&&(hit===e||e.contains(hit)),disabled:!!e.disabled}})()');
 const press=async q=>{if(!q.visible||q.disabled)return false;await call('Input.dispatchMouseEvent',{type:'mousePressed',x:q.x,y:q.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:q.x,y:q.y,button:'left',clickCount:1});return true};
 const set=(id,value)=>ev('(()=>{const e=document.getElementById('+JSON.stringify(id)+');e.value='+JSON.stringify(String(value))+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
 for(const [width,height] of [[320,640],[390,844],[768,1024],[844,390],[1440,900]]){
  const mobile=width<1100;await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});await sleep(120);
  await ev('window.scrollTo(0,document.body.scrollHeight);true');
  const header=await ev('(()=>{const b=document.querySelector("#viewer-print-top"),r=b.getBoundingClientRect(),h=document.querySelector("header").getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return {client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,headerHeight:h.height,x,y,w:r.width,h:r.height,visible:x>=0&&x<=innerWidth&&y>=0&&y<=innerHeight&&(t===b||b.contains(t)),disabled:b.disabled}})()');
  let printed=false;if(await press(header)){printed=await ev('!!document.querySelector("#print svg")');if(printed){const printW=await ev('document.querySelector("#print svg").getAttribute("width")');assert.ok(printW);if(width===390){const p=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});const b=Buffer.from(p.data,'base64');assert.equal(b.subarray(0,4).toString(),'%PDF');if(proof)fs.writeFileSync(path.join(proof,'viewer-mobile-print.pdf'),b)}await ev('window.dispatchEvent(new Event("afterprint"));true')}}
  const card=await coords('#styles button:nth-child(5)');let styled=false;if(await press(card)){styled=await ev('document.querySelector("#styles button:nth-child(5)").getAttribute("aria-checked")==="true"&&VIEWER_STYLES_APP.last.svg.includes("#1f4488")')}
  const paper=await coords('#page');if(paper.visible)await set('page','a3l');const scale=await coords('#scale');if(scale.visible)await set('scale','auto');const sheet=await ev('(()=>{const g=document.querySelector("#sheet svg"),r=g.getBoundingClientRect();return {width:r.width,height:r.height,physical:VIEWER_STYLES_APP.last.scale,paper:[VIEWER_STYLES_APP.last.W,VIEWER_STYLES_APP.last.H]}})()');
  const plus=await coords('#sheet .blZoom button[aria-label="Zoom in"]'),before=await ev('VIEWER_STYLES_APP.last.scale');let zoomed=false,fit=false;if(await press(plus)){zoomed=await ev('document.querySelector("#sheet .blZoom output").textContent==="150 %"');const fitButton=await coords('#sheet .blZoom button:last-child');if(await press(fitButton))fit=await ev('document.querySelector("#sheet .blZoom output").textContent==="100 %"')};const unchanged=await ev('VIEWER_STYLES_APP.last.scale')===before;
  if(proof){await coords('#sheet');const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(proof,'viewer-responsive-'+width+'x'+height+'.png'),Buffer.from(shot.data,'base64'))}
  const result={width,height,header,printed,card,styled,paper,scale,sheet,plus,zoomed,fit,unchanged};results.push(result);console.log('Viewer responsive',JSON.stringify(result));
 }
 for(const q of results){assert.ok(q.header.scroll<=q.header.client+1,'horizontal overflow '+JSON.stringify(q));if(q.width<1100)assert.ok(q.header.headerHeight<=115&&q.header.visible&&!q.header.disabled&&q.printed,'persistent mobile print '+JSON.stringify(q));assert.ok(q.card.visible&&q.styled&&q.paper.visible&&q.scale.visible&&[q.card,q.paper,q.scale].every(r=>r.x-r.w/2>=-1&&r.x+r.w/2<=q.header.client+1),'controls reachable '+JSON.stringify(q));assert.ok(q.sheet.width>=Math.min(220,q.width-50)&&q.sheet.height>=100,'usable drawing '+JSON.stringify(q));assert.ok(q.plus.visible&&q.zoomed&&q.fit&&q.unchanged,'zoom vs physical scale '+JSON.stringify(q))}
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
