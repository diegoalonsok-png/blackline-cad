'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Mind isolates addressed transfers and blocks wrong-chat DXF and document exports', {timeout:240000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  fs.mkdirSync(path.join(temp,'downloads'),{recursive:true});await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:path.join(temp,'downloads')});
  await call('Page.navigate',{url:base+'/mind/?lang=en&seed=1'});await until('document.querySelector("#q")&&document.querySelector("#new")?.onclick');
  await ev(`(async()=>{const c=await caches.open('blackline-paso'),source=await fetch('/assets/ambientes/v1/amb-casa-2p-01.dxf');await c.put('/axo/paso/first123',source);await c.put('/axo/paso/second456',new Response('Pending second file',{headers:{'x-name':'second.txt','Content-Type':'text/plain'}}));localStorage.setItem('blackline-mind-chats',JSON.stringify([{id:'archived-b',title:'Archived B',msgs:[{q:'Prior plan',text:'Archived drawing B',plans:[{code:'mine',name:'B only',scales:[100]}]},{q:'Prior report',text:'Archived report B',kind:'docx',doc:{title:'Report B',sections:[{heading:'',text:['Archive'],points:[]}],plans:[{code:'mine',name:'B only',scales:[100]}]}}]}]));return true})()`);
  await call('Page.navigate',{url:base+'/mind/?lang=en&first=1#plan=first123'});await until('location.hash===""&&document.querySelector("#shot")?.textContent.includes("CAD drawing.dxf")');
  const cache=()=>ev(`(async()=>{const c=await caches.open('blackline-paso');return [!!await c.match('/axo/paso/first123'),!!await c.match('/axo/paso/second456')]})()`);
  assert.deepEqual(await cache(),[false,true],'consuming first transfer preserves second');
  await ev(`[...document.querySelectorAll('#shot button')].find(x=>x.textContent==='Change the style').click()`);
  await until('document.querySelector("#talk .plate img")&&document.querySelector("#go")?.textContent==="↑"');
  const a=await ev('document.querySelector("#title").textContent');assert.ok(a);
  // Select the persisted other chat while the former chat's drawing remains in memory.
  await ev(`[...document.querySelectorAll('#chats button')].find(x=>x.textContent==='Archived B').click()`);
  await until('document.querySelector("#talk .paper")?.textContent.includes("Reattach")');
  assert.equal(await ev('document.querySelectorAll("#talk .plate .paper img").length'),0,'other chat must not visually show prior drawing');
  await ev(`[...document.querySelectorAll('#talk .plate button')].find(x=>x.textContent==='DXF').click()`);
  await until('[...document.querySelectorAll("#talk .plate button")].some(x=>x.textContent.includes("Reattach"))');
  await ev(`[...document.querySelectorAll('#talk button')].find(x=>x.textContent==='Download Word').click()`);
  await until('[...document.querySelectorAll("#talk button")].some(x=>x.textContent.includes("before exporting its plan"))');
  assert.deepEqual(fs.readdirSync(path.join(temp,'downloads')),[],'neither wrong drawing nor document may download');
  await ev(`[...document.querySelectorAll('#chats button')].find(x=>x.textContent===${JSON.stringify(a)}).click()`);
  await until('document.querySelector("#talk .plate img")');
  await ev(`[...document.querySelectorAll('#talk .plate button')].find(x=>x.textContent==='DXF').click()`);
  let name;for(let i=0;i<100;i++){name=fs.readdirSync(path.join(temp,'downloads')).find(x=>x.endsWith('.dxf'));if(name)break;await sleep(100)}assert.ok(name,'right chat retains valid DXF export');const bytes=fs.readFileSync(path.join(temp,'downloads',name));assert.ok(bytes.length>1000&&bytes.toString().includes('ENTITIES'));
  await call('Page.navigate',{url:base+'/mind/?lang=en&second=1#file=second456'});await until('location.hash===""&&document.querySelector("#shot")?.textContent.includes("second.txt")');assert.deepEqual(await cache(),[false,false]);
  console.log('Mind two addressed transfers; archived chat blocked; active chat DXF',bytes.length,'bytes');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
