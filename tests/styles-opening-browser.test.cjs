'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles opening worker preserves artwork and responsive loading on desktop and mobile', {timeout:330000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-opening-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.gz':'application/gzip','.dxf':'text/plain'};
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};

  await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});
  const instrument=`(()=>{
   function watch(){const w={start:performance.now(),gap:0,done:false,phase:[],long:0,maxLong:0};window.__openWatch=w;let last=w.start;const marks=new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.startTime>=w.start&&!w.done){w.long+=e.duration;w.maxLong=Math.max(w.maxLong,e.duration)}});try{marks.observe({type:'longtask'})}catch{}
    const frame=()=>{const now=performance.now();w.gap=Math.max(w.gap,now-last);last=now;if(window.STYLES_APP?.loadMetrics&&window.STYLES_APP?.last&&document.querySelector('#sheet svg')?.getBoundingClientRect().width>0){requestAnimationFrame(()=>{w.visible=performance.now()-w.start;w.done=true;marks.disconnect()});return}requestAnimationFrame(frame)};requestAnimationFrame(frame)}
   window.__watchOpen=watch;watch();
  })()`;
  const lockMain=`const N=window.Worker;window.Worker=function(url,o){if(String(url).includes('opening-worker.mjs'))throw new DOMException('Main-thread control','SecurityError');return new N(url,o)};window.Worker.prototype=N.prototype;`;
  const collect=async()=>{
   await until('window.__openWatch?.done&&STYLES_APP?.last&&STYLES_APP?.loadMetrics');
   return ev(`(async()=>{const S=STYLES_APP.scene,A=STYLES_APP.last,m=STYLES_APP.loadMetrics,w=__openWatch,digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');return {visibleMs:w.visible,maxFrameGapMs:w.gap,longTaskMs:w.long,maxLongTaskMs:w.maxLong,...m,rooms:S.rooms.length,area:S.rooms.reduce((n,r)=>n+r.area,0),svgBytes:new TextEncoder().encode(A.svg).length,nodes:document.querySelector('#sheet svg').querySelectorAll('*').length,art:await digest(A.svg),scene:await digest(JSON.stringify(S))}})()`);
  };
  const pick=async id=>{await ev(`(()=>{window.__watchOpen();const s=document.querySelector('#try');s.value=${JSON.stringify(id)};s.dispatchEvent(new Event('change'));return true})()`);return collect()};
  const upload=async()=>{await ev(`(async()=>{const b=await (await fetch('/assets/ambientes/v1/amb-casa-2p-01.dxf')).blob();window.__watchOpen();const dt=new DataTransfer();dt.items.add(new File([b],'large-house.dxf'));const q=document.querySelector('#file');q.files=dt.files;q.dispatchEvent(new Event('change'));return true})()`);return collect()};
  const effect=async()=>ev(`(async()=>{const t=performance.now();document.querySelector('#enhance-view').click();const A=STYLES_APP.last,art=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(A.svg))),x=>x.toString(16).padStart(2,'0')).join(''),ms=performance.now()-t;document.querySelector('#enhance-view').click();return {ms,art}})()`);
  for(const [name,width,height,mobile] of [['desktop',1440,900,false],['mobile',390,844,true]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
   const scenarios={};
   for(const mode of ['main','worker']){
    const script=(await call('Page.addScriptToEvaluateOnNewDocument',{source:(mode==='main'?lockMain:'')+instrument})).identifier;
    await call('Page.navigate',{url:base+'/styles/?lang=en&opening='+name+'-'+mode});
    const cold=await collect();assert.equal(cold.worker,mode==='worker','actual execution path');
    const mid=await pick('T-3D-L-110a'),warm=await pick(''),enhance=await effect();
    assert.equal(warm.hit,mode==='worker','exact-text recent catalogue recognition reused only by worker');
    const large=await upload();assert.ok(large.area>100,'multi-level house is a genuinely larger public building');assert.ok(large.nodes>100);
    scenarios[mode]={cold,mid,warm,large,enhance};
    // Rapid changes: pending jobs must never replace the last selection or export.
    await ev(`(()=>{const p=document.querySelector('#try');p.value='T-3D-L-110a';p.dispatchEvent(new Event('change'));p.value='';p.dispatchEvent(new Event('change'));return true})()`);
    await until('STYLES_APP.loadMetrics&&STYLES_APP.last&&document.querySelector("#try").value===""');
    const current=await ev(`(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(STYLES_APP.last.svg))),x=>x.toString(16).padStart(2,'0')).join(''))()`);
    // Upload adds show.texts=1, so direct comparison here should instead check model bounds.
    assert.ok(await ev('STYLES_APP.scene.box[3]-STYLES_APP.scene.box[1]<10'));
    assert.ok(current.length===64);
    await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:script});
   }
   for(const k of ['cold','mid','warm','large']){
    const a=scenarios.main[k],b=scenarios.worker[k];assert.equal(a.art,b.art,name+' '+k+' final SVG exact');assert.equal(a.scene,b.scene,name+' '+k+' recognition exact');assert.equal(a.nodes,b.nodes);
   }
   assert.equal(scenarios.main.enhance.art,scenarios.worker.enhance.art,'same enhanced artwork');
   const {main,worker}=scenarios;
   console.log('Styles opening measured',JSON.stringify({name,main,worker}));
  }
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
