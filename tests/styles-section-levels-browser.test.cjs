'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles slab and level controls default off, preserve each floor, drag, style and actual SVG/PDF', {timeout:240000},async t=>{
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
  ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params?.exceptionDetails?.exception?.description||m.params?.exceptionDetails?.text||'exception');if(m.method==='Runtime.consoleAPICalled'&&m.params?.type==='error'){const s=m.params.args.map(a=>a.value||a.description).join(' ');if(/shader|webglprogram/i.test(s))errors.push(s)}const r=pending.get(m.id);if(!r)return;pending.delete(m.id);clearTimeout(r.timer);m.error?r.no(Error(JSON.stringify(m.error))):r.ok(m.result)});
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});

  await call('Page.navigate',{url:base+'/styles/?lang=en'});
  await until('window.STYLES_APP?.last&&document.querySelector("#sheet svg")');


  const view=name=>ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==='+JSON.stringify(name)+').click();true');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const change=(id,v)=>ev('(()=>{const el=document.querySelector("#'+id+'");el.value='+JSON.stringify(String(v))+';el.dispatchEvent(new Event("change"));return true})()');
  const state=()=>ev('({svg:window.STYLES_APP.last?.svg,box:window.STYLES_APP.scene.box,level:document.querySelector("#styles-level")?.selectedOptions[0]?.textContent,rank:document.querySelector("#sheet svg")?.dataset.levelRank,slabs:document.querySelectorAll("#sheet [data-section-slab]").length,marks:document.querySelectorAll("#sheet [data-level-mark]").length,basis:document.querySelector("#sheet [data-level-mark=floor]")?.dataset.levelBasis,datum:document.querySelector("#sheet [data-level-mark=floor]")?.dataset.levelElevationM,cut:document.querySelector("#styles-cut-percent")?.value,section:document.querySelector("#sheet [data-section]")?.outerHTML})');
  // Exact user's example house: roof was previously absent in a whole cut.
  await view('Plan + perspective section');await until('document.querySelector("#styles-slabs")&&window.STYLES_APP.last?.svg');
  const first=await state();await click('styles-slabs');
  const roofState=()=>ev('([...document.querySelectorAll("#sheet [data-section-slab]")].map(x=>({basis:x.getAttribute("data-slab-basis"),z0:Number(x.getAttribute("data-slab-z0")),a:Number(x.getAttribute("data-slab-a-m")),b:Number(x.getAttribute("data-slab-b-m")),left:Number(x.getAttribute("data-slab-left-overhang-m")),right:Number(x.getAttribute("data-slab-right-overhang-m"))})))');
  const roof0=await roofState();assert.ok(roof0.some(x=>x.basis==="indicative-roof"&&x.z0>=2.5),'whole house has visible indicated upper slab');assert.ok(roof0.every(x=>x.left===0&&x.right===0),'no invented default overhang');
  const width=first.box[2]-first.box[0];for(const basis of ['indicative','indicative-roof']){const p=roof0.filter(x=>x.basis===basis);assert.ok(p.length&&Math.abs(Math.min(...p.map(x=>x.a)))<=.06&&Math.abs(Math.max(...p.map(x=>x.b))-width)<=.06,'actual '+basis+' meets both exterior wall faces: '+JSON.stringify({width,p}));assert.ok(p.reduce((sum,x)=>sum+x.b-x.a,0)>=width-.08,'no broken slab at front window/door line: '+JSON.stringify(p))}
  await click('house-data-sheet');await until('document.querySelector("#sheet [data-styles-house-data]")');assert.deepEqual(await roofState(),roof0,'House Data sheet preserves complete slab geometry');await click('house-data-sheet');await until('!document.querySelector("#sheet [data-styles-house-data]")');
  await change('styles-floor-overhang',20);await change('styles-roof-overhang',10);const over=await roofState();
  assert.ok(over.some(x=>x.basis==="indicative"&&(x.left===.2||x.right===.2)),'lower indicative slab projects 20 cm');
  assert.ok(over.some(x=>x.basis==="indicative-roof"&&(x.left===.1||x.right===.1)),'upper indicated slab projects 10 cm');
  await change('styles-floor-overhang',0);await change('styles-roof-overhang',0);await click('styles-slabs');assert.equal((await state()).svg,first.svg,'slab off restores existing sheet exactly');await view('Colour plan');
  await ev('document.querySelector("#rooms-strip [data-k=house]").click();true');await until('Array.from(document.querySelectorAll("#rooms-strip article p")).some(x=>x.textContent.includes("Two-storey house with double carport"))');
  await ev('Array.from(document.querySelectorAll("#rooms-strip article")).find(x=>x.querySelector("p").textContent.includes("Two-storey house with double carport")).querySelector(".go").click();true');
  await until('window.STYLES_APP.last&&window.STYLES_APP.scene?.levels?.length===2');await view('Plan + perspective section');
  await until('document.querySelector("#styles-slabs")&&document.querySelector("#styles-level-marks")&&window.STYLES_APP.last?.svg');
  const b=await state();assert.equal(b.rank,'0');assert.ok(b.level.includes('Ground floor'));assert.equal(b.slabs,0);assert.equal(b.marks,0);assert.ok(b.svg.includes('61.83 m²'));
  assert.equal(await ev('document.querySelector("#styles-slabs").checked||document.querySelector("#styles-level-marks").checked'),false);
  await click('styles-slabs');let s=await state();assert.ok(s.slabs>0,'slab at selected floor/cut is visible');assert.equal(s.marks,0);assert.ok(s.svg.includes('data-section-slab-note'));
  await click('styles-level-marks');await change('styles-level-datum',-.30);let m=await state();assert.equal(m.marks,2);assert.equal(m.datum,'-0.3');assert.equal(m.basis,'manual');assert.ok(m.slabs>0);assert.ok(m.svg.includes('FFL −0.30 m'));
  await click('styles-slabs');let only=await state();assert.equal(only.slabs,0);assert.equal(only.marks,2);await click('styles-level-marks');assert.equal((await state()).svg,b.svg,'OFF restores the precise previous drawing');
  await click('styles-slabs');await click('styles-level-marks');await view('Perspective plan + perspective section');await change('styles-level',1);
  await until('document.querySelector("#sheet svg")?.dataset.levelRank==="1"&&window.STYLES_APP.last?.svg');const u=await state();assert.ok(u.level.includes('Upper floor'));assert.ok(u.svg.includes('27.39 m²')&&!u.svg.includes('61.83 m²'));assert.equal(u.marks,2);assert.notEqual(u.basis,'manual','manual ground datum is not copied to upper floor');assert.ok(Number(u.datum)>0,'upper level uses its own source/model reference');assert.deepEqual(u.box,b.box);
  // A real draggable cut uses the current sheet projection and leaves both switches on.
  await ev('document.querySelector("#sheet [data-section-mark]").scrollIntoView({block:"center",inline:"center"});true');
  const coords=await ev('(()=>{const g=document.querySelector("#sheet [data-section-mark]"),M=g.parentNode.getScreenCTM(),r=window.STYLES_APP.last.cutRail,pt=i=>{const p=new DOMPoint(...r[i]).matrixTransform(M);return [p.x,p.y]},k=Number(document.querySelector("#styles-cut-percent").value)/5,from=pt(k),to=pt(8),B=g.querySelector("path:not([data-cut-hit])").getBoundingClientRect(),a=[B.x+B.width/2,B.y+B.height/2];return {a,b:[a[0]+to[0]-from[0],a[1]+to[1]-from[1]],hit:!!document.elementFromPoint(...a)?.closest("[data-section-mark]"),k}})()');
  assert.ok(coords.hit,'visible cut mark receives pointer before the drag');
  const [x,y]=coords.a,[v,w]=coords.b;await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});
  for(let j=1;j<=6;j++)await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+(v-x)*j/6,y:y+(w-y)*j/6,button:'none',buttons:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:v,y:w,button:'left',buttons:0,clickCount:1});
  await until('document.querySelector("#styles-cut-percent").value==="40"&&window.STYLES_APP.last?.svg');
  const moved=await state();assert.notEqual(moved.section,u.section);assert.equal(moved.rank,'1');assert.equal(moved.datum,u.datum);assert.equal(moved.marks,2);assert.deepEqual(moved.box,b.box);
  await ev('Array.from(document.querySelectorAll("#styles button[role=radio]")).find(x=>x.getAttribute("aria-checked")!=="true").click();true');await until('window.STYLES_APP.last?.svg&&document.querySelector("#sheet [data-level-mark]")');const styled=await state();assert.equal(styled.datum,u.datum);assert.equal(styled.rank,'1');assert.equal(styled.marks,2);
  // Export actual live sheet with the optional layers and no editor pointer hit layer.
  const folder=path.join(temp,'downloads');fs.mkdirSync(folder);await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:folder});await click('svg');
  let filename;for(let j=0;j<100;j++){filename=fs.readdirSync(folder).find(n=>n.endsWith('.svg'));if(filename)break;await sleep(60)}
  assert.ok(filename,'SVG download missing');const svg=fs.readFileSync(path.join(folder,filename),'utf8');assert.match(svg,/data-section-level-marks/);assert.match(svg,/data-section-slab-note/);assert.doesNotMatch(svg,/data-cut-hit|role="slider"/);
  const print=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');assert.match(print,/data-section-level-marks/);assert.match(print,/data-section-slab-note/);const pdf=await call('Page.printToPDF',{printBackground:true,preferCSSPageSize:true});assert.equal(Buffer.from(pdf.data,'base64').subarray(0,5).toString(),'%PDF-');
  assert.deepEqual(errors.filter(s=>/styles\/(app|interior|section-levels)\.mjs/.test(s)),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
