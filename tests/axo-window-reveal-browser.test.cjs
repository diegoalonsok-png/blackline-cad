'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO Gabriela elevation 1:75 shades windows in sheets and actual PDF', {timeout:240000},async t=>{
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
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage',...(process.env.AXO_TEST_WEBGL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-gpu','--disable-webgl']),'--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
 let ws=null,stderr='';browser.stderr.on('data',c=>{stderr=(stderr+c).slice(-3000)});
 try{
  const portFile=path.join(temp,'DevToolsActivePort');for(let i=0;i<200&&!fs.existsSync(portFile);i++)await sleep(100);
  assert.ok(fs.existsSync(portFile),'Chrome startup: '+stderr);
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0],target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
  ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
  let next=0;const pending=new Map(),errors=[];
  const handle=e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)};ws.addEventListener('message',handle);
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  const ok=await ev('(async()=>{const s=await (await fetch("/assets/ambientes/v1/amb-casa-2p-01.dxf")).text();return AXO.bring(new File([s],"gabriela.dxf",{type:"application/dxf"}))})()');assert.ok(ok);await until('AXO.model.parts.filter(p=>p.t==="wall").length>=4');
  await ev('(async()=>{await AXO.sheet({only:["front","right"],scale:75,tables:false,shadow:true,level:true});return true})()');
  await until('document.querySelector("#sheets[open] [data-vp-art=front] image")');
  const collect=()=>ev(`(()=>{const d=document.querySelector('#sheets'),g=d.querySelector('[data-vp-art=front]'),im=g.querySelector('image');return {url:im.getAttribute('href'),edge:[...g.querySelectorAll('[data-edge]')].map(x=>x.getAttribute('d')),svg:d.sheet().svg,k:d.sheet().k}})()`);
  const on=await collect();assert.ok(on.url.startsWith('data:image/png'));assert.equal(on.k,75);assert.ok(on.edge.length>0,'actual slab outline');
  // The same orthographic silhouette may now be split into different pens. Audit coordinates, not number of SVG path elements.
  const coverage=paths=>{const groups=new Map();for(const d of paths)for(const m of d.matchAll(/M([-\d.]+) ([-\d.]+)([HV])([-\d.]+)/g)){const h=m[3]==='H',p=+(h?m[1]:m[2]),q=+m[4],key=m[3]+':'+(h?m[2]:m[1]);assert.ok(q!==p);const seg=groups.get(key)||[];seg.push([Math.min(p,q),Math.max(p,q)]);groups.set(key,seg)}assert.ok(groups.size);const joined=[];for(const [key,segments] of [...groups].sort()){let last=null;for(const s of segments.sort((a,b)=>a[0]-b[0])){if(last){assert.ok(s[0]>=last[1]-.011,'duplicate slab edge '+key);if(Math.abs(s[0]-last[1])<=.011){last[1]=Math.max(last[1],s[1]);continue}}last=[...s];joined.push([key,last])}}return joined};
  const physical=coverage(on.edge);
  const pos=await ev(`(()=>{const e=document.querySelector("#sheets [data-vp=front]");e.scrollIntoView({block:"center",inline:"center"});const r=e.getBoundingClientRect();for(const u of [.2,.5,.8])for(const v of [.2,.5,.8]){const x=r.left+r.width*u,y=r.top+r.height*v;if(document.elementFromPoint(x,y)===e)return{x,y}}return null})()`);assert.ok(pos,"visible facade viewport");await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...pos});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...pos});await until('document.querySelector("#sheets [data-depth-hierarchy]")');await ev('document.querySelector("#sheets [data-depth-hierarchy]").click();true');const uniform=await collect();assert.equal(uniform.edge.length,1);assert.deepEqual(coverage(uniform.edge),physical,'depth pens partition exactly the original deduplicated silhouette');await ev('document.querySelector("#sheets [data-depth-hierarchy]").click();true');assert.deepEqual((await collect()).edge,on.edge);console.log("Gabriela unchanged slab silhouette",JSON.stringify({pens:on.edge.length,segments:physical.length}));assert.match(on.svg,/1:75/);
  await ev(`(()=>{const i=[...document.querySelectorAll('#sheets label')].find(l=>/Sombras en cortes y vistas/.test(l.textContent)).querySelector('input');if(i.checked)i.click();return true})()`);
  const off=await collect();assert.notEqual(on.url,off.url,'actual shadow toggle changes the exported elevation');assert.deepEqual(on.edge,off.edge,'dimension and slab vectors unaffected by shade');assert.equal(on.k,off.k);
  for(const [k,v] of [['on',on],['off',off]])if(process.env.AXO_EVIDENCE_DIR)fs.writeFileSync(path.join(process.env.AXO_EVIDENCE_DIR,k+'.png'),Buffer.from(v.url.split(',')[1],'base64'));
  await ev(`(()=>{const i=[...document.querySelectorAll('#sheets label')].find(l=>/Sombras en cortes y vistas/.test(l.textContent)).querySelector('input');if(!i.checked)i.click();return true})()`);
  assert.equal((await collect()).url,on.url,'deterministic roundtrip');
  const printState=await ev(`(()=>{const d=document.querySelector('#sheets'),q=d.sheet(),b=[...d.querySelectorAll('footer button')].find(x=>/print or save|imprimir o guardar/i.test(x.textContent));b.click();const f=[...document.querySelectorAll('iframe[srcdoc]')].at(-1);return {w:q.w,h:q.h,html:f.srcdoc}})()`);assert.ok(printState.html.includes(on.url),'printed SVG uses the same shaded image');
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const doc=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:doc.frameTree.frame.id,html:printState.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(Buffer.from(pdf.data,'base64').subarray(0,4).equals(Buffer.from('%PDF')));if(process.env.AXO_EVIDENCE_DIR)fs.writeFileSync(path.join(process.env.AXO_EVIDENCE_DIR,'facade.pdf'),Buffer.from(pdf.data,'base64'));
  assert.deepEqual(errors,[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});

