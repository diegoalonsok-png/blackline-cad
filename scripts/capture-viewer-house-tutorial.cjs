'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('Capture public stock architectural house in actual Viewer', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0)throw Error('Chrome unavailable')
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1200,height:800,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1200,height:800,deviceScaleFactor:1,mobile:false});

 const proof=process.env.PORTAL_HOUSE_PROOF;assert(proof);fs.mkdirSync(proof,{recursive:true});
 const house=path.join(root,'assets/arq-tipologias/v1/T-4D-U-180a.dwg');const source=fs.readFileSync(house);const sha=require('node:crypto').createHash('sha256').update(source).digest('hex');
 const set=(id,value,event='change')=>ev('(()=>{const x=document.getElementById('+JSON.stringify(id)+');x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event('+JSON.stringify(event)+',{bubbles:true}));return true})()');
 const click=id=>ev('document.getElementById('+JSON.stringify(id)+').click();true');
 const show=id=>ev('document.getElementById('+JSON.stringify(id)+').scrollIntoView({block:"center",behavior:"instant"});true');
 const shot=async(lang,id)=>{await sleep(300);const q=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(proof,lang+'-'+id+'.png'),Buffer.from(q.data,'base64'))};
 for(const lang of ['es','en']){
  await call('Page.navigate',{url:base+'/viewer/?lang='+lang});await until('window.VIEWER_STYLES_APP&&VIEWER_STYLES_APP.last&&document.documentElement.lang===' + JSON.stringify(lang));
  const before=await ev('VIEWER_STYLES_APP.parsed.entities.length');
  // The actual public DWG enters through the viewer file input, exactly like local upload.
  await ev('(()=>{const dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob('+JSON.stringify(source.toString('base64'))+'),c=>c.charCodeAt(0))],"Blackline-U180.dwg",{type:"application/acad"}));const x=document.querySelector("#file");x.files=dt.files;x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await until('VIEWER_STYLES_APP.parsed?.entities.length>100&&VIEWER_STYLES_APP.parsed.entities.length!=='+before+'&&VIEWER_STYLES_APP.scene.fullDrawing&&VIEWER_STYLES_APP.last?.fits',120000);
  const opened=await ev('(()=>{const a=VIEWER_STYLES_APP,s=a.last;return {entities:a.parsed.entities.length,layers:new Set(a.parsed.entities.map(e=>e.layer)).size,rooms:a.scene.rooms.length,full:a.scene.fullDrawing,box:a.scene.box,paper:[s.W,s.H],scale:s.scale,fit:s.fits,partial:a.partial}})()');assert(opened.full&&!opened.partial&&opened.rooms>=5&&opened.layers>=4,JSON.stringify(opened));console.log('Actual public house opened',lang,opened);
  // Set an attractive native look; no viewer markup or geometry is injected.
  await ev('(()=>{const b=[...document.querySelectorAll("#styles [role=radio]")].find(b=>b.textContent.includes("Nordic")||b.textContent.includes("Nórdico"));if(b)b.click();return true})()');
  await show('drop');await shot(lang,'open');
  await click('dark');await shot(lang,'dark');await click('dark');
  await set('page','a3l');await set('scale','100');await until('VIEWER_STYLES_APP.last?.fits&&VIEWER_STYLES_APP.last.scale===100');
  const physical=await ev('(()=>{const s=VIEWER_STYLES_APP.last,a=s.at(0,0),b=s.at(10,0);return {W:s.W,H:s.H,scale:s.scale,ten:Math.abs(b[0]-a[0]),fits:s.fits}})()');
  assert.equal(physical.scale,100);assert.ok(Math.abs(physical.ten-100)<.02);
  await show('scale');await shot(lang,'scale');
  const showToggle=(pattern,value)=>ev('(()=>{const l=[...document.querySelectorAll("#show label")].find(l=>'+pattern+'.test(l.textContent));if(!l)return false;const b=l.querySelector("input");if(b.checked!=='+value+')b.click();return b.checked==='+value+'})()');
  assert(await showToggle('/^(Dimensions|Cotas)$/',false));assert(await showToggle('/^(Room names and areas|Nombre y superficie de ambientes)$/',false));await show('show');await shot(lang,'measure-off');
  assert(await showToggle('/^(Dimensions|Cotas)$/',true));assert(await showToggle('/^(Room names and areas|Nombre y superficie de ambientes)$/',true));await shot(lang,'measure-on');
  await show('roomlist');await shot(lang,'rooms');
  // Editing actual title inputs updates the paper.
  await show('title');await shot(lang,'title-before');
  await set('title',lang==='es'?'Vivienda con patio':'Courtyard residence','input');
  await set('subtitle',lang==='es'?'Planta arquitectónica · 4 dormitorios':'Architecture plan · 4 bedrooms','input');
  await set('studio','BLACKLINE CAD2D3D BIM','input');
  await until('VIEWER_STYLES_APP.last.svg.includes('+JSON.stringify(lang==='es'?'Vivienda con patio':'Courtyard residence')+')');
  await shot(lang,'title-after');
  // Let the real print button assemble exact print markup, but suppress the native modal in this headless capture.
  await ev('(()=>{const print0=window.print;try{window.print=()=>{};document.getElementById("viewer-print-top").click();return true}finally{window.print=print0}})()');await until('document.querySelector("#print svg")');
  const result=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(result.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');const target=path.join(proof,lang+'-actual.pdf');fs.writeFileSync(target,bytes);const info=spawnSync('pdfinfo',[target],{encoding:'utf8'});assert.equal(info.status,0,String(info.error||info.stderr));const detail=info.stdout;console.log('Print PDF',lang,physical,bytes.length,detail.match(/Page size:[^\n]+/)?.[0]);assert.match(detail,/Pages:\s+1(?:\r?\n|$)/);const page=/Page size:\s+([\d.]+) x ([\d.]+) pts/.exec(detail);assert.ok(page&&Math.abs(+page[1]*25.4/72-420)<2&&Math.abs(+page[2]*25.4/72-297)<2);
  assert.match(spawnSync('pdftotext',[target,'-'],{encoding:'utf8'}).stdout,lang==='es'?/Vivienda con patio/i:/Courtyard residence/i);
  await ev('window.dispatchEvent(new Event("afterprint"));true');
 }
 assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(house)).digest('hex'),sha);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
