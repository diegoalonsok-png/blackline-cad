'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: collect actual Styles → AXO PDF for stock dwelling', {timeout:240000},async t=>{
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/styles/?lang=es'});await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
  await ev('document.querySelector("#multi-sheet").click()');const D='document.querySelector("#styles-sheet-frame").contentDocument';
  await until('document.querySelector("#styles-sheet-frame")&&'+D+'.querySelector("#sheets[open]")?.sheet?.()?.views.length>8');
  const clean=await ev('(()=>{const d='+D+'.querySelector("#sheets"),q=d.sheet();return {clash:q.clash,out:q.out,detail:/data-(?:joinery-card|reference-detail|construction-detail|linked-cut-detail)=/.test(q.svg)}})()');assert.deepEqual(clean,{clash:0,out:0,detail:false});
  await ev(D+'.defaultView.AXO.sheet({handoffPreset:true,embeddedHouseData:true,initialData:true,sheetSet:"standard"},{open:true}).then(q=>q?.k)');await until(D+'.querySelector("#sheets[open]")?.pages?.()?.length>=2');
  const printState=await ev('(()=>{const d='+D+'.querySelector("#sheets"),q=d.sheet(),b=[...d.querySelectorAll("footer button")].find(x=>/print or save|imprimir o guardar/i.test(x.textContent));b.click();const f=[...'+D+'.querySelectorAll("iframe[srcdoc]")].at(-1);return {w:q.w,h:q.h,html:f.srcdoc,pages:d.pages?.()?.length||1,views:q.views,clash:q.clash,out:q.out}})()');assert.ok(printState.html.includes("@page")&&printState.html.includes("data-sheet-paper"));assert.ok(printState.pages>=2);
  console.log("AXO evidence",JSON.stringify({...printState,html:undefined}));
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const doc=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:doc.frameTree.frame.id,html:printState.html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});const bytes=Buffer.from(pdf.data,'base64'),box=bytes.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert.ok(box&&Math.abs(+box[1]-printState.w*72/25.4)<4&&Math.abs(+box[2]-printState.h*72/25.4)<4,"physical PDF paper");assert.equal((bytes.toString("latin1").match(/\/Type\s*\/Page\b/g)||[]).length,printState.pages);
  const p=path.resolve(process.env.AXO_EVIDENCE_PDF||'/tmp/axo-evidence.pdf');fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,bytes);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
