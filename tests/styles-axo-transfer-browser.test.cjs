'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Create sheet transfers Styles drawing and schedule into editable AXO title-block viewports', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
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

  await call('Page.navigate',{url:base+'/styles/?lang=es'});
  await until('window.STYLES_APP?.last?.svg&&document.querySelector("#multi-sheet")');
  assert.equal(await ev('performance.getEntriesByType("resource").some(r=>r.name.includes("/axo/sheets.mjs"))'),false);
  // Use a separate same-origin document in CI. This runs the full AXO app and the real one-shot channel.
  await ev('(()=>{const frame=document.createElement("iframe");frame.id="receiver";frame.width=1280;frame.height=870;document.body.append(frame);window.open=(url,target,features)=>{if(target!=="_blank"||features!=="noopener")throw Error("bad handoff");frame.src=url};document.querySelector("#house-data-sheet").click();return true})()');
  await until('STYLES_APP.last?.houseData?.tables>1');
  const tables=await ev('STYLES_APP.last.houseData.tables');
  await ev('document.querySelector("#multi-sheet").click();true');
  const dx='document.querySelector("#receiver").contentDocument',axo=expr=>ev('(()=>{const d='+dx+',s=d.querySelector("#sheets");return '+expr+'})()');
  await until(dx+'.querySelector("#sheets[data-styles-sheet] [data-styles-view]")');
  assert.equal(await axo('s.querySelectorAll("[data-styles-view]").length'),tables+1);
  assert.ok(await axo('s.sheet().svg.includes("Lámina de arquitectura")'));
  assert.ok(await axo('d.defaultView.AXO.model.parts.some(p=>p.t==="wall")'));
  assert.equal(await ev('document.querySelector("#native-sheet-panel").hidden'),true);
  await axo('s.querySelector("#sheet-add-detail").click()');
  assert.equal(await axo('s.querySelectorAll("[data-styles-view]").length'),tables+2);
  assert.ok(await axo('s.sheet().svg.includes("Detalle 1")&&s.sheet().svg.includes("clipPath")'));
  assert.ok(await axo('!!s.querySelector("[data-styles-link]")'));
  await axo('s.querySelector("#sheet-add-viewport").click()');
  assert.equal(await axo('s.querySelectorAll("[data-vp-art]").length'),tables+3);
  const out=await axo('s.sheet().svg');assert.doesNotMatch(out,/data-vp-ui|NaN|undefined/);
  await axo('[...s.querySelectorAll("footer button")].find(b=>b.textContent==="Imprimir o guardar en PDF").click()');
  const printed=await axo('[...d.querySelectorAll("iframe[srcdoc]")].at(-1).srcdoc');
  assert.ok(printed.includes("Detalle 1")&&printed.includes("data-styles-view"));
  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});
  await until('document.querySelector("[data-styles-view]")');const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(pdf.data.length>10000);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