test('actual Casa Gabriela CPU facade: reveal toggle changes only visible pane ink, not depth or plane IDs',async()=>{
 const before=globalThis.ImageData,prior=globalThis.window;try{globalThis.window=globalThis;globalThis.ImageData=class{constructor(w,h){this.width=w;this.height=h;this.data=new Uint8ClampedArray(w*h*4)}};require('../cad-dxf-parser.js');const {build,solids}=await import('../axo/model.mjs'),{planOf,piecesOf,raiseOf,stacked}=await import('../axo/plan.mjs'),{best}=await import('../axo/check.mjs'),{complete}=await import('../axo/muebles.mjs'),{fix}=await import('../axo/verifica.mjs'),{FlatStage}=await import('../axo/flat.js');
 const plan=planOf(CAD2DDxfParser.parse(fs.readFileSync(path.resolve(__dirname,'../assets/ambientes/v1/amb-casa-2p-01.dxf'),'latin1'),{explodeInserts:true,tagBlocks:true})),r=fix(plan,complete(plan,best(plan,raiseOf,{stacked}))).R,model=build({type:'blank',extra:piecesOf(r,2.7,{roof:true})});assert.ok(solids(model.parts).filter(p=>p.reveal).length>=30);
 const stage=new FlatStage({width:1200,height:540,getContext:()=>({putImageData(){}})});stage.load(model,'plugin');stage.resize(1200,540,1);stage.dots=false;stage.el=0;stage.az=0;stage.plain={};stage.revealOn=false;stage.paint(1);const off=stage.im.data.slice(),ids=stage.ib.slice(),depth=stage.zb.slice();stage.revealOn=true;stage.paint(1);assert.deepEqual(stage.ib,ids);assert.deepEqual(stage.zb,depth);let count=0,max=0;for(let i=0;i<off.length;i+=4){const a=off[i],b=stage.im.data[i];if(a!==b){count++;assert.ok(a>b);max=Math.max(max,a-b)}}assert.ok(count>300&&max>=40,JSON.stringify({count,max}));console.log('Gabriela visible local shadow pixels:',count,'peak luminance reduction:',max);if(process.env.AXO_EVIDENCE_DIR){fs.writeFileSync(path.join(process.env.AXO_EVIDENCE_DIR,'front-off.rgba'),off);fs.writeFileSync(path.join(process.env.AXO_EVIDENCE_DIR,'front-on.rgba'),stage.im.data)}
 }finally{globalThis.ImageData=before;globalThis.window=prior}
});
