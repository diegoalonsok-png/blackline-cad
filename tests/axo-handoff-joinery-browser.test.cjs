'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: two-level 17-window dwelling has dedicated editable second carpentry sheet and physical multi-sheet PDF', {timeout:240000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  // Independent architectural fixture: 2 actual floor levels, 17 windows
  // with source-backed dimensions, slabs and doors. No private user data.
  await ev('(()=>{const extra=[];let n=0;for(const [f,z] of [[0,0],[1,3.2]]){for(const [i,x,y,r,w] of [[0,0,-4,0,12],[1,6,0,90,8],[2,0,4,0,12],[3,-6,0,90,8]]){const cnt=f===0&&i===0?3:2,op=[];for(let j=0;j<cnt;j++){n++;op.push({at:-w/2+(j+1)*w/(cnt+1),w:.75+n*.035,h:1.05+(n%3)*.1,sill:.85+(n%2)*.1,st:"fixed"})}if(i===2&&!f)op.push({at:0,w:.9,h:2.1,sill:0,door:true});extra.push({o:"wall",x,y,z,r,f,p:{w,h:2.7,t:.2},op})}extra.push({o:"slab",x:0,y:0,z:z-.2,f,p:{w:12.2,d:8.2,h:.2}})}AXO.put({type:"blank",ground:"none",extra});return n})()');
  const source=await ev('(async()=>{const F=await import("/axo/ficha.mjs?v=2"),D=F.readHouse(AXO.model,AXO.spec);return {z:D.levels.map(l=>l.z),windows:D.levels.flatMap(l=>l.ops).filter(o=>!o.door&&!o.void).length}})()');assert.equal(source.windows,17);assert.ok(source.z.some(z=>Math.abs(z-3.2)<.03));
  await ev('(async()=>{const S=await import("/axo/sheets.mjs?v=15"),a=AXO,t=(en,es)=>es;await S.openSheets({pro:true,stage:a.stage,model:a.model,spec:a.spec,t,lang:"es",num:(v,d=2)=>Number(v).toFixed(d),say:()=>{},bare:f=>f(),place:()=>{},now:{handoffPreset:true,embeddedHouseData:true,initialData:true},constructionSource:a.model});return true})()');
  await until('document.querySelector("#sheets[open]")?.sheet?.()');
  const pages=await ev('(()=>{const d=document.querySelector("#sheets"),p=d.pages();return p.map(q=>{const t=document.createElement("div");t.innerHTML=q.svg;return {w:q.w,h:q.h,views:q.views,k:q.k,clash:q.clash,out:q.out,card:[...t.querySelectorAll("[data-joinery-card]")].map(x=>x.getAttribute("data-joinery-card")),list:t.querySelectorAll("[data-joinery-list]").length,det:t.querySelectorAll("[data-construction-detail]").length,title:t.textContent.includes("Planilla de carpinterías")}})})()');
  console.log("17-window fixture sheets",JSON.stringify(pages));assert.ok(pages.length>=3,JSON.stringify(pages));assert.ok(pages.every(p=>!p.clash&&!p.out&&p.w===pages[0].w&&p.h===pages[0].h));assert.ok(!pages[0].card.length&&pages[1].card.length&&pages[1].list&&pages[1].title&&pages[2].det>0);assert.equal(new Set(pages.flatMap(p=>p.card)).size,pages.reduce((n,p)=>n+p.card.length,0));assert.ok(pages.flatMap(p=>p.card).filter(id=>id.startsWith("V")).length===17);
  assert.ok(!pages[1].views.some(v=>/^(planta baja|planta alta|corte|fachada|axonometr)/i.test(v)));
  await ev('document.querySelectorAll("#sheets .vpPages button")[1].click();true');await until('document.querySelector("#sheets [data-joinery-card]")');
  const pos=await ev('(()=>{const d=document.querySelector("#sheets"),g=d.querySelector("[data-joinery-card]"),id=g.closest("[data-vp-art]").getAttribute("data-vp-art"),q=d.querySelector("[data-vp="+id+"]"),r=q.getBoundingClientRect();return {id,x:r.left+r.width/2,y:r.top+r.height/2}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',x:pos.x,y:pos.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:pos.x,y:pos.y,button:'left',clickCount:1});await until('document.querySelector("#sheets .vpCard")');assert.ok(await ev('document.querySelector("#sheets .vpCard").textContent.includes("1:50")'));
  const printState=await ev('(()=>{const d=document.querySelector("#sheets"),q=d.sheet(),b=[...d.querySelectorAll("footer button")].find(x=>/print or save|imprimir o guardar/i.test(x.textContent));b.click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);return {w:q.w,h:q.h,html:f.srcdoc,active:d.querySelector(".vpPages [aria-pressed=true]").textContent}})()');assert.ok(printState.active.includes("2"));assert.equal((printState.html.match(/data-sheet-paper/g)||[]).length,pages.length);
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const doc=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:doc.frameTree.frame.id,html:printState.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64'),raw=bytes.toString('latin1');assert.equal((raw.match(/\/Type\s*\/Page\b/g)||[]).length,pages.length);const box=raw.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert.ok(box&&Math.abs(+box[1]-printState.w*72/25.4)<4&&Math.abs(+box[2]-printState.h*72/25.4)<4);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
