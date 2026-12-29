'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: viewer desktop, tablet and phone paper settings and editable cream PDF note', {timeout:210000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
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
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/viewer/?lang=es'});await until('window.BLACKLINE_VIEWER&&document.documentElement.lang==="es"');
  const click=async selector=>{const p=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.scrollIntoView({block:"center",inline:"nearest"});const r=e.getBoundingClientRect();for(const v of [.5,.25,.75])for(const u of [.5,.25,.75]){const x=r.left+r.width*u,y=r.top+r.height*v;if(document.elementFromPoint(x,y)===e||e.contains(document.elementFromPoint(x,y)))return{x,y}}return {miss:true,rect:[r.x,r.y,r.width,r.height],hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML?.slice(0,160)}})()');assert.ok(!p.miss,'Visible control '+selector+JSON.stringify(p));await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',buttons:1,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',buttons:0,clickCount:1})};
  const set=(id,value)=>ev('(()=>{const x=document.getElementById('+JSON.stringify(id)+');x.value='+JSON.stringify(value)+';x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const screenshot=async name=>{if(process.env.BLACKLINE_VIEWER_EVIDENCE){const p=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(process.env.BLACKLINE_VIEWER_EVIDENCE,name+'.png'),Buffer.from(p.data,'base64'))}};
  const layout=()=>ev('(()=>{const p=document.querySelector(".paper-area").getBoundingClientRect(),a=document.querySelector("#panel"),z=document.querySelector(".zoom-tools").getBoundingClientRect(),r=a.getBoundingClientRect();return {w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollWidth,bodyScroll:document.body.scrollHeight,paper:[p.left,p.top,p.right,p.bottom,p.height],aside:[r.left,r.right,getComputedStyle(a).display],zoom:[z.left,z.right,z.bottom],inert:document.querySelector(".workspace").inert}})()');
  assert.equal(await ev('document.documentElement.dataset.theme'),'dark');assert.equal(await ev('document.documentElement.dataset.paper'),'white');
  await click('#quick-example');await until('BLACKLINE_VIEWER.source==="blackline-viewer-example.dxf"&&BLACKLINE_VIEWER.sheet?.fit');
  const before=await ev('JSON.stringify(BLACKLINE_VIEWER.parsed)'),scale=await ev('BLACKLINE_VIEWER.sheet.k');
  assert.equal(scale,20);assert.equal(await ev('document.querySelector("#sheet svg>rect").getAttribute("fill")'),'#fff');
  let z=await layout();assert.equal(z.aside[2],'block');assert.ok(z.aside[1]<=z.paper[0]+1&&z.paper[4]>300&&z.scroll<=z.w&&z.bodyScroll<=z.h+1);
  await click('#paper-preview');assert.equal(await ev('document.documentElement.dataset.paper'),'dark');assert.equal(await ev('document.querySelector("#sheet svg>rect").getAttribute("fill")'),'#111315');await click('#theme');assert.equal(await ev('document.documentElement.dataset.theme'),'light');assert.equal(await ev('document.documentElement.dataset.paper'),'dark');await click('#paper-preview');assert.equal(await ev('document.documentElement.dataset.paper'),'white');await click('#theme');assert.equal(await ev('document.documentElement.dataset.theme'),'dark');assert.equal(await ev('document.documentElement.dataset.paper'),'white');
  await click('[data-paper="A2"]');assert.equal(await ev('document.querySelector("#paper").value'),'A2');assert.equal(await ev('BLACKLINE_VIEWER.sheet.k'),scale);await click('[data-paper="A3"]');
  await set('margins','15');assert.equal(await ev('BLACKLINE_VIEWER.sheet.room.x'),19);assert.equal(await ev('BLACKLINE_VIEWER.sheet.k'),scale);
  await click('#gray');assert.equal(await ev('document.querySelector("#gray").checked'),true);const color=await ev('document.querySelector("#sheet [data-source-segment]").getAttribute("stroke")');assert.match(color,/^#[0-9a-f]{6}$/i);assert.equal(color.slice(1,3),color.slice(3,5));assert.equal(color.slice(3,5),color.slice(5,7));
  await click('#mono');assert.equal(await ev('document.querySelector("#gray").checked'),false);assert.equal(await ev('document.querySelector("#sheet [data-source-segment]").getAttribute("stroke")'),'#202326');await click('#original-linework');
  await click('#overall');const measures=await ev('BLACKLINE_VIEWER.overlays.length');assert.ok(measures>0);
  await click('#sticky-quick');await set('sticky-text','Revisar nivelación de acceso.\nEntregar planta y dos cortes. <obra> & revisión.');await click('#sticky-add');await until('BLACKLINE_VIEWER.paperNotes.length===1&&document.querySelector("#sheet [data-paper-note]")');
  const first=await ev('BLACKLINE_VIEWER.paperNotes[0]'),selected=await ev('BLACKLINE_VIEWER.selected');assert.ok(await ev('document.querySelector("#sheet [data-paper-note] rect").getAttribute("fill")==="#fff2ce"'));assert.equal(await ev('BLACKLINE_VIEWER.sheet.k'),scale);
  const p=await ev('(()=>{const r=document.querySelector("#sheet [data-paper-note] rect").getBoundingClientRect(),s=document.querySelector("#sheet svg").getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.5;return{x,y,dx:x>s.x+s.width/2?-24:24,dy:y>s.y+s.height/2?-20:20}})()');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',buttons:1,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x+p.dx,y:p.y+p.dy,button:'left',buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x+p.dx,y:p.y+p.dy,button:'left',buttons:0,clickCount:1});
  const moved=await ev('BLACKLINE_VIEWER.paperNotes[0]');assert.ok(Math.hypot(moved.x-first.x,moved.y-first.y)>1,'drag changes paper-mm note position');assert.equal(await ev('BLACKLINE_VIEWER.selected'),selected);assert.equal(await ev('JSON.stringify(BLACKLINE_VIEWER.parsed)'),before);
  await set('sticky-text','Revisar nivelación de acceso.\nEntregar planta y dos cortes. <obra> & revisión final.');await click('#sticky-update');await until('BLACKLINE_VIEWER.paperNotes[0].text.includes("revisión final")');
  assert.equal(await ev('BLACKLINE_VIEWER.overlays.length'),measures);
  const art=await ev('BLACKLINE_VIEWER.sheet.svg');assert.match(art,/data-paper-note="1"/);assert.match(art,/&lt;obra&gt; &amp;/);assert.doesNotMatch(art,/class="note-selected"/);assert.equal(await ev('BLACKLINE_VIEWER.sheet.k'),scale);
  await screenshot('viewer-note-desktop-dark');
  await click('#theme');assert.equal(await ev('document.documentElement.dataset.paper'),'white');await screenshot('viewer-note-desktop-light');
  // Tablet and phone use an actual collapsible, scrollable settings drawer.
  for(const [width,height,name] of [[1024,768,'tablet'],[390,844,'phone']]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768});await until('getComputedStyle(document.querySelector("#panel")).display==="none"');await click('#fit');z=await layout();
   assert.equal(z.aside[2],'none');assert.ok(z.paper[4]>250&&z.paper[0]>=0&&z.paper[2]<=z.w+1&&z.paper[3]<=z.h+1&&z.scroll<=z.w+1&&z.zoom[0]>=z.paper[0]&&z.zoom[1]<=z.paper[2]+1);
   await screenshot('viewer-note-'+name);
   await click('#settings-toggle');await until('document.querySelector("main").dataset.panelOpen==="true"');z=await layout();assert.equal(z.aside[2],'block');assert.ok(z.aside[0]>=0&&z.aside[1]<=z.w&&z.inert);
   await click('[data-paper="A2"]');assert.equal(await ev('document.querySelector("#paper").value'),'A2');assert.equal(await ev('BLACKLINE_VIEWER.sheet.k'),scale);await click('[data-paper="A3"]');assert.equal(await ev('BLACKLINE_VIEWER.paperNotes.length'),1);await click('#panel-close');await until('document.querySelector("main").dataset.panelOpen==="false"');
   await click('#palette-toggle');assert.ok(await ev('getComputedStyle(document.querySelector("#viewer-swatch")).display!=="none"'));const pal=await ev('(()=>{const r=document.querySelector("#viewer-swatch").getBoundingClientRect();return [r.left,r.right,innerWidth]})()');assert.ok(pal[0]>=0&&pal[1]<=pal[2]+1);await click('#palette-toggle');
   await click('#layers-quick');await until('document.querySelector("main").dataset.panelOpen==="true"');await click('#panel-close');
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await until('getComputedStyle(document.querySelector("#panel")).display==="block"');await click('#fit');
  const actual=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#download-svg").click();return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');assert.match(actual,/data-paper-note="1"/);assert.match(actual,/#fff2ce/);assert.doesNotMatch(actual,/note-selected/);
  const print=await ev('(()=>{document.querySelector("#print-pdf").click();return [...document.querySelectorAll("iframe[srcdoc]")].at(-1).srcdoc})()');assert.match(print,/data-paper-note="1"/);assert.match(print,/&lt;obra&gt; &amp;/);
  await click('#sticky-quick');await click('#sticky-remove');assert.equal(await ev('BLACKLINE_VIEWER.paperNotes.length'),0);assert.equal(await ev('BLACKLINE_VIEWER.overlays.length'),measures);assert.equal(await ev('JSON.stringify(BLACKLINE_VIEWER.parsed)'),before);
  const blank=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();await connect(blank);const tree=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:print});
  const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');const file=path.join(temp,'paper-note.pdf');fs.writeFileSync(file,bytes);
  const tex=spawnSync('pdftotext',[file,'-'],{encoding:'utf8'});if(tex.status===0){const txt=tex.stdout.replace(/\s+/g,' ');assert.match(txt,/Entregar planta y dos cortes/);assert.match(txt,/revisión final/);console.log('Actual PDF note text verified');const info=spawnSync('pdfinfo',[file],{encoding:'utf8'});assert.equal(info.status,0);const m=info.stdout.match(/Page size:\s*([\d.]+) x ([\d.]+) pts/);assert.ok(m&&Math.abs(+m[1]*25.4/72-420)<1&&Math.abs(+m[2]*25.4/72-297)<1)}
  if(process.env.BLACKLINE_VIEWER_EVIDENCE)fs.copyFileSync(file,path.join(process.env.BLACKLINE_VIEWER_EVIDENCE,'viewer-cream-note.pdf'));
  console.log('Actual viewer paper-note PDF bytes',bytes.length,'source geometry unchanged, scale 1:50');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
