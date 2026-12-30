'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO handoff ordinary sections follow page checkboxes, locate and restore removed views', {timeout:300000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-construction-'));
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
  await call('Page.navigate',{url:base+'/axo/?lang=en'});await until('window.AXO?.ready');
  const wall=(x,y,w,r=0)=>({o:'wall',x,y,z:0,r,p:{w,t:.2,h:2.7}}),model={type:'blank',ground:'none',ink:'line',extra:[wall(0,-3,8),wall(0,3,8),wall(-4,0,6,90),wall(4,0,6,90),wall(0,0,8),{o:'window',x:0,y:-3,p:{w:1.4,h:1.1,sill:1.0}},{o:'slab',x:0,y:0,z:-.2,p:{w:8,d:6,h:.2,drainageUse:'off'}},{o:'flatroof',x:0,y:0,z:2.7,r:180,p:{w:8,d:6,h:.2,b:0}}]};
  await ev('AXO.put('+JSON.stringify(model)+');true');await call('Page.navigate',{url:base+'/axo/?sheet=handoff&lang=en#saved'});await until('AXO?.ready&&AXO.model.parts.some(p=>p.t==="wall")');
  const r=await ev('AXO.sheet({handoffPreset:true,embeddedHouseData:true,initialData:true,initialDims:true,scale:50},{open:true}).then(q=>q?{k:q.k}:null)');assert.ok(r&&r.k);
  await until('document.querySelector("#sheets[open] [data-view=cross]")&&document.querySelector("#sheets[open] [data-vp-art=long]")');
  const before=await ev('JSON.stringify(AXO.spec.extra)');
  const click=async selector=>{const point=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e)return {missing:true};e.scrollIntoView({block:"center",inline:"center"});const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,ok:e===document.elementFromPoint(x,y)||e.contains(document.elementFromPoint(x,y)),disabled:!!e.disabled}})()');assert.ok(point.ok&&!point.disabled,selector+' '+JSON.stringify(point));await call('Input.dispatchMouseEvent',{type:'mousePressed',x:point.x,y:point.y,button:'left',buttons:1,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x,y:point.y,button:'left',buttons:0,clickCount:1})};
  const state=()=>ev('(()=>{const d=document.querySelector("#sheets"),q=d.sheet(),svg=d.querySelector(".vpHost svg"),art=id=>svg.querySelector("[data-vp-art="+id+"]"),c=art("cross"),a=art("long");const markers=letter=>[...svg.querySelectorAll("[data-vp-art^=plan] [data-cut="+letter+"] circle")].map(e=>[+e.getAttribute("cx"),+e.getAttribute("cy")]);const signature=g=>{const p=g?.querySelector("[data-section]");if(!p)return null;const groups=[...p.querySelectorAll("[data-cut-material]")].map(m=>[m.dataset.cutMaterial,m.querySelector("path")?.getAttribute("d")||""]),polys=[];for(const [k,path] of groups)for(const poly of path.matchAll(/M([^M]+)Z/g)){const pts=[...poly[1].matchAll(/([-\\d.]+) ([-\\d.]+)/g)].map(m=>[+m[1],+m[2]]);if(pts.length>2){const x=pts.map(q=>q[0]),y=pts.map(q=>q[1]);polys.push([k,pts.length,Math.round((Math.max(...x)-Math.min(...x))*10)/10,Math.round((Math.max(...y)-Math.min(...y))*10)/10])}}return JSON.stringify(polys.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))))};return {cross:d.querySelector("[data-view=cross]").checked,long:d.querySelector("[data-view=long]").checked,c:!!c,a:!!a,ct:c?.textContent,at:a?.textContent,geometryA:signature(a),geometryB:signature(c),marksA:markers("A"),marksB:markers("B"),k:q.k,w:q.w,h:q.h,focus:!d.querySelector("[data-focus-section=cross]").disabled,clash:q.clash}})()');
  let x=await state();assert.equal(x.cross,x.c,'checkbox reflects current page');assert.ok(x.a&&x.long&&JSON.parse(x.geometryA).some(q=>Math.abs(q[2]-160)<.3));
  if(x.cross){await click('#sheets [data-view=cross]');await until('!document.querySelector("#sheets [data-vp-art=cross]")');x=await state()}
  assert.ok(!x.cross&&!x.c&&!x.focus&&x.a);assert.ok(x.marksA.length>=2);assert.deepEqual(x.marksB,[]);const firstA=x.geometryA,scale=x.k;
  await click('#sheets [data-view=cross]');await until('document.querySelector("#sheets [data-vp-art=cross]")');x=await state();console.log('Enabled handoff B–B',JSON.stringify({...x,geometryA:undefined,geometryB:undefined}));
  assert.ok(x.cross&&x.c&&x.focus&&x.a&&JSON.parse(x.geometryB).some(q=>Math.abs(q[2]-120)<.3));assert.ok(x.marksB.length>=2&&x.marksB.some((m,i)=>x.marksB.some((n,j)=>i!==j&&Math.abs(m[0]-n[0])<.02&&Math.abs(m[1]-n[1])>100)),JSON.stringify(x.marksB));assert.match(x.ct,/Section B[–-]B/);assert.match(x.ct,/1:50/);assert.match(x.at,/Section A[–-]A/);assert.equal(x.k,scale);assert.equal(x.geometryA,firstA);const originalB=x.geometryB;
  await click('#sheets [data-focus-section=cross]');await until('document.querySelector("#sheets .vpCard")&&document.querySelector("#sheets .vpCard").textContent.includes("Remove")');
  const card=await ev('document.querySelector("#sheets .vpCard").textContent');assert.match(card,/Section B[–-]B/);
  await ev('(()=>{const btn=[...document.querySelectorAll("#sheets .vpCard button")].find(b=>b.textContent==="Remove");if(!btn)throw Error("Missing remove");btn.dataset.testSectionRemove="";return true})()');
  await click('#sheets [data-test-section-remove]');await until('!document.querySelector("#sheets [data-vp-art=cross]")');x=await state();assert.ok(!x.cross&&!x.c&&!x.focus&&x.a);assert.deepEqual(x.marksB,[]);assert.equal(x.geometryA,firstA);
  await click('#sheets [data-view=cross]');await until('document.querySelector("#sheets [data-vp-art=cross]")');x=await state();assert.ok(x.cross&&x.c&&x.a&&x.focus&&x.marksB.length>=2);assert.equal(x.geometryA,firstA);assert.equal(x.geometryB,originalB);assert.equal(x.k,scale);
  // Repack only through the native viewport control. Source and sectional scale stay unchanged.
  await click('#sheets [data-focus-section=cross]');await ev('(()=>{const btn=[...document.querySelectorAll("#sheets .vpCard button")].find(b=>b.textContent==="Arrange again");if(!btn)throw Error("Missing arrange");btn.dataset.testSectionArrange="";return true})()');
  await click('#sheets [data-test-section-arrange]');await until('document.querySelector("#sheets [data-vp-art=cross]")&&document.querySelector("#sheets [data-vp-art=long]")');x=await state();assert.ok(x.cross&&x.c&&x.a&&x.focus);assert.equal(x.k,scale);assert.match(x.ct,/1:50/);assert.equal(await ev('JSON.stringify(AXO.spec.extra)'),before);
  const print=await ev('(()=>{const D=document.querySelector("#sheets"),b=[...D.querySelectorAll("footer button")].find(x=>/print|imprimir/i.test(x.textContent));b.click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);f.onload=null;window.__sectionPrint=f.srcdoc;return {length:f.srcdoc.length,b:f.srcdoc.includes("Section B–B"),a:f.srcdoc.includes("Section A–A")}})()');assert.ok(print.a&&print.b&&print.length>1000);let html="";for(let i=0;i<print.length;i+=200000)html+=await ev('window.__sectionPrint.slice('+i+','+(i+200000)+')');assert.equal(html.length,print.length);
  await call('Page.navigate',{url:'about:blank'});const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');console.log('Handoff B–B re-enabled and repacked at scale',x.k,'paper',x.w,x.h,'PDF bytes',bytes.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
