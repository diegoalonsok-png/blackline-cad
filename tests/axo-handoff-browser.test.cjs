'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: CAD open DXF hands off a complete ISO A1/A0 technical sheet to AXO', {timeout:240000},async t=>{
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
  await call('Page.navigate',{url:base+'/?lang=es'});await until('window.CAD2D_CORE&&window.BlacklineTransfer&&document.querySelector("#fileInput")');
  await ev('(async()=>{const text=await (await fetch("/styles/example.dxf")).text(),dt=new DataTransfer();dt.items.add(new File([text],"example.dxf",{type:"application/dxf"}));const q=document.querySelector("#fileInput");q.files=dt.files;q.dispatchEvent(new Event("change"));return true})()');
  await until('CAD2D_CORE.state.entities.length>30&&BlacklineTransfer.ready()');
  const n=await ev('CAD2D_CORE.state.entities.length');
  await ev('(()=>{const orig=Cache.prototype.put;window.__cadSent=[];Cache.prototype.put=async function(k,v){if(String(k).includes("/axo/paso/"))window.__cadSent.push(await v.clone().text());return orig.call(this,k,v)};return true})()');
  const pos=await ev('(()=>{const q=document.querySelector("#cadAxoOpen");q.scrollIntoView();const r=q.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',...pos,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',...pos,button:'left',clickCount:1});
  await until('window.__cadSent.length===1');assert.equal(await ev('window.__cadSent[0]===BlacklineTransfer.drawing(CAD2D_CORE.state.selected)'),true,'current drawing sent exactly; no default sample');assert.equal(await ev('CAD2D_CORE.state.entities.length'),n,'source CAD unchanged');
  let popup;for(let i=0;i<200;i++){const T=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();popup=T.find(q=>q.type==='page'&&q.url.includes('/axo/?sheet=handoff'));if(popup)break;await sleep(125)}
  assert.ok(popup,'actual AXO handoff tab opened');await connect(popup);
  await until('document.querySelector("#sheets[open]")?.sheet&&document.querySelector("#sheets [data-vp=plan0]")');
  const result=await ev('(()=>{const d=document.querySelector("#sheets"),p=d.pages?.()||[d.sheet()];return p.map(q=>({name:q.name,w:q.w,h:q.h,k:q.k,clash:q.clash,out:q.out,views:q.views,data:q.svg.includes("data-schedule"),joinery:q.svg.includes("data-joinery"),detail:q.svg.includes("data-construction-detail"),perspective:q.svg.includes("Sin escala")||q.svg.includes("Not to scale")}))})()');
  assert.ok(result.length===3&&result.every(q=>["A4","A3","A2","A1","A0"].includes(q.name)&&!q.clash&&!q.out),JSON.stringify(result));assert.equal(result[0].k,100);assert.equal(result[1].k,150);assert.deepEqual([...result[0].views].sort(),[...result[1].views].sort());assert.ok(result[0].data&&result[1].data&&!result[0].joinery&&!result[1].joinery&&result[2].joinery,'architecture at both scales and separate third carpentry sheet');assert.ok(!result[2].views.some(v=>/^(?:planta baja|floor plan|corte|section|fachada|elevation|axonometr)/i.test(v)),'no architectural view on joinery sheet');assert.ok(result.some(q=>q.views.some(v=>/cort|section/i.test(v)))&&result.some(q=>q.views.some(v=>/fachada|elevation/i.test(v))));if(await ev('!!(AXO.stage.walk||AXO.stage.flatPerspective)'))assert.ok(result.some(q=>q.perspective),'real perspective explicitly not to scale');
  const point=await ev('(()=>{const q=document.querySelector("#sheets [data-vp=plan0]"),r=q.getBoundingClientRect();return {x:r.left+r.width*.12,y:r.top+r.height*.12}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
  await until('document.querySelector(".vpCard [data-viewport-title]")');await ev('(()=>{const i=document.querySelector(".vpCard [data-viewport-title]");i.value="Planta CAD editada";i.dispatchEvent(new Event("change"));return true})()');await until('document.querySelector("#sheets").sheet().svg.includes("Planta CAD editada")');
  await ev('(()=>{const i=document.querySelector(".vpCard [data-viewport-scale]");i.value="150";i.dispatchEvent(new Event("change"));return true})()');await until('document.querySelector("#sheets").sheet().svg.includes("1:150")');
  const printState=await ev('(()=>{const d=document.querySelector("#sheets"),q=d.sheet(),b=[...d.querySelectorAll("footer button")].find(x=>/print or save|imprimir o guardar/i.test(x.textContent));b.click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);return {w:q.w,h:q.h,html:f.srcdoc,pages:d.pages?.()?.length||1}})()');assert.ok(printState.html.includes("@page")&&printState.html.includes("mm")&&printState.html.includes("data-sheet-paper"),'actual print markup includes paper size and sheet');
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const doc=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:doc.frameTree.frame.id,html:printState.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});if(process.env.AXO_EVIDENCE_PDF){const p=path.resolve(process.env.AXO_EVIDENCE_PDF);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,Buffer.from(pdf.data,'base64'))}const box=Buffer.from(pdf.data,'base64').toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert.ok(box&&Math.abs(+box[1]-printState.w*72/25.4)<4&&Math.abs(+box[2]-printState.h*72/25.4)<4,'physical PDF paper matches AXO sheet');assert.equal((Buffer.from(pdf.data,'base64').toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,printState.pages,'actual multipage PDF matches all sheets');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
