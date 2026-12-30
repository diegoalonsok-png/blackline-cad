'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: CAD2D3D and AXO automation entry and actual script downloads', {timeout:240000},async t=>{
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
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
  const click=async id=>{const q=await ev('(()=>{const e=document.querySelector('+JSON.stringify(id)+');if(!e||e.disabled)return null;e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,hit:e===document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)||e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}})()');assert.ok(q?.hit,id+' hit '+JSON.stringify(q));await call('Input.dispatchMouseEvent',{type:'mousePressed',x:q.x,y:q.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:q.x,y:q.y,button:'left',clickCount:1})};
  const set=async(id,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(id)+');e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const downloaded=async name=>{const f=path.join(temp,name);for(let i=0;i<100&&!fs.existsSync(f);i++)await sleep(100);assert.ok(fs.existsSync(f),name+' download');return fs.readFileSync(f,'utf8')};
  await call('Page.navigate',{url:base+'/?mode=workspace'});await until('document.querySelector("#cad-bim-automation")');
  await click('#cad-bim-automation');await until('document.querySelector("#cad-automation-dialog")?.open');
  await set('#cad-auto-prompt','Create layers for water');await click('#cad-auto-infer');await set('#cad-auto-rows','WATER,5,0.35');await click('#cad-auto-generate');
  let code=await ev('document.querySelector("#cad-auto-code").value');assert.match(code,/\("WATER" 5 35\)/);code+='\n; user edits are preserved\n';await set('#cad-auto-code',code);await click('#cad-auto-download');assert.equal(await downloaded('blackline-layers.lsp'),code);
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('AXO?.ready&&document.querySelector("#cad-bim-automation")');const prior=await ev('JSON.stringify(AXO.spec)');
  await click('#cad-bim-automation');await until('document.querySelector("#cad-automation-dialog")?.open');assert.match(await ev('document.querySelector("#cad-automation-title").textContent'),/Automatización/);
  await set('#cad-auto-target','python');await set('#cad-auto-prompt','Etiquetar diámetros');await click('#cad-auto-infer');await click('#cad-auto-generate');code=await ev('document.querySelector("#cad-auto-code").value');assert.match(code,/RBS_PIPE_DIAMETER_PARAM/);await click('#cad-auto-download');assert.equal(await downloaded('blackline-diameters.py'),code);assert.equal(await ev('JSON.stringify(AXO.spec)'),prior);
  console.log('Actual automation entry and file downloads: CAD editable .lsp, AXO Spanish Dynamo .py; source unchanged.');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
