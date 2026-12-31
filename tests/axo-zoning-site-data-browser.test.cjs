'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const locale='en';test('browser: optional zoning data from actual house, editable FAR and physical PDF', {timeout:300000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});


  await call('Page.navigate',{url:base+'/axo/?lang=en'});await until('AXO?.ready');await ev('document.querySelector("#models").click();true');await until('document.querySelector("#grid button[data-k=house]")');await ev('document.querySelector("#grid button[data-k=house]").click();true');await until('AXO.spec?.type==="house"&&AXO.model?.parts?.some(p=>p.t==="wall")');
  const source=()=>ev('JSON.stringify({parts:AXO.model.parts,bounds:AXO.model.bounds})'),sourceSpec=()=>ev('JSON.stringify(AXO.spec)');const unchanged=(before,after,label)=>{let i=0;while(i<before.length&&i<after.length&&before[i]===after[i])i++;assert.ok(before===after,label+' (exact source equality; first changed byte '+i+', lengths '+before.length+'/'+after.length+', before '+before.slice(i,i+90)+', after '+after.slice(i,i+90)+')')};
  const open=async()=>{await ev('document.querySelector("#sheet-auto").click();true');await until('document.querySelector("#sheets[open]")||document.querySelector("dialog.foreman[open] [data-do=go]")');if(await ev('!!document.querySelector("dialog.foreman[open] [data-do=go]")'))await ev('document.querySelector("dialog.foreman[open] [data-do=go]").click();true');await until('document.querySelector("#sheets[open]")?.sheet()?.views.length&&document.querySelector("#sheet-zoning-site")&&!document.querySelector("#sheet-zoning-site").disabled')};
  // autoSheet intentionally runs selfFix and may add a roof before drawing. Capture the prepared model, not the pre-Capataz state. Region and zoning must not change its geometry.
  await open();const prepared=await source();await ev('(()=>{const e=document.querySelector("#sheet-level-region");e.value="US";e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await until('document.querySelector("#sheet-level-region")?.value==="US"');unchanged(prepared,await source(),'Region switch modified model geometry');const zoneSource=await source(),zoneSpec=await sourceSpec();
  const first=await ev('document.querySelector("#sheets").sheet().k');assert(first>0);assert.equal(await ev('document.querySelector("#sheet-zoning-site").checked'),false);
  await ev('document.querySelector("#edit-zoning-site").click();true');await until('document.querySelector("#axo-zoning-site-editor[open]")');
  const fill=async(sel,value)=>await ev('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');if(!e)throw Error("missing input");e.value='+JSON.stringify(value)+';return e.value})()');
  await fill('#axo-zoning-site-editor [data-zoning-field=jurisdiction]','Sample City (test)');
  await fill('#axo-zoning-site-editor [data-zoning-field=source]','Declared example only');
  await fill('#axo-zoning-site-editor [data-zoning-field=basis]','User-declared counted floor area');
  await fill('#axo-zoning-site-editor [data-zoning-calculation=lot]','5000');await fill('#axo-zoning-site-editor [data-zoning-calculation=counted]','1600');await fill('#axo-zoning-site-editor [data-zoning-calculation=units]','ft2');
  await fill('#axo-zoning-site-editor input[aria-label="Floor area ratio (FAR) · required"]','0.40 max');
  await ev('[...document.querySelectorAll("#axo-zoning-site-editor button")].find(b=>b.textContent==="Save values").click();true');await until('!document.querySelector("#axo-zoning-site-editor[open]")');
  await ev('document.querySelector("#sheet-zoning-site").click();true');await until('document.querySelector("#sheets [data-vp-art=site-zoning]")&&document.querySelector("#sheet-zoning-site").checked');
  const z=await ev('(()=>{const d=document.querySelector("#sheets"),s=d.sheet(),n=d.querySelector("[data-vp-art=site-zoning]");return {k:s.k,w:s.w,h:s.h,out:s.out,clash:s.clash,collisions:s.preflight?.collisions.length,text:n.textContent}})()');
  assert.equal(z.k,first);assert.equal(z.out,0);assert.equal(z.clash,0);assert.equal(z.collisions,0);assert.match(z.text,/ZONING & SITE DATA/);assert.match(z.text,/Sample City/);assert.match(z.text,/0\.320 \*/);assert.match(z.text,/0\.40 max/);assert.match(z.text,/TBD/);assert.match(z.text,/not zoning area/);console.log('Actual sheet',z.k,z.w,z.h,z.text.slice(0,900));
  unchanged(zoneSource,await source(),'Zoning edit and viewport insertion modified model geometry');unchanged(zoneSpec,await sourceSpec(),'Zoning edit and insertion modified model spec');
  const printed=await ev('(()=>{document.querySelector("#axo-sheet-print-set").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1),h=f.srcdoc;f.onload=null;f.remove();return h})()');assert(printed.includes('ZONING &amp; SITE DATA')||printed.includes('ZONING & SITE DATA'));assert(printed.includes('0.320 *'));
  await ev('document.querySelector("#sheet-zoning-site").click();true');await until('!document.querySelector("#sheets [data-vp-art=site-zoning]")&&!document.querySelector("#sheet-zoning-site").checked');unchanged(zoneSource,await source(),'Zoning switch-off modified model geometry');unchanged(zoneSpec,await sourceSpec(),'Zoning switch-off modified model spec');
  await ev('document.querySelector("#sheets").close();true');await open();assert.equal(await ev('document.querySelector("#sheet-zoning-site").checked'),false);
  await ev('document.querySelector("#edit-zoning-site").click();true');await until('document.querySelector("#axo-zoning-site-editor[open]")');assert.equal(await ev('document.querySelector("#axo-zoning-site-editor [data-zoning-field=jurisdiction]").value'),'Sample City (test)');
  const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:printed});await until('document.querySelector("svg")');const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64'),file=path.join(temp,'site-zoning.pdf');fs.writeFileSync(file,pdf);const txt=spawnSync('pdftotext',['-raw',file,'-'],{encoding:'utf8'});assert.equal(txt.status,0);assert.match(txt.stdout,/ZONING & SITE DATA/);assert.match(txt.stdout,/0\.320/);assert.match(txt.stdout,/Sample City/);console.log('Zoning PDF bytes',pdf.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
