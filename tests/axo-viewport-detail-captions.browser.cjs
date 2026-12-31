'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: actual stock AXO facade and two reference captions share paper hierarchy', {timeout:240000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/styles/?lang=es'});await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');
  await ev('document.querySelector("#multi-sheet").click()');const D='document.querySelector("#styles-sheet-frame").contentDocument';
  await until('document.querySelector("#styles-sheet-frame")&&'+D+'.querySelector("#sheets[open]")?.sheet?.()?.views.length>8');


  await ev(D+'.defaultView.AXO.sheet({auto:true,family:"iso",name:"A0",only:["right","plan0"],scale:50,tables:false},{open:true}).then(q=>q?.k)');
  const S=D+'.querySelector("#sheets")';
  await until(S+'.querySelector("[data-vp-art=right] [data-viewport-caption]")');
  const initial=await ev('JSON.stringify('+D+'.defaultView.AXO.spec)');
  const click=sel=>ev(S+'.querySelector('+JSON.stringify(sel)+').click()');
  const change=(sel,value,event='change')=>ev('(()=>{const e='+S+'.querySelector('+JSON.stringify(sel)+');e.value='+JSON.stringify(String(value))+';e.dispatchEvent(new Event('+JSON.stringify(event)+',{bubbles:true}))})()');
  await click('[data-reference-palette-open]');await until(S+'.querySelector("[data-reference-card]")');
  for(const [id,scale] of [['det-01',10],['det-02',25]]){
   await change('[data-reference-search]',id,'input');await click('[data-reference-card="'+id+'"]');await change('[data-reference-scale]',scale);await click('[data-reference-insert]');await until(S+'.querySelector("[data-reference-detail='+id+']")');
  }
  await click('[data-reference-palette] button[title]');await until(S+'.querySelector("[data-reference-palette]").hidden');
  const inspect=()=>ev('(()=>{const d='+S+',s=d.sheet(),svg=d.querySelector(".bsView svg"),fac=svg.querySelector("[data-vp-art=right] [data-viewport-caption]");return {size:s.name,scale:s.k,clash:s.clash,out:s.out,fac:{size:+fac.getAttribute("font-size"),weight:fac.getAttribute("font-weight"),text:fac.textContent},refs:[...svg.querySelectorAll("[data-reference-detail]")].map(g=>{const c=g.querySelector("[data-reference-caption]"),b=c.getBBox(),id=g.closest("[data-vp-art]").dataset.vpArt,f=[...svg.querySelectorAll("[data-vp]")].find(e=>e.dataset.vp===id),r={x:+f.getAttribute("x"),y:+f.getAttribute("y"),w:+f.getAttribute("width"),h:+f.getAttribute("height")};return {kind:g.dataset.referenceDetail,id,size:+c.getAttribute("font-size"),weight:c.getAttribute("font-weight"),text:c.textContent,rows:c.querySelectorAll(":scope > tspan").length,b:[b.x,b.y,b.width,b.height],r,entities:+g.dataset.referenceEntities,hatches:+g.dataset.referenceHatches}}),warning:svg.querySelector("[data-reference-sheet-note]")?.textContent,svg:s.svg}})()');
  const checked=await inspect();assert.equal(checked.scale,50);assert.equal(checked.clash,0);assert.equal(checked.out,0);assert.match(checked.fac.text,/Fachada derecha.*1:50/);assert.equal(checked.refs.length,2);
  for(const q of checked.refs){assert.equal(q.size,checked.fac.size);assert.equal(q.weight,checked.fac.weight);assert.match(q.text,q.kind==='det-01'?/Detalle.*1:10/:/Detalle.*1:25/);assert(q.entities>=90&&q.hatches>=18);assert(q.b[0]>=q.r.x-.5&&q.b[0]+q.b[2]<=q.r.x+q.r.w+.5&&q.b[1]>=q.r.y&&q.b[1]+q.b[3]<=q.r.y+q.r.h+.5,JSON.stringify(q))}
  assert.match(checked.warning,/verificar y adaptar/);assert.match(checked.svg,/data-reference-hatch=/);assert.equal(await ev('JSON.stringify('+D+'.defaultView.AXO.spec)'),initial);
  console.log('CAPTION PAPER MEASURE',JSON.stringify({...checked,svg:undefined}));
  const printed=await ev('(()=>{const d='+S+';[...d.querySelectorAll("footer button")].find(x=>x.textContent==="Imprimir o guardar en PDF").click();const f=[...'+D+'.querySelectorAll("iframe[srcdoc]")].at(-1),html=f.srcdoc;f.onload=null;f.remove();return html})()');
  assert.match(printed,/data-reference-caption="".*1:10/);assert.match(printed,/data-reference-caption="".*1:25/);assert.match(printed,/data-reference-sheet-note/);
  await call('Page.navigate',{url:'about:blank'});const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:printed});await sleep(1000);
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert.equal(pdf.subarray(0,4).toString(),'%PDF');const file=path.join(temp,'detail-captions.pdf');fs.writeFileSync(file,pdf);const txt=spawnSync('pdftotext',[file,'-'],{encoding:'utf8'});assert.equal(txt.status,0);assert.match(txt.stdout,/Fachada derecha/);assert.match(txt.stdout,/Esc\. 1:10/);assert.match(txt.stdout,/Esc\. 1:25/);console.log('CAPTION PDF',pdf.length,txt.stdout.match(/Detalle[^\n]*/g)?.slice(-8));
 }finally{ws?.close();const exited=new Promise(r=>{if(browser.exitCode!==null||browser.signalCode!==null)r();else browser.once('exit',r)});browser.kill('SIGKILL');server.closeAllConnections();await Promise.all([exited,new Promise(r=>server.close(r))]);fs.rmSync(temp,{recursive:true,force:true,maxRetries:10,retryDelay:100})}
});
