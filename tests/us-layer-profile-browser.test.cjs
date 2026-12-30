'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('CAD USA layer profile: native dialog, non-mutating DXF/DWG export and round-trip', {timeout:420000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+130000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});


  await call('Page.navigate',{url:base+'/?lang=en'});await until('window.CAD2D_CORE&&window.BlacklineUSLayerProfile&&window.BlacklineLayers&&document.querySelector(".capas .now")');
  // Disposable synthetic model, including a source block with a custom layer.
  const fixture=await ev(`(()=>{const C=CAD2D_CORE,s=C.state;s.unit='m';s.file='USA-layer-fixture';s.layers=[{id:'0',name:'0',color:'#ffffff',width:.25,visible:true},{id:'d',name:'DOORS',color:'#bcaabb',width:.30,visible:true},{id:'x',name:'CUSTOM-UNCHANGED',color:'#aaccee',width:.20,visible:true},{id:'e',name:'EXTERIOR WALLS',color:'#ff0000',width:.35,visible:true}];s.layerId='0';s.blocks={KEPT:{name:'KEPT',source:'dxf',preserveLayers:true,entities:[{type:'line',a:{x:0,y:0},b:{x:2,y:0},layer:'x',color:'#aaccee',width:.20}]}};s.entities=[{id:1,type:'line',layer:'d',a:{x:0,y:0},b:{x:1,y:0},width:.30,color:'#bcaabb'},{id:2,type:'line',layer:'x',a:{x:1,y:1},b:{x:4,y:1},width:.20},{id:3,type:'line',layer:'e',a:{x:0,y:2},b:{x:5,y:2},width:.35},{id:4,type:'blockRef',layer:'d',blockName:'KEPT',p:{x:3,y:3},scale:1,rotation:0,lineweight:.25}];s.selected=[];s.nextId=5;C.updateAll();C.zoomExtents();const orig=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{if(b instanceof Blob&&['application/dxf','application/acad'].includes(b.type))window.__profileBlob=b;return orig(b)};return JSON.stringify({entities:s.entities,blocks:s.blocks,layers:s.layers,unit:s.unit})})()`);
  const click=async selector=>{const q=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e)return null;e.scrollIntoView({block:"center",inline:"nearest"});const r=e.getBoundingClientRect();for(const v of [.5,.25,.75])for(const u of [.5,.25,.75]){const x=r.left+r.width*u,y=r.top+r.height*v;if(document.elementFromPoint(x,y)===e||e.contains(document.elementFromPoint(x,y)))return{x,y,enabled:!e.disabled}}return{miss:true}})()');assert.ok(q?.enabled&&Number.isFinite(q.x),selector+JSON.stringify(q));await call('Input.dispatchMouseEvent',{type:'mousePressed',x:q.x,y:q.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:q.x,y:q.y,button:'left',clickCount:1})};
  await click('.capas .now');await click('#cadUsLayersMenu');await until('document.querySelector("#cad-us-layer-profile")?.open');
  const idbutton=async text=>ev('(()=>{const e=[...document.querySelectorAll("#cad-us-layer-profile button")].find(e=>e.textContent==='+JSON.stringify(text)+');if(!e)throw Error("button not found");e.id="profile-test-"+'+JSON.stringify(text.replace(/\s+/g,'-'))+';return"#"+e.id})()');
  const info=await ev('(()=>{const d=document.querySelector("#cad-us-layer-profile");return [...d.querySelectorAll("select")].map(s=>[s.getAttribute("aria-label"),s.value,s.options.length])})()');assert.equal(info.length,3);assert.ok(info.every(x=>x[1]===''&&x[2]===30),JSON.stringify(info));
  await ev('(()=>{for(const s of document.querySelectorAll("#cad-us-layer-profile select")){const t=s.getAttribute("aria-label");if(t.endsWith("DOORS"))s.value="A-DOOR";if(t.endsWith("EXTERIOR WALLS"))s.value="A-WALL-EXTR"}return true})()');
  const summary=()=>ev('JSON.stringify((()=>{const s=CAD2D_CORE.state;return {entities:s.entities,blocks:s.blocks,layers:s.layers,unit:s.unit}})())');
  const source=await ev('(()=>{const C=CAD2D_CORE,s=C.state;return C.dxf.build(s.entities,s.file,BlacklineUSLayerProfile.withPreset(s.layers))})()');
  await click(await idbutton('Export USA DXF copy'));await until('window.__profileBlob?.type==="application/dxf"');
  const dxf=await ev('window.__profileBlob.text()');assert.equal(await summary(),fixture,'source model untouched after DXF copy');
  const sections=(s,k)=>s.split('\r\n0\r\nSECTION\r\n2\r\n'+k+'\r\n')[1]?.split('\r\n0\r\nENDSEC')[0];
  assert.equal(sections(dxf,'BLOCKS'),sections(source,'BLOCKS'),'existing native block definitions unchanged byte-for-byte');
  assert.match(dxf,/\r\n8\r\nA-DOOR\r\n6\r\nBYLAYER\r\n62\r\n256\r\n370\r\n-1\r\n/);
  const inspect=String.raw`(x=>{const p=CAD2D_CORE.dxf.parse(x,{explodeInserts:false});return{layers:p.layers.map(l=>({name:l.name,width:l.width,linetype:l.linetype,plot:l.plot})),entities:p.entities.map(e=>({type:e.type,layer:e.layer,a:e.a,b:e.b,p:e.p,scale:e.scale,rotation:e.rotation})),unit:p.unitCode}})`;
  let d=await ev(inspect+'('+JSON.stringify(dxf)+')');
  const check=p=>{const L=Object.fromEntries(p.layers.map(l=>[l.name.toUpperCase(),l]));for(const [name,lw,lt] of [['A-WALL-EXTR',.4,'CONTINUOUS'],['C-PROP-LINE',.5,'PHANTOM2'],['A-WALL-HEAD',.15,'HIDDEN2'],['C-PROP-SETB',.25,'DASHED2'],['A-GRID',.15,'CENTER2'],['A-WALL-PATT',.09,'CONTINUOUS'],['G-ANNO-VPRT',0,'CONTINUOUS']]){assert.ok(L[name],name);assert.equal(L[name].width,lw,name);assert.equal(L[name].linetype.toUpperCase(),lt,name)} assert.equal(L['G-ANNO-VPRT'].plot,false);assert.ok(L['CUSTOM-UNCHANGED']);assert.ok(p.entities.some(e=>e.layer==='CUSTOM-UNCHANGED'&&e.type==='line'&&e.a.x===1&&e.b.x===4));assert.ok(p.entities.some(e=>e.layer==='A-WALL-EXTR'&&e.type==='line'&&e.b.x===5));assert.ok(p.entities.some(e=>e.layer==='A-DOOR'&&e.type==='blockRef'&&e.p.x===3));assert.ok(p.entities.some(e=>e.layer==='A-DOOR'&&e.type==='line'&&e.b.x===1));assert.equal(p.unit,6);assert.equal(p.entities.length,4)};
  check(d);
  console.log('Actual CAD DXF copy roundtrip', JSON.stringify({entities:d.entities,layers:d.layers.length}));
  await ev('window.__profileBlob=null');await click(await idbutton('Export USA DWG copy'));await until('window.__profileBlob?.type==="application/acad"||(!document.querySelector("#profile-test-Export-USA-DWG-copy")?.disabled&&document.querySelector("#cad-us-layer-profile [aria-live]")?.textContent.includes("not"))');
  const dwg=await ev('(()=>window.__profileBlob?.arrayBuffer())().then(b=>({bytes:b.byteLength,header:new TextDecoder().decode(b.slice(0,6))}))');assert.ok(dwg.bytes>128);assert.match(dwg.header,/^AC10/);
  const returned=await ev('(()=>CAD2D_DWG_BATCH.convertLocal(new File([window.__profileBlob],"USA-layer-fixture.dwg"),"dwg-dxf"))().then(b=>new TextDecoder().decode(b))');assert.ok(returned.includes('SECTION'));
  d=await ev(inspect+'('+JSON.stringify(returned)+')');check(d);assert.equal(await summary(),fixture,'source model untouched after DWG copy');
  console.log('Actual CAD DWG binary + reopened DXF',JSON.stringify({dwg,entities:d.entities,layerCount:d.layers.length}));
  await click(await idbutton('Add missing preset layers'));const layers=await ev('CAD2D_CORE.state.layers.map(x=>x.name)');assert.ok(layers.includes('G-ANNO-VPRT'));assert.equal(layers.length,33);
  await click(await idbutton('Close'));await ev('CAD2D_CORE.undo()');assert.equal(await summary(),fixture,'native add preset is one undo step');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
