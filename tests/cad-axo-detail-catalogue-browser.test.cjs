'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: CAD construction-details viewer browses, downloads and inserts original AXO CAD files', {timeout:240000},async t=>{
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

  await call('Page.navigate',{url:base+'/'});
  await until('window.CAD2DDxfParser&&window.CAD2D_CORE&&window.BlacklineRoomsBar&&document.querySelector("#cadRoomsBar [data-k=detail]")');
  await ev('document.querySelector("#cadRoomsBar [data-k=detail]").click();true');
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'axo/detail-library/validation.json'),'utf8'));
  const dSeries=JSON.parse(fs.readFileSync(path.join(root,'assets/detalles/v1/index.json'),'utf8')),developed=JSON.parse(fs.readFileSync(path.join(root,'assets/arq-details/v1/index.json'),'utf8')).items;
  await until('document.querySelectorAll("#cadRoomsStrip [data-developed-detail]").length>=12');
  const initial=await ev('(()=>[...document.querySelectorAll("#cadRoomsStrip article")].map(c=>({id:c.dataset.drawingId,dev:c.hasAttribute("data-developed-detail"),img:c.querySelector("img").src,note:c.querySelector("small").textContent,buttons:[...c.querySelectorAll("button")].map(b=>b.textContent)})))()');
  assert.deepEqual(initial.slice(0,3).map(x=>x.id),['det-01','det-02','det-03']);assert.ok(initial.every(x=>x.dev&&/not for construction|no apto para obra/i.test(x.note)&&x.buttons.includes('DXF')&&x.buttons.includes('DWG')));
  assert.ok(await ev('document.querySelector("#cadRoomsStrip .head [role=status]").textContent.startsWith('+JSON.stringify(String(dSeries.length+developed.length)) +')'));
  for(const x of dSeries.slice(0,3)){await until('document.querySelector("#cadRoomsStrip [data-drawing-id='+x.id+'] img")?.naturalWidth>0');const svg=fs.readFileSync(path.join(root,x.image.split('?')[0]),'utf8');assert.ok(svg.length>5000&&/<text\b/.test(svg));const dxf=fs.readFileSync(path.join(root,x.url.split('?')[0]),'utf8');const d=await ev('CAD2DDxfParser.parse('+JSON.stringify(dxf)+',{explodeInserts:true})');assert.equal(d.unitCode,6);assert.ok(d.entities.length>25,'developed source not sparse');}
  await ev('(()=>{const q=document.querySelector("#cadRoomsStrip input[type=search]");q.value="stair";q.dispatchEvent(new Event("input",{bubbles:true}));return true})()');await until('document.querySelector("#cadRoomsStrip [data-drawing-id=arq-detail-escalera-hormigon-arranque]")');
  await ev('(()=>{const q=document.querySelector("#cadRoomsStrip input[type=search]");q.value="";q.dispatchEvent(new Event("input",{bubbles:true}));const s=document.querySelector("#cadRoomsStrip [data-detail-group]");s.value="model";s.dispatchEvent(new Event("change"));return true})()');
  await until('document.querySelectorAll("#cadRoomsStrip [data-axo-detail]").length==='+manifest.files.length);
  const cards=await ev('(()=>[...document.querySelectorAll("#cadRoomsStrip [data-axo-detail]")].map(c=>({id:c.dataset.drawingId,note:c.querySelector("small").textContent,img:c.querySelector("img").src,buttons:[...c.querySelectorAll("button")].map(b=>b.textContent)})))()');
  assert.equal(cards.length,manifest.files.length);assert.ok(cards.every(x=>/not for construction|no apto para obra/i.test(x.note)&&x.img.startsWith('data:image/svg+xml')&&x.buttons.includes('DXF')&&x.buttons.includes('DWG')));
  assert.equal(await ev('document.querySelectorAll("#cadRoomsStrip article:not([data-axo-detail])").length'),0,'sparse model examples only after explicit category selection');
  await ev('(()=>{const q=document.querySelector("#cadRoomsStrip input[type=search]");q.value="window head";q.dispatchEvent(new Event("input",{bubbles:true}));return true})()');await until('document.querySelectorAll("#cadRoomsStrip [data-axo-detail]").length===1');
  const selector='#cadRoomsStrip [data-drawing-id="axo-detail-window-head"]';
  await until('document.querySelector('+JSON.stringify(selector+' img')+')?.naturalWidth>0');
  const source=manifest.files.find(x=>x.file==='window-head.dwg');
  const dl=path.join(temp,'downloads');fs.mkdirSync(dl);await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:dl});
  for(const ext of ['DXF','DWG']){
   await ev('(()=>{const c=document.querySelector('+JSON.stringify(selector)+');[...c.querySelectorAll("button")].find(b=>b.textContent==='+JSON.stringify(ext)+').click();return true})()');
   const f=path.join(dl,'window-head.'+ext.toLowerCase());for(let i=0;i<240&&!fs.existsSync(f);i++)await sleep(125);
   assert.ok(fs.existsSync(f),'browser downloaded '+ext);
   const h=require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
   assert.equal(h,source[ext.toLowerCase()+'_sha256'],'download must be exact shared original');
  }
  await ev('document.querySelector('+JSON.stringify(selector+' .im')+').click();true');
  await until('CAD2D_CORE.state.entities.some(e=>e.type==="blockRef"&&e.blockName.startsWith("AXO_DETAIL_"))');
  const inserted=await ev('(()=>{const S=CAD2D_CORE.state,ref=S.entities.find(e=>e.type==="blockRef"&&e.blockName.startsWith("AXO_DETAIL_")),block=S.blocks[ref.blockName];return {unit:S.unit,ref:ref.blockName,scale:ref.scale,lines:block.entities.filter(e=>e.type==="line").map(e=>({a:e.a,b:e.b,layer:e.layer})),layers:S.layers.map(l=>({name:l.name,width:l.width,id:l.id})),notes:S.entities.filter(e=>e.type==="text").map(e=>e.text),url:location.pathname}})()');
  assert.equal(inserted.url,'/');assert.equal(inserted.unit,'m');assert.equal(inserted.scale,1);assert.equal(inserted.lines.length,source.block_entities);
  assert.ok(inserted.lines.every(e=>inserted.layers.some(l=>l.id===e.layer&&l.width>0)));
  assert.ok(inserted.notes.some(t=>/NOT FOR CONSTRUCTION/.test(t)),'separate warning notes preserved');
  const sourceText=fs.readFileSync(path.join(root,'axo/detail-library/window-head.dxf'),'utf8');
  const original=await ev('CAD2DDxfParser.parse('+JSON.stringify(sourceText)+')');
  const originalBlock=Object.values(original.blocks).find(b=>b.name.startsWith('AXO_DETAIL_'));
  assert.deepEqual(inserted.lines,originalBlock.entities.filter(e=>e.type==='line').map(e=>({a:e.a,b:e.b,layer:e.layer})),'native geometry in source metres and layers unchanged');
  console.log('CAD AXO catalogue: '+cards.length+' real thumbnails, legacy entries, search, exact DWG/DXF download hashes, and native editable block + notes verified.');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
