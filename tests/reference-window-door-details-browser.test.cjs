'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Plans and ArqAssist share seven original editable window/door details', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-linked-cut-'));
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

  await call('Page.navigate',{url:base+'/plans/?lang=es'});await until('document.querySelector("#search")');
  const expected=JSON.parse(fs.readFileSync(path.join(root,'assets/arq-details/v1/window-door-reference-details.json'),'utf8')).items;
  // One exact title per reference, through the real Plans search entry point.
  for(const q of expected){
   await ev('(()=>{const i=document.querySelector("#search");i.value='+JSON.stringify(q.es)+';i.dispatchEvent(new Event("input",{bubbles:true}));return true})()');
   await until('[...document.querySelectorAll(".plan-card:not([hidden]) h3")].some(h=>h.textContent==='+JSON.stringify(q.es)+'||h.textContent==='+JSON.stringify(q.en)+')');
   const found=await ev('(()=>{const h=[...document.querySelectorAll(".plan-card:not([hidden]) h3")].find(h=>h.textContent==='+JSON.stringify(q.es)+'||h.textContent==='+JSON.stringify(q.en)+'),a=h.closest("article");const i=a.querySelector("img");return {src:i.src,buttons:[...a.querySelectorAll("button")].map(b=>b.textContent),note:a.textContent}})()');
   assert.match(found.src,/^data:image\/svg\+xml/);assert.ok(found.buttons.some(x=>x.includes('DXF')),q.id);assert.match(found.note,/verificar medidas|verify dimensions/i);
  }
  const mono=expected.at(-1);
  await until('[...document.querySelectorAll(".plan-card:not([hidden]) img")].some(i=>(i.alt==='+JSON.stringify(mono.es)+'||i.alt==='+JSON.stringify(mono.en)+')&&i.naturalWidth>0)');
  const dl=path.join(temp,'downloads');fs.mkdirSync(dl);await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:dl});
  await ev('(()=>{const h=[...document.querySelectorAll(".plan-card:not([hidden]) h3")].find(h=>h.textContent==='+JSON.stringify(mono.es)+'||h.textContent==='+JSON.stringify(mono.en)+');[...h.closest("article").querySelectorAll("button")].find(b=>b.textContent.includes("DXF")).click();return true})()');
  for(let i=0;i<160&&!fs.readdirSync(dl).some(f=>f.endsWith('.dxf'));i++)await sleep(125);
  const saved=fs.readdirSync(dl).find(f=>f.endsWith('.dxf'));assert.ok(saved,'Plans downloaded an actual DXF');assert.deepEqual(fs.readFileSync(path.join(dl,saved)),fs.readFileSync(path.join(root,'assets/arq-details/v1/ref-monorail-sill.dxf')));
  if(process.env.REFERENCE_DETAILS_PLANS){const png=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(process.env.REFERENCE_DETAILS_PLANS,Buffer.from(png.data,'base64'))}
  await call('Page.navigate',{url:base+'/'});await until('window.CAD2D_CORE&&window.CAD2D_ARQ_DOCS&&window.cadInsertDxfPlan');
  assert.equal(await ev('CAD2D_ARQ_DOCS.match("detalle monorriel")'),'detail');
  await ev('CAD2D_ARQ_DOCS.open("detail","detalle monorriel");true');
  const url='/assets/arq-details/v1/ref-monorail-sill.dxf';
  await until('document.querySelector("#arqDocsDialog a[href$="+JSON.stringify('+JSON.stringify(url)+')+"]")');
  const info=await ev('(()=>{const a=document.querySelector("#arqDocsDialog a[href$="+JSON.stringify('+JSON.stringify(url)+')+"]"),row=a.parentNode.parentNode;return {text:row.textContent,svg:!!row.querySelector("svg"),href:a.href}})()');
  assert.ok(info.svg);assert.match(info.text,/schematic reference|referencia esquemática/);assert.ok(info.href.endsWith(url));
  if(process.env.REFERENCE_DETAILS_ARQ){const png=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(process.env.REFERENCE_DETAILS_ARQ,Buffer.from(png.data,'base64'))}
  // The real ArqAssist DXF action, not an injected model fixture.
  await ev('(()=>{const a=document.querySelector("#arqDocsDialog a[href$="+JSON.stringify('+JSON.stringify(url)+')+"]");a.parentNode.querySelector("button").click();return true})()');
  await until('document.querySelector("#cadCanvas").style.cursor==="copy"');
  const pos=await ev('(()=>{const e=document.querySelector("#cadCanvas"),b=e.getBoundingClientRect();for(const dy of [.5,.4,.6,.3])for(const dx of [.5,.4,.6,.3]){const x=b.left+b.width*dx,y=b.top+b.height*dy;if(document.elementFromPoint(x,y)===e)return{x,y}}return null})()');assert.ok(pos,'actual canvas insertion point');await call('Input.dispatchMouseEvent',{type:'mousePressed',x:pos.x,y:pos.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:pos.x,y:pos.y,button:'left',clickCount:1});
  await until('CAD2D_CORE.state.entities.some(e=>e.type==="blockRef"&&e.blockName.includes("BL_REF_MONORAIL_SILL"))');
  const placed=await ev('(()=>{const S=CAD2D_CORE.state,e=S.entities.find(e=>e.type==="blockRef"&&e.blockName.includes("BL_REF_MONORAIL_SILL")),b=S.blocks[e.blockName];return {scale:e.scale,unit:S.unit,count:b.entities.length,layers:b.entities.map(q=>q.layer),notes:b.entities.filter(q=>q.type==="text").map(q=>q.text)}})()');
  assert.equal(placed.unit,'m');assert.equal(placed.scale,1);assert.equal(placed.count,mono.primitives.length);assert.ok(new Set(placed.layers).size>=4);assert.ok(placed.notes.some(x=>x.includes('NO APTO PARA OBRA')));
  console.log('Seven actual Plans previews and DXF actions; ArqAssist search and native editable insertion verified.');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
