'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: actual AXO and Styles default sanitary visuals, source identity and rich lid pose', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
 const proof=process.env.AXO_SANITARY_PROOF,baseRef=process.env.AXO_SANITARY_BASE;let baseline=false;
 const oldPath=['/axo/model.mjs','/styles/interior.mjs','/styles/solar-detail.mjs'];const oldFiles=new Map();
 if(proof&&baseRef)for(const p of oldPath){const q=spawnSync('git',['show',baseRef+':'+p.slice(1)],{cwd:root,encoding:'utf8',maxBuffer:2*1024*1024});assert.equal(q.status,0,'exact baseline available '+p);oldFiles.set(p,q.stdout)}
 const old=oldFiles.size?{stdout:oldFiles.get('/axo/model.mjs')}:null;
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  if(baseline&&oldFiles.has(p)){res.setHeader('Content-Type','application/javascript');res.setHeader('Cache-Control','no-store');res.end(oldFiles.get(p));return}
  res.setHeader('Cache-Control','no-store');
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
  await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});await call('Network.setBypassServiceWorker',{bypass:true});
  const shot=async(name,sel)=>{if(!proof)return;const data=await ev('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');return e?.outerHTML||""})()');if(data.startsWith('<svg'))fs.writeFileSync(path.join(proof,name+'.svg'),data);const img=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(proof,name+'.png'),Buffer.from(img.data,'base64'))};
  const showSheet=async()=>{await ev('document.querySelector("#sheet").click();true');await until('document.querySelector("dialog.foreman[open] [data-do=go]")||document.querySelector("#sheets[open]")?.sheet?.()?.svg?.length>1000');if(await ev('!!document.querySelector("dialog.foreman[open] [data-do=go]")'))await ev('document.querySelector("dialog.foreman[open] [data-do=go]").click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()?.svg?.length>1000')};
  const raw={type:'blank',ground:'none',ink:'techgrey',extra:[{o:'slab',z:-.15,p:{w:6.2,d:4.2,h:.15}},{o:'wall',x:0,y:2,p:{w:6,t:.15,h:2.7}},{o:'wall',x:0,y:-2,p:{w:6,t:.15,h:2.7},op:[{at:-1.4,w:.8,sill:0,h:2.1,door:true},{at:1.4,w:.85,sill:0,h:2.1,door:true}]},{o:'wall',x:-3,y:0,r:90,p:{w:4,t:.15,h:2.7}},{o:'wall',x:3,y:0,r:90,p:{w:4,t:.15,h:2.7}},{o:'wall',x:0,y:0,r:90,p:{w:4,t:.15,h:2.7}},{o:'wc',x:-2.35,y:1.48,p:{w:.4,d:.65}},{o:'bidet',x:-1.55,y:1.48,p:{w:.36,d:.58}},{o:'basin',x:-.7,y:1.6,p:{w:.75,d:.5}},{o:'kitchen',x:1.45,y:1.55,p:{w:2.5,d:.6,sink:-.55,hob:.55,upper:false}}]};
  const proofData={};
  const runAXO=async label=>{
   await call('Page.navigate',{url:base+'/axo/?lang=es&qa='+label});await until('window.AXO?.ready');
   await ev('AXO.put('+JSON.stringify(raw)+');AXO.ed.see("model");true');
   // actual native geometry, before loading rich asset; user-selected dimensions retained.
   if(await ev('document.querySelector("#rich").checked')){await ev('document.querySelector("#rich").click();true');await until('!AXO.model.parts.some(p=>p.rich)')}
   const source=await ev('JSON.stringify(AXO.spec)');const native=await ev('(()=>({source:AXO.spec.extra.map(e=>[e.o,e.x,e.y,e.p]),parts:AXO.model.parts.length,wcParts:AXO.model.parts.filter(p=>p.own===7).length}))()');
   assert.deepEqual(native.source[6].slice(0,3),['wc',-2.35,1.48]);assert.equal(native.source[6][3].w,.4);assert.equal(native.source[7][3].d,.58);assert.equal(native.source[9][3].sink,-.55);
   await showSheet();await shot(label+'-axo-native','#sheets svg');
   if(proof)fs.writeFileSync(path.join(proof,label+'-axo-native-art.svg'),await ev('document.querySelector("#sheets").sheet().svg'));
   await ev('document.querySelector("#sheets").close();document.querySelector("#rich").click();true');await until('AXO.model.parts.some(p=>p.own===7&&p.rich===1)');
   const rich=await ev('(async()=>{const M=await import("/axo/model.mjs"),P=AXO.model.parts.filter(p=>p.own===7);return {bbox:M.bounds(P),faces:P.flatMap(p=>p.polys).length,source:JSON.stringify(AXO.spec)}})()');
   assert.equal(rich.faces,1996);assert.equal(rich.source,source);
   await showSheet();await shot(label+'-axo-rich','#sheets svg');
   if(proof)fs.writeFileSync(path.join(proof,label+'-axo-rich-art.svg'),await ev('document.querySelector("#sheets").sheet().svg'));
   await ev('document.querySelector("#sheets").close();true');
   if(label==='after'){
    await ev('(()=>{const s=structuredClone(AXO.spec);s.extra[6].kit="casa-inodoro";AXO.put(s);return true})()');await until('AXO.model.parts.some(p=>p.own===7&&p.rich===1)');
    const explicit=await ev('(async()=>{const M=await import("/axo/model.mjs"),P=AXO.model.parts.filter(p=>p.own===7);return {bbox:M.bounds(P),id:AXO.spec.extra[6].kit}})()');assert.equal(explicit.id,'casa-inodoro');assert.ok(explicit.bbox.max[2]-rich.bbox.max[2]>.025,'explicit original open lid unchanged');
   }
   return {native,rich:{bbox:rich.bbox,faces:rich.faces}};
  };
  const runStyles=async(label,id)=>{
   await call('Page.navigate',{url:base+'/styles/?lang=es&interior='+(id==='amb-bano-02'?'amb-bano-09':id)+'&look=warmstudy&qa='+label});
   await until('window.STYLES_APP?.last?.svg&&document.querySelector("#sheet [data-section]")');
   if(id==='amb-bano-02'){await ev(`(async()=>{const url="/assets/ambientes/v1/amb-bano-02.dxf",N=await import("/assets/stock-layers.mjs"),t=await N.stockText(await fetch(url),url);await STYLES_APP.open(new File([t],"amb-bano-02.dxf"),false);return true})()`);await until('window.STYLES_APP?.last?.svg&&STYLES_APP.scene?.rooms?.some(r=>Math.abs(r.area-8.022)<.02)')}
   const source=await ev('JSON.stringify(STYLES_APP.scene.raised.things)');const things=JSON.parse(source);
   if(id==='amb-bano-02'){assert.equal(things.filter(e=>e.o==='wc').length,1);assert.equal(things.filter(e=>e.o==='bidet').length,1);assert.equal(things.filter(e=>/^(kitchen|island|fridge|sofa|armchair)$/.test(e.o)).length,0)}
   else assert.ok(things.some(e=>e.o==='kitchen'),'stock kitchen');
   await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Planta en perspectiva + corte perspectivado").click();true');
   await until('STYLES_APP.last?.svg&&document.querySelector("#sheet [data-section]")');
   const svg=await ev('STYLES_APP.last.svg');assert.ok(svg.length>5000);assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
   await shot(label+'-'+id,'#sheet svg');if(proof)fs.writeFileSync(path.join(proof,label+'-'+id+'-art.svg'),svg);
   const ms=await ev('(async()=>{const I=await import("/styles/interior.mjs?v=18"),D=I.interiorModel(STYLES_APP.scene);const o={perspectivePlan:true,es:true,cut:35,look:"warmstudy"};I.interiorSheet(D,o);const a=[];for(let i=0;i<5;i++){const t=performance.now();I.interiorSheet(D,o);a.push(performance.now()-t)}return a.sort((a,b)=>a-b)[2]})()');
   return {source,svg,ms};
  };
  if(old?.stdout){baseline=true;proofData.before={axo:await runAXO('before'),bath:await runStyles('before','amb-bano-02'),kitchen:await runStyles('before','amb-cocina-09')}}
  baseline=false;proofData.after={axo:await runAXO('after'),bath:await runStyles('after','amb-bano-02'),kitchen:await runStyles('after','amb-cocina-09')};
  if(proofData.before){const {before,after}=proofData;assert.deepEqual(after.axo.native.source,before.axo.native.source);assert.ok(before.axo.rich.bbox.max[2]-after.axo.rich.bbox.max[2]>.025,'implicit actual rich lid height reduced');for(const k of ['bath','kitchen']){assert.equal(after[k].source,before[k].source);assert.notEqual(after[k].svg,before[k].svg);assert.ok(after[k].ms<before[k].ms*1.8+8,'bounded rendering overhead '+k)}}
  const report={before:proofData.before?{axo:proofData.before.axo,bathMS:proofData.before.bath.ms,kitchenMS:proofData.before.kitchen.ms}:null,after:{axo:proofData.after.axo,bathMS:proofData.after.bath.ms,kitchenMS:proofData.after.kitchen.ms}};
  console.log(JSON.stringify(report));if(proof)fs.writeFileSync(path.join(proof,'report.json'),JSON.stringify(report,null,2));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
