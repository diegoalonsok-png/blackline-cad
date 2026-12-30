'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO editable ceramic and gas cooktops', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-hob-'));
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

  await ev('AXO.put({type:"blank",extra:[{o:"kitchen",x:0,y:0,z:0,p:{w:3,d:.63,sink:-.7,hob:.7,upper:false,hobType:"ceramic"}}]});true');
  await until('AXO.model.parts.filter(p=>p.hobVisual==="outer-mark").length===4');
  const q=process.env.AXO_HOB_EVIDENCE_DIR;if(q)fs.mkdirSync(q,{recursive:true});
  await ev('AXO.ed.see("model");true');await sleep(500);
  if(q)fs.writeFileSync(path.join(q,'ceramic-cooktop.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const old=await ev('JSON.stringify([AXO.spec.extra[0].x,AXO.spec.extra[0].y,AXO.spec.extra[0].p.sink,AXO.spec.extra[0].p.hob])');
  await ev('AXO.ed.choose([1]);AXO.ed.open("edit");true');
  await until('[...document.querySelectorAll("#edit select")].some(s=>[...s.options].some(o=>o.value==="gas"))');
  await ev('(()=>{const s=[...document.querySelectorAll("#edit select")].find(s=>[...s.options].some(o=>o.value==="gas"));s.value="gas";s.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await until('AXO.spec.extra[0].p.hobType==="gas"&&AXO.model.parts.filter(p=>p.hobVisual==="burner-cap").length===4');
  assert.equal(await ev('AXO.model.parts.filter(p=>p.hobVisual==="grate").length'),16);
  assert.equal(await ev('JSON.stringify([AXO.spec.extra[0].x,AXO.spec.extra[0].y,AXO.spec.extra[0].p.sink,AXO.spec.extra[0].p.hob])'),old);
  await ev('AXO.ed.see("model");true');await sleep(500);
  if(q)fs.writeFileSync(path.join(q,'gas-cooktop.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
  await ev('AXO.ed.run("undo");true');await until('AXO.spec.extra[0].p.hobType==="ceramic"');
  assert.deepEqual(errors,[]);
 }finally{ws?.close();browser.kill();server.close();await sleep(300);fs.rmSync(temp,{recursive:true,force:true})}
});
