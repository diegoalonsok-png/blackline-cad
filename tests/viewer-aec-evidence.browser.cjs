'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Viewer actual native DWG AEC recovery and explicit partial approval', {timeout:240000},async t=>{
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

 if(!process.env.BLACKLINE_AEC_FIXTURES){t.skip('native generated fixture is tested in dedicated workflow');return}
 await call('Page.navigate',{url:base+'/viewer/?lang=en'});await until('window.BLACKLINE_VIEWER?.load');
 const load=async(name,answer)=>{const raw=fs.readFileSync(path.join(process.env.BLACKLINE_AEC_FIXTURES,name+'.dwg')).toString('base64');return ev('(async()=>{window.prompts=[];window.confirm=q=>{prompts.push(q);return '+answer+'};await BLACKLINE_VIEWER.load(new File([Uint8Array.from(atob('+JSON.stringify(raw)+'),c=>c.charCodeAt(0))],"'+name+'.dwg",{type:"application/acad"}));return {n:BLACKLINE_VIEWER.parsed?.entities?.length||0,status:document.querySelector("#load-status").textContent,warning:document.querySelector("#warnings").textContent,prompts}})()')};
 for(const name of ['cached-wall','cached-door','cached-window']){const q=await load(name,false);console.log(name,q);assert.ok(q.n>1);assert.equal(q.prompts.length,0);assert.match(q.status,/Auxiliary AEC data omitted/i)}
 let q=await load('uncached-wall',false);assert.equal(q.n,0);assert.ok(q.prompts.length>0);
 q=await load('uncached-wall',true);console.log('approved',q);assert.equal(q.n,1);assert.match(q.status,/Incomplete DWG/i);assert.ok(q.prompts.length>0);
 const check=await ev('(()=>{const V=BLACKLINE_VIEWER;document.querySelector("#units").value="4";document.querySelector("#units").dispatchEvent(new Event("change"));document.querySelector("#paper").value="A4";document.querySelector("#paper").dispatchEvent(new Event("change"));document.querySelector("#scale").value="1";document.querySelector("#scale").dispatchEvent(new Event("change"));document.querySelector("#mono").click();const before=document.querySelector("#sheet [data-entity] [stroke]")?.getAttribute("stroke"),overflow=V.sheet.reason,disabled=document.querySelector("#print-pdf").disabled;document.querySelector("#viewer-sets button").click();const after=document.querySelector("#sheet [data-entity] [stroke]")?.getAttribute("stroke");const guide=document.querySelector("#print-fit-guidance"),apply=document.querySelector("#print-fit-apply"),message=document.querySelector("#print-fit-message");return {before,after,overflow,disabled,guide:!guide.hidden&&guide.getBoundingClientRect().height>0,message:message.textContent,suggestion:apply.textContent,unchangedScale:document.querySelector("#scale").value,mono:document.querySelector("#mono").checked,gray:document.querySelector("#gray").checked,source:V.parsed.entities.length}})()');
 console.log('AEC partial colour and physical sheet fit',check);assert.equal(check.overflow,'overflow');assert.equal(check.disabled,true);assert.notEqual(check.before,check.after);assert.equal(check.guide,true);assert.match(check.message,/does not fit.*source incomplete/i);assert.match(check.suggestion,/Use A[0-4] · 1:/);assert.equal(check.unchangedScale,'1');assert.equal(check.mono,false);assert.equal(check.gray,false);assert.equal(check.source,1);
 const suggestionPoint=await ev('(()=>{const b=document.querySelector("#print-fit-apply"),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(b.hidden||document.elementFromPoint(x,y)!==b)throw Error("Suggestion not reachable");return {x,y}})()');
 await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...suggestionPoint});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...suggestionPoint});
 const suggested=await ev('(()=>{const V=BLACKLINE_VIEWER;return {fit:V.sheet.fit,canPrint:!document.querySelector("#print-pdf").disabled,source:V.parsed.entities.length,scale:document.querySelector("#scale").value,warning:!!document.querySelector("#sheet [data-partial-source]")}})()');
 assert.equal(suggested.fit,true);assert.equal(suggested.canPrint,true);assert.equal(suggested.source,1);assert.notEqual(suggested.scale,'1');assert.equal(suggested.warning,true);
 const fit50=await ev('(()=>{document.querySelector("#scale").value="50";document.querySelector("#scale").dispatchEvent(new Event("change"));return BLACKLINE_VIEWER.sheet.fit})()');assert.equal(fit50,true);
 const markup=await ev('(()=>{document.querySelector("#print-pdf").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);if(!f)throw Error("Print frame missing");f.onload=null;return f.srcdoc})()');assert.match(markup,/<svg/);assert.match(markup,/RECOVERED GEOMETRY · SOURCE INCOMPLETE/);
 await call('Page.navigate',{url:'about:blank'});const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:markup});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.equal(Buffer.from(pdf.data,'base64').subarray(0,4).toString(),'%PDF');console.log('AEC accepted partial PDF bytes',Buffer.from(pdf.data,'base64').length);
 await call('Page.navigate',{url:base+'/viewer/?lang=en'});await until('window.BLACKLINE_VIEWER?.load');
 q=await load('all-omitted',true);assert.equal(q.n,0);assert.match(q.status,/EXPORTTOAUTOCAD/i);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
