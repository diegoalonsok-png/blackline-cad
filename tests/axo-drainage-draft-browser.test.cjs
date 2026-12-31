'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: actual AXO conceptual drainage references adapt to selected wet room without changing source', {timeout:420000},async t=>{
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

  const raw={type:'blank',ground:'none',levels:[{n:'PB',z:0}],extra:[{o:'slab',x:0,y:0,z:-.2,p:{w:9,d:6,h:.2}},
   ...[{x:0,y:-3,r:0,w:9},{x:0,y:3,r:0,w:9},{x:-4.5,y:0,r:90,w:6},{x:4.5,y:0,r:90,w:6},{x:-1.5,y:0,r:90,w:6},{x:1.5,y:0,r:90,w:6}].map(q=>({o:'wall',x:q.x,y:q.y,r:q.r,z:0,p:{w:q.w,t:.2,h:2.7}})),
   {o:'wc',x:-3.7,y:-1.9,p:{w:.38,d:.65}},{o:'basin',x:-2.4,y:-1.9,p:{w:.9,d:.5}},{o:'shower',x:-3.6,y:1.8,p:{w:.95,d:.95}},
   {o:'wc',x:2.3,y:-1.8,p:{w:.38,d:.65}},{o:'basin',x:3.7,y:-1.8,p:{w:.9,d:.5}},{o:'tub',x:3.2,y:1.8,p:{w:1.7,d:.7}}
  ]};
  await ev('AXO.put('+JSON.stringify(raw)+');AXO.ed.see("model");true');await until('AXO.model.parts.some(p=>p.own===12)');await ev('document.querySelector("#sheet-auto").click();true');await until('document.querySelector("#sheets[open]")?.sheet?.()');
  const source=await ev('JSON.stringify(AXO.spec)');
  const click=sel=>ev('document.querySelector('+JSON.stringify(sel)+').click();true');
  const set=(selector,value)=>ev('(()=>{const x=document.querySelector('+JSON.stringify(selector)+');x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  const pointClick=async p=>{assert.ok(p);await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1})};
  const select=async id=>{const sel=JSON.stringify('#sheets [data-vp="'+id+'"]');await until('document.querySelector('+sel+')');const p=await ev('(()=>{const e=document.querySelector('+sel+');e.scrollIntoView({block:"center",inline:"center"});const b=e.getBoundingClientRect();for(const yy of [.2,.34,.66,.8,.12,.88,.5])for(const xx of [.2,.34,.66,.8,.12,.88,.5]){const x=b.x+b.width*xx,y=b.y+b.height*yy;if(document.elementFromPoint(x,y)===e)return{x,y}}return null})()');await pointClick(p)};
  await select('plan0');assert.equal(await ev('document.querySelector("#sheets").mepSourceAction("plan0","bathroom",100,{template:true})'),true);await until('document.querySelector("#sheets [data-vp=\\"plan0~mep-bathroom~100\\"]")');await select('plan0~mep-bathroom~100');await until('document.querySelector("#sheets [data-draft-pick]")');
  const z='plan0~mep-bathroom~100',makePoint=(x,y)=>ev('(async()=>{const {readHouse}=await import("./ficha.mjs?v=4"),{wetRoomBounds}=await import("./bathroom-drainage.mjs?v=1"),S=readHouse(AXO.model,AXO.spec),B=wetRoomBounds(S.levels[0].rooms,[]),R=document.querySelector("#sheets [data-vp-art=\\"'+z+'\\"] [data-bathroom-crop=source] clipPath rect"),svg=R.ownerSVGElement;R.ownerSVGElement.scrollIntoView({block:"center",inline:"center"});const p=new DOMPoint(+R.getAttribute("x")+('+x+'-B[0])*10,+R.getAttribute("y")+(B[3]-'+y+')*10).matrixTransform(svg.getScreenCTM());return {x:p.x,y:p.y,hit:document.elementFromPoint(p.x,p.y)?.dataset.vp}})()');
  const pick=async(x,y)=>{await click('#sheets [data-draft-pick]');const p=await makePoint(x,y);assert.equal(p.hit,z,'actual visible plan pointer, not an injected route');await pointClick(p);await until('document.querySelector("#sheets [data-drainage-draft=unverified]")')};
  const audit=()=>ev('(()=>{const D=new DOMParser().parseFromString(document.querySelector("#sheets").sheet().svg,"image/svg+xml"),a=[...D.querySelectorAll("[data-draft-fixture]")];return a.map(p=>({id:p.dataset.draftFixture,role:p.dataset.draftRole,d:p.getAttribute("d"),stroke:p.getAttribute("stroke")}))})()');
  await pick(-2.2,1);const left=await audit();assert.ok(left.some(q=>q.role==='main'&&q.stroke==='#c32222')&&left.some(q=>q.role==='branch'&&q.stroke==='#805027'));assert.ok(left.every(q=>['native-8','native-9','native-10'].includes(q.id)));
  const dl=path.join(temp,'downloads');fs.mkdirSync(dl);await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:dl});await click('#sheets [data-draft-download]');const file=path.join(dl,'blackline-drainage-DRAFT.dxf');for(let i=0;i<200&&!fs.existsSync(file);i++)await sleep(100);assert.ok(fs.existsSync(file),'actual editable draft DXF exported');require('../cad-dxf-parser.js');const d=globalThis.CAD2DDxfParser.parse(fs.readFileSync(file,'utf8'));assert.equal(d.unitCode,6);assert.equal(d.entities.filter(q=>q.type==='polyline').length,left.length);assert.ok(d.entities.some(q=>q.type==='text'&&q.text.includes('NOT FOR CONSTRUCTION')));
  await pick(2.2,1);const right=await audit();assert.ok(right.some(q=>q.role==='main')&&right.some(q=>q.role==='branch'));assert.ok(right.every(q=>['native-11','native-12','native-13'].includes(q.id)));assert.notDeepEqual(left,right);
  assert.equal(await ev('JSON.stringify(AXO.spec)'),source,'draft presentation never mutates actual model');
  const print=await ev('(()=>{[...document.querySelectorAll("#sheets footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();return [...document.querySelectorAll("iframe[srcdoc]")].at(-1).srcdoc})()');assert.match(print,/data-drainage-draft="unverified"/);assert.match(print,/BORRADOR NO VERIFICADO/);
  // Multipage print cycles turn(), which intentionally freshens the inspector. Verify the draft survives and reselect through the real viewport before clearing.
  assert.deepEqual(await audit(),right,'print leaves the exact selected-room draft on its original page');await select(z);await until('document.querySelector("#sheets [data-draft-clear]")');await click('#sheets [data-draft-clear]');assert.deepEqual(await audit(),[]);assert.equal(await ev('JSON.stringify(AXO.spec)'),source);assert.deepEqual(errors,[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
