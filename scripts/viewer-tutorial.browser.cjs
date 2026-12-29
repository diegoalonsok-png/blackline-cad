'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const lang=process.argv[2];assert.ok(['en','es'].includes(lang));const output=path.resolve(process.argv[3]||'.');fs.mkdirSync(output,{recursive:true});
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0)throw Error('Chrome unavailable');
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
  const handle=e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)};ws.addEventListener('message',handle);
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1008,height:672,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1008,height:672,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/viewer/?lang='+lang});await until('window.BLACKLINE_VIEWER&&document.querySelector("#drawing-file")');
  const click=id=>ev('document.querySelector("#'+id+'").click();true'),set=(id,value)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');

  const frameDir=path.join(temp,'frames');fs.mkdirSync(frameDir);let n=0;const fps=6,chapters=[];
  const frame=async()=>{const shot=await call('Page.captureScreenshot',{format:'jpeg',quality:85});fs.writeFileSync(path.join(frameDir,String(n++).padStart(5,'0')+'.jpg'),Buffer.from(shot.data,'base64'))};
  // Capture actual rendered UI frames, including its genuine scrolling and changes.
  const hold=async(seconds)=>{for(let i=0;i<Math.round(seconds*fps);i++)await frame()};
  const chapter=label=>chapters.push({label,start:n/fps});
  const show=async selector=>{await ev('document.querySelector('+JSON.stringify(selector)+').scrollIntoView({behavior:"smooth",block:"center"});true');await hold(1)};
  const press=async id=>{await show('#'+id);const q=await ev('(()=>{const r=document.querySelector("#'+id+'").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:q.x,y:q.y});await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:q.x,y:q.y});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:q.x,y:q.y});await hold(.5)};
  const pick=async(layer,type,world)=>{const q=await ev('(()=>{const s=BLACKLINE_VIEWER.sheet,v=s.T('+JSON.stringify(world)+'),g=document.querySelector("#sheet svg"),t=new DOMPoint(v.x,v.y).matrixTransform(g.getScreenCTM());return {x:t.x,y:t.y}})()');await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:q.x,y:q.y});await call('Input.dispatchMouseEvent',{type:'mousePressed',x:q.x,y:q.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:q.x,y:q.y,button:'left',clickCount:1});await until('BLACKLINE_VIEWER.parsed.entities.some(e=>e.id===BLACKLINE_VIEWER.selected&&e.layer==='+JSON.stringify(layer)+'&&e.type==='+JSON.stringify(type)+')');await hold(.7)};
  const source=fs.readFileSync(path.join(root,'viewer/example.dxf'),'utf8');
  chapter('Open DWG');await hold(1.5);
  const dwg=await ev('(async()=>{const bytes=new TextEncoder().encode('+JSON.stringify(source)+').buffer,w=new Worker("/cad-dwg-local-worker.js?v=20261123-wasm-v4",{type:"module"});const d=await new Promise((ok,no)=>{const tm=setTimeout(()=>{w.terminate();no(Error("DWG timeout"))},90000);w.onmessage=e=>{clearTimeout(tm);w.terminate();e.data.error?no(Error(e.data.error)):ok(e.data.output)};w.onerror=e=>{clearTimeout(tm);no(Error(e.message))};w.postMessage({bytes,direction:"dxf-dwg"},[bytes])});const head=new TextDecoder().decode(new Uint8Array(d,0,6)),dt=new DataTransfer();dt.items.add(new File([d],'+JSON.stringify(lang==='es'?'vivienda-ejemplo.dwg':'example-home.dwg')+',{type:"application/acad"}));const input=document.querySelector("#drawing-file");input.files=dt.files;input.dispatchEvent(new Event("change",{bubbles:true}));return {head,bytes:d.byteLength}})()');assert.match(dwg.head,/^AC10/);await until('BLACKLINE_VIEWER.parsed&&BLACKLINE_VIEWER.source.endsWith(".dwg")');
  assert.ok((await ev('BLACKLINE_VIEWER.parsed.entities.length'))>12);await hold(1.6);await click('theme');assert.equal(await ev('document.documentElement.dataset.theme'),'dark');await hold(1.5);await click('theme');assert.equal(await ev('document.documentElement.dataset.theme'),'light');await hold(.8);
  chapter('Set units and scale');await show('#units');if(!await ev('BLACKLINE_VIEWER.unitCode'))await set('units',6);await hold(.8);await show('#scale');await set('paper','A3');await set('orientation','land');await set('scale',50);await click('fit');await until('!document.querySelector("#print-pdf").disabled');await hold(1.6);
  chapter('Dimensions, area and automatic text');await click('zoom-in');await hold(.35);await click('zoom-in');await ev('(()=>{const host=document.querySelector("#paper-scroll"),s=BLACKLINE_VIEWER.sheet,g=document.querySelector("#sheet svg"),q=s.T({x:5,y:3}),p=new DOMPoint(q.x,q.y).matrixTransform(g.getScreenCTM()),r=host.getBoundingClientRect();host.scrollTo({left:host.scrollLeft+p.x-r.left-r.width/2,top:host.scrollTop+p.y-r.top-r.height/2,behavior:"smooth"});return true})()');await hold(1);await show('#overall');await press('overall');await until('BLACKLINE_VIEWER.overlays.some(o=>o.type==="overall")');await hold(1);
  await pick('MUROS','polyline',{x:5,y:0});await press('area');await until('BLACKLINE_VIEWER.overlays.some(o=>o.type==="area"&&Math.abs(o.area-60)<.01)');await hold(1);
  await pick('ABERTURAS','line',{x:5.45,y:2});await press('auto-text');await until('BLACKLINE_VIEWER.overlays.some(o=>o.type==="dimension"&&o.prefix==="ABERTURAS")');await hold(1.5);
  chapter('Complete title block');await show('[data-field=project]');
  for(const [k,v] of Object.entries({project:lang==='es'?'Vivienda de ejemplo':'Example dwelling',location:'Buenos Aires',author:lang==='es'?'Profesional de muestra':'Sample designer',title:lang==='es'?'Planta arquitectónica':'Architectural plan',number:'V-01'})){const expr='(()=>{const x=document.querySelector("[data-field='+k+']");x.scrollIntoView({block:"center"});x.focus();x.value='+JSON.stringify(v)+';x.dispatchEvent(new Event("input",{bubbles:true}));return true})()';await ev(expr);await hold(.65)}
  await ev('document.querySelector("[data-field=number]").blur();true');await click('fit');await hold(1.6);
  const snapshot=await call('Page.captureScreenshot',{format:'png'});const poster=path.join(temp,'poster.png');fs.writeFileSync(poster,Buffer.from(snapshot.data,'base64'));
  chapter('Print PDF');await hold(.5);
  const print=await ev('(()=>{document.querySelector("#print-pdf").click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);return f?.srcdoc||""})()');assert.match(print,/420mm 297mm/);assert.match(print,/V-01/);assert.match(print,/1:50/);
  const blank=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:print});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});const bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');fs.writeFileSync(path.join(output,'viewer-'+lang+'.pdf'),bytes);
  // The exact browser print artwork (not a mock). Fit its screen viewport without changing the printed physical scale.
  await ev('(()=>{const s=document.querySelector("svg");if(s){s.style.width="auto";s.style.height="calc(100vh - 8px)";s.style.maxWidth="100%"}document.body.style.margin="0";document.body.style.display="grid";document.body.style.placeItems="center";return true})()');await hold(3);
  const run=(args)=>{const q=spawnSync('ffmpeg',args,{encoding:'utf8'});if(q.status!==0)throw Error(q.stderr||'FFmpeg failed')};const out=path.join(output,'viewer-'+lang);
  run(['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i',path.join(frameDir,'%05d.jpg'),'-c:v','libx264','-preset','medium','-crf','26','-pix_fmt','yuv420p','-movflags','+faststart','-an',out+'.mp4']);
  run(['-hide_banner','-loglevel','error','-y','-i',poster,'-c:v','libwebp','-quality','80',out+'.webp']);
  fs.writeFileSync(out+'-chapters.json',JSON.stringify({fps,frames:n,duration:n/fps,chapters,source:dwg,scale:'1:50',page:'A3'},null,2));console.log(JSON.stringify({lang,frames:n,duration:n/fps,chapters,pdfBytes:bytes.length}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
})().catch(e=>{console.error(e);process.exitCode=1});
