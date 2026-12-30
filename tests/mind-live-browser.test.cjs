'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Mind current facts and explicit Search follow-up with source and failure', {timeout:120000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
 let weatherCalls=0,searchBody=null,overviewBody=null;
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');if(u.pathname==='/mind/current-weather'){weatherCalls++;res.setHeader('Content-Type','application/json');if(weatherCalls===3){res.statusCode=503;return res.end(JSON.stringify({error:'observation-unavailable'}))}return res.end(JSON.stringify({station:'SABE',temperatureC:weatherCalls===1?26:19,observedAt:new Date(Date.now()-30000).toISOString(),source:'https://aviationweather.gov/data/metar/?ids=SABE&decoded=yes'}))}if(u.pathname==='/search/api'&&req.method==='POST'){let s='';req.on('data',c=>s+=c);req.on('end',()=>{searchBody=JSON.parse(s);res.setHeader('Content-Type','application/json');res.end(JSON.stringify(/presidente|asumió/i.test(searchBody.q)?{scope:'web',results:[{kind:'web',url:'https://example.org/a',title:'Archivo de prueba',content:'El personaje ficticio de esta prueba asumió el 10 de abril de 2020.'},{kind:'web',url:'https://example.com/b',title:'Segunda referencia de prueba',content:'El mandato ficticio de la prueba comenzó el 10 de abril de 2020.'}]}:{results:[{url:'https://example.org/barolo',title:'Palacio Barolo',content:'Retrieved test snippet'}]}))});return}if(u.pathname==='/search/overview'&&req.method==='POST'){let s='';req.on('data',c=>s+=c);req.on('end',()=>{overviewBody=JSON.parse(s);res.setHeader('Content-Type','application/json');res.end(JSON.stringify({parts:[[{text:'Según el archivo ficticio, el mandato comenzó el 10 de abril de 2020.',ids:[1,2]}]]}))});return}const p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm','.bin':'application/octet-stream'};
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
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' ')+' state='+JSON.stringify(await ev('({ready:document.readyState,handler:typeof document.querySelector("#form")?.onsubmit,input:document.querySelector("#q")?.value,button:document.querySelector("#go")?.disabled,busy:document.body.classList.contains("busy"),answers:document.querySelectorAll("#talk .it").length,talk:document.querySelector("#talk")?.innerText.slice(-1200),url:location.href})').catch(e=>String(e))))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})};

  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await call('Page.navigate',{url:base+'/mind/?lang=es'});await until('document.querySelector("#q")&&typeof document.querySelector("#form")?.onsubmit==="function"&&typeof document.querySelector("#q")?.oninput==="function"&&!document.querySelector("#go")?.disabled');
  const send=async q=>{const before=await ev('document.querySelectorAll("#talk .it").length');await ev('(()=>{const e=document.querySelector("#q");e.value='+JSON.stringify(q)+';e.dispatchEvent(new Event("input",{bubbles:true}));document.querySelector("#go").click();return true})()');await until('!document.body.classList.contains("busy")&&document.querySelectorAll("#talk .it").length>'+before);return ev('Array.from(document.querySelectorAll("#talk .it")).at(-1).innerText')};
  const q='Que hora es en bs as y que temperatura es',first=await send(q);assert.match(first,/En Buenos Aires son las \d\d:\d\d/);assert.match(first,/26 °C/);assert.match(first,/Aeroparque/);assert.ok(await ev('Array.from(document.querySelectorAll("#talk a")).some(a=>a.href.includes("aviationweather.gov"))'));assert.equal(weatherCalls,1);
  const second=await send('y si te fijas en internet');assert.match(second,/19 °C/);assert.equal(weatherCalls,2);
  const fail=await send(q);assert.match(fail,/No pude verificar una temperatura reciente/);assert.doesNotMatch(fail,/26 °C|19 °C/);assert.equal(weatherCalls,3);
  const ambiguous=await send('Que hora es en Córdoba');assert.match(ambiguous,/Qué ciudad|qué ciudad/);assert.equal(weatherCalls,3);
  const generic=await send('Busca en internet el Palacio Barolo');assert.match(generic,/Resultados de Blackline Search/);assert.match(generic,/Retrieved test snippet/);assert.deepEqual(searchBody,{q:'el Palacio Barolo',lang:'es',category:'general',research:true});
  const currentQ='Quién es el presidente actual de Argentina',current=await send(currentQ);assert.match(current,/mandato comenzó el 10 de abril de 2020/);assert.match(current,/Síntesis de fragmentos/);assert.equal(overviewBody.purpose,'mind-web');assert.equal(overviewBody.sources.length,2);
  const followReply=await send('y cuándo asumió');assert.match(followReply,/mandato comenzó el 10 de abril de 2020/);assert.equal(searchBody.q,currentQ+' — y cuándo asumió');
  const previousSearch=JSON.stringify(searchBody);const privateReply=await send('Busca en internet mi correo fake@example.org');assert.match(privateReply,/datos personales/);assert.equal(JSON.stringify(searchBody),previousSearch);
  assert.ok(await ev('Array.from(document.querySelectorAll("#talk a")).some(a=>a.href.includes("example.org/a"))'));
  console.log('Actual Mind browser route: current time, 2 mocked varying observations, missing observation, ambiguous city and Search citations');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
