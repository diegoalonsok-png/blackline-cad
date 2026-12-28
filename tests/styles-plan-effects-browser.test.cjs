'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles plan effects toggle independently of palette and master shadows', {timeout:180000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-plan-effects-'));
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
  await until('document.querySelector("#sheet svg")&&window.STYLES_APP?.scene?.wins?.length>0');
  const choose=name=>ev('Array.from(document.querySelectorAll("#styles button")).find(x=>x.textContent.trim()==='+JSON.stringify(name)+').click();true');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const check=id=>ev('document.querySelector("#'+id+'").checked');
  const has=attr=>ev('!!document.querySelector("#sheet ['+attr+']")');
  const top='styles-topographic-shadow',warm='styles-warm-light';
  await choose('Topografía');assert.equal(await check(top),true);assert.equal(await check(warm),false);assert.equal(await has('data-topographic-contours'),true);
  await choose('Luz cálida');assert.equal(await check(top),false);assert.equal(await check(warm),true);assert.equal(await has('data-plan-warm-light'),true);
  await choose('Grafito');assert.equal(await check(top),false);assert.equal(await check(warm),false);
  const palette=await ev('Array.from(document.querySelectorAll("#colors input")).map(i=>i.value)');
  await click(top);assert.equal(await has('data-topographic-contours'),true);assert.equal(await has('data-plan-long-shadow'),true);assert.equal(await has('data-plan-warm-light'),false);
  await click(warm);assert.equal(await has('data-plan-warm-light'),true);assert.deepEqual(await ev('Array.from(document.querySelectorAll("#colors input")).map(i=>i.value)'),palette);
  await ev('Array.from(document.querySelectorAll("#show label")).find(x=>x.textContent.trim()==="Sombras").querySelector("input").click();true');
  assert.equal(await has('data-plan-long-shadow'),false);assert.equal(await has('data-topographic-contours'),true);assert.equal(await has('data-plan-warm-light'),true);
  await click(warm);assert.equal(await has('data-plan-warm-light'),false);assert.equal(await has('data-topographic-contours'),true);
  await choose('Verde salvia');assert.equal(await check(top),true);assert.equal(await check(warm),false);assert.equal(await has('data-topographic-contours'),true);
  await choose('Blanco y negro');assert.equal(await ev('document.querySelector("#styles-topographic-shadow").disabled&&document.querySelector("#styles-warm-light").disabled'),true);assert.equal(await has('data-topographic-contours'),false);assert.equal(await has('data-plan-warm-light'),false);
  await choose('Grafito');assert.equal(await check(top),true);await click(top);assert.equal(await has('data-topographic-contours'),false);
  assert.deepEqual(errors.filter(s=>/styles\/app\.mjs|styles\/engine\.mjs/i.test(s)),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
