'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO technical cut hierarchy is reversible and source material hatches survive PDF', {timeout:330000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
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
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  await ev(`(async()=>{const response=await fetch('/assets/ambientes/v1/amb-casa-2p-01.dxf'),cache=await caches.open('blackline-paso');await cache.put('/axo/paso/roomfinishtest',response);return true})()`);
  await call('Page.navigate',{url:base+'/axo/?lang=es&roomfinish=1#plan=roomfinishtest'});await until('window.AXO?.spec?.roomLabels?.some(q=>q.s==="Lavadero")&&AXO.spec.planRaised');
  // Verify on a real catalogue house, not a synthetic section alone.
  await ev('document.querySelector("#sheet-auto").click()');await until('document.querySelector("#sheets[open]")?.sheet?.()');
  const select=async id=>{const sel=JSON.stringify('#sheets [data-vp="'+id+'"]');await until('document.querySelector('+sel+')');const r=await ev('(()=>{const b=document.querySelector('+sel+').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',x:r.x,y:r.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:r.x,y:r.y,button:'left',clickCount:1});await until('document.querySelector("[data-depth-hierarchy]")')};
  const inspect=async id=>ev(`(async()=>{const d=document.querySelector('#sheets'),s=d.sheet(),doc=new DOMParser().parseFromString(s.svg,'image/svg+xml'),g=doc.querySelector('[data-vp-art="${id}"]'),im=g?.querySelector('image'),h=im?.getAttribute('href')||'',hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(h));return {hash:Array.from(new Uint8Array(hash)).join(','),image:[im?.getAttribute('width'),im?.getAttribute('height')],cut:[...g.querySelectorAll('[data-cut-material] path')].map(p=>p.getAttribute('d')),materials:[...g.querySelectorAll('[data-cut-material]')].map(p=>p.getAttribute('data-cut-material')),patterns:g.querySelectorAll('pattern').length,marks:[...doc.querySelectorAll('[data-cut]')].map(n=>n.outerHTML),w:s.w,h:s.h,clash:s.clash,views:s.views,source:JSON.stringify(AXO.spec)}})()`);
  await select('long');const a=await inspect('long');assert.ok(a.cut.length&&a.materials.includes('neutral'));assert.equal(await ev('document.querySelector("[data-depth-hierarchy]").getAttribute("aria-pressed")'),'true');
  await ev('document.querySelector("[data-depth-hierarchy]").click()');const z=await inspect('long');assert.notEqual(z.hash,a.hash,'hierarchy changes real rendered section edge raster');assert.deepEqual(z.image,a.image);assert.deepEqual(z.cut,a.cut);assert.deepEqual(z.marks,a.marks);assert.equal(z.source,a.source);assert.equal(z.w,a.w);assert.equal(z.h,a.h);assert.equal(z.clash,a.clash);
  await ev('document.querySelector("[data-depth-hierarchy]").click()');const y=await inspect('long');assert.equal(y.hash,a.hash,'control reversible');
  console.log('Real Casa Gabriela section, hierarchy on/off', {material:a.materials,views:a.views,marks:a.marks.length});
  // Explicit materials on a separate, deterministic roof fixture.
  await ev(`(()=>{document.querySelector('#sheets').close();const w=(x,y,len,r=0,mt)=>({o:'wall',x,y,z:0,r,mt,p:{w:len,t:.2,h:2.7}});AXO.put({type:'blank',ground:'none',extra:[{o:'slab',x:0,y:0,z:-.2,mt:'concrete',p:{w:8,d:4,h:.2,drainageUse:'off'}},w(0,-2,8,0,'brick'),w(0,2,8,0,'brick'),w(-4,0,4,90,'brick'),w(4,0,4,90,'wood'),{o:'flatroof',x:0,y:0,z:2.7,mt:'concrete',p:{w:8,d:4,h:.3,b:0}}]});return true})()`);
  await until('AXO.model.parts.some(p=>p.k==="roof"&&p.m==="concrete")');
  await ev('document.querySelector("#sheet-auto").click()');await until('document.querySelector("#sheets[open]")?.sheet?.()');await select('long');
  const m=await inspect('long');assert.ok(m.materials.includes('concrete')&&m.materials.includes('masonry')&&m.materials.includes('wood'));assert.ok(m.patterns>=3);
  await ev('document.querySelector("[data-cut-hatches]").click()');const n=await inspect('long');assert.equal(n.patterns,0);assert.equal(n.hash,m.hash);assert.deepEqual(n.materials,m.materials);assert.deepEqual(n.marks,m.marks);
  await ev('document.querySelector("[data-cut-hatches]").click()');assert.equal((await inspect('long')).patterns,m.patterns);
  const print=await ev(`(()=>{const d=document.querySelector('#sheets'),b=[...d.querySelectorAll('footer button')].find(x=>/print|imprimir/i.test(x.textContent));b.click();const f=[...document.querySelectorAll('iframe[srcdoc]')].at(-1);return {html:f.srcdoc,w:d.sheet().w,h:d.sheet().h}})()`);assert.ok(print.html.includes('data-cut-material="concrete"')&&print.html.includes('data-cut-material="wood"'));
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const documentTree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:documentTree.frameTree.frame.id,html:print.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert.ok(bytes.length>5000);console.log('Material cut PDF',bytes.length,'bytes');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
