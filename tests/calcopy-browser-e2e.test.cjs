'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const findChrome=()=>['google-chrome','google-chrome-stable','chromium','chromium-browser']
 .map(bin=>spawnSync('which',[bin],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();

test('browser: retired automatic tracing is absent; CAD image references and drawing still work', {timeout:120000},async t=>{
 const chrome=findChrome();
 if(!chrome){t.skip('Chrome not installed on the test runner');return;}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad2d-browser-'));
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const pathname=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);
  const filename=path.resolve(root,'.'+pathname);
  if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(filename,(err,data)=>{
   if(err){res.writeHead(404).end();return;}
   const ext=path.extname(filename).toLowerCase();
   const types={'.html':'text/html','.js':'application/javascript','.json':'application/json',
    '.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
   res.setHeader('Content-Type',types[ext]||'application/octet-stream');
   res.end(data);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=process.env.CALCO_RETIRE_PUBLIC_URL||'http://127.0.0.1:'+server.address().port+'/';
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
  '--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
 let browserErrors='';browser.stderr.on('data',chunk=>{browserErrors+=chunk.toString().slice(-2000)});
 console.log('Browser binary: '+chrome);
 let ws=null;
 try{
  const portFile=path.join(temp,'DevToolsActivePort');
  for(let i=0;i<350&&!fs.existsSync(portFile)&&browser.exitCode===null;i++)await sleep(100);
  assert.ok(fs.existsSync(portFile),'headless Chrome started; exit='+browser.exitCode+'; stderr='+browserErrors.slice(-2400));
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0];
  const res=await fetch('http://127.0.0.1:'+port+'/json/new?'+encodeURIComponent('about:blank'),{method:'PUT'});
  assert.equal(res.ok,true,'Chrome DevTools target created');
  const target=await res.json();
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
  let nextId=0;
  const pending=new Map();
  ws.addEventListener('message',event=>{
   const msg=JSON.parse(String(event.data));
   if(!msg.id||!pending.has(msg.id))return;
   const entry=pending.get(msg.id);pending.delete(msg.id);clearTimeout(entry.timer);
   if(msg.error)entry.reject(new Error(JSON.stringify(msg.error)));
   else entry.resolve(msg.result);
  });
  const call=(method,params={})=>new Promise((resolve,reject)=>{
   const id=++nextId;
   const timer=setTimeout(()=>{pending.delete(id);reject(new Error('DevTools timeout: '+method))},8000);
   pending.set(id,{resolve,reject,timer});
   ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async expression=>{
   const response=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(response.exceptionDetails)throw Error('Browser JavaScript error: '+expression);
   return response.result.value;
  };
  await call('Runtime.enable');
  await call('Page.enable');
  await call('Page.bringToFront');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  // Attach CDP and configure viewport before loading the app, so startup failures are observable.
  const startupErrors=[];
  ws.addEventListener('message',event=>{const m=JSON.parse(String(event.data));if(m.method==='Runtime.exceptionThrown'&&startupErrors.length<12)startupErrors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'Unknown exception');});
  await call('Page.navigate',{url});
  const startupState=()=>evaluate("(()=>({ready:document.readyState,core:!!window.CAD2D_CORE,library:!!window.CAD2D_ARQ_LIBRARY,arq:!!window.CAD2D_ARQ_SOLVE_PREVIEW,calcopy:!!window.CAD2D_EXTENSIONS?.commands?.CALCOPY,canvas:!!document.getElementById('cadCanvas')}))()");
  let ready=false;
  for(let i=0;i<180;i++){
   ready=await evaluate("Boolean(window.CAD2D_CORE && window.CAD2D_APPLY_TRACE_PLAN && window.CAD2D_EXTENSIONS?.commands?.IMAGECALIBRATE && window.CAD2D_ARQ_LIBRARY && document.getElementById('cadCanvas'))");
   if(ready)break;
   await sleep(100);
  }
  assert.ok(ready,'CAD engine initialized'+(ready?'':' · '+JSON.stringify(await startupState())+' · '+startupErrors.join(' | ')));

  const legacy=['CALCO','CALCAR','CALCARPLANTA','TRACEPLAN','CALCOPY','TRACEPYTHON','CALCOPYCONTORNO','CALCOPYCONTOUR','CALCOIA','CALCARIA','CALCO-IA','TRACEAI','AITRACE','CALCOPRUEBA','TRACEPYTHONTEST'];
  // Check actual runtime registration, contextual controls, ribbon, suggestions and old macro execution.
  const retired=await evaluate(`(async()=>{const C=window.CAD2D_CORE,S=C.state,old=${JSON.stringify(legacy)},X=window.CAD2D_EXTENSIONS;
   const registered=old.filter(k=>typeof X.commands[k]==='function');
   const imports=['PDFIMPORT','IMAGECALIBRATE','IMAGEWIDTH','WCSCALE'].every(k=>typeof X.commands[k]==='function');
   const traceGlobals=['CAD2D_TRACE_PLAN','CAD2D_CALCO','CAD2D_CALCO_IA'].filter(k=>window[k]);
   const cv=document.createElement('canvas');cv.width=120;cv.height=80;const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,120,80);ctx.fillStyle='#000';ctx.fillRect(10,10,100,5);
   const blob=await new Promise(r=>cv.toBlob(r,'image/png'));await window.CAD2D_IMPORT_FILE(new File([blob],'reference.png',{type:'image/png'}));const im=S.entities.filter(e=>e.type==='image').at(-1);if(!im)throw Error('image missing');S.selected=[im.id];C.updateAll();C.zoomExtents();
   const imageBar=document.getElementById('cadImageControls'),imageActions=[...(imageBar?.querySelectorAll('[data-image-action]')||[])].map(n=>n.dataset.imageAction);
   const ribbon=[];for(const t of document.querySelectorAll('#tabs [data-tab]')){t.click();ribbon.push(document.querySelector('#ribbon').textContent);}document.querySelector('#tabs [data-tab="home"]').click();
   const before=JSON.stringify({entities:S.entities,layers:S.layers,blocks:S.blocks});
   const cmd=document.getElementById('command'),finder=document.getElementById('cadCommandSearch'),suggestions=[];
   for(const field of [cmd,finder]){field.value='CALCO';field.dispatchEvent(new Event('input',{bubbles:true}));const box=document.getElementById(field===cmd?'cadCmdSuggest':'cadCommandResults');suggestions.push(box?.textContent||'');field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));}
   const messages=[];for(const k of [...old,'._CALCOPY','-CALCOIA']){C.command(k);messages.push(!document.getElementById('calcopyContourBar')&&!document.getElementById('cadTracePlan')&&!document.querySelector('dialog[open]'));}
   const unchanged=before===JSON.stringify({entities:S.entities,layers:S.layers,blocks:S.blocks});
   const convert=document.querySelector('#cadConvertOpen')?.getAttribute('href'),mind=!!document.querySelector('a[href="/mind/"]');
   const route=window.CAD2D_ARQ_ROUTE?.('calcar planta')?.kind;
   C.command('LINE');const lineStarted=S.tool==='line';C.command('0,0');C.command('2,0');C.command('');const line=S.entities.some(e=>e.type==='line'&&e.a&&e.b&&Math.abs(e.a.x-e.b.x)>0);
   return {registered,traceGlobals,imports,imageActions,ribbon:ribbon.join(' '),suggestions,messages,unchanged,convert,mind,route,lineStarted,line,imageRetained:S.entities.some(e=>e.id===im.id&&e.type==='image')};
  })()`);
  assert.deepEqual(retired.registered,[]);assert.deepEqual(retired.traceGlobals,[]);
  assert.ok(retired.imports,'PDF and calibration remain registered');assert.ok(retired.imageActions.includes('move')&&retired.imageActions.includes('scale')&&!retired.imageActions.includes('calcopy'),'Manual image editing only');
  assert.doesNotMatch(retired.ribbon,/CALCOPY|CALCOIA|Calcar planta/i);
  assert.ok(retired.suggestions.every(t=>!/CALCO|TRACEPYTHON/i.test(t)));
  assert.ok(retired.messages.every(Boolean)&&retired.unchanged,'Old command names are inert and preserve the drawing');
  assert.equal(retired.route,'calco-retired');assert.equal(retired.convert,'/convert/');assert.ok(retired.mind);
  assert.ok(retired.lineStarted&&retired.line&&retired.imageRetained,'Ordinary LINE and image reference still work');
  console.log('Retirement verified: 15 aliases, two command finders, image toolbar, ribbon, reference import, native LINE, Convert and Mind links.');
 }finally{
  ws?.close();browser.kill('SIGKILL');await new Promise(resolve=>server.close(resolve));
  try{fs.rmSync(temp,{recursive:true,force:true,maxRetries:10,retryDelay:100})}catch(error){console.warn('Chrome test cleanup: '+error.message)}
 }
});
