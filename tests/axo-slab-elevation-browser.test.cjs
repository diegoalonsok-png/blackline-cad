'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO saved handoff elevation includes actual horizontal slab mesh seam but retains genuine gap', {timeout:240000},async t=>{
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
  await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=en'});await until('window.AXO?.ready');
  const prism=(x0,x1,y0,y1,z0,z1)=>{const b=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]],t=b.map(q=>[q[0],q[1],z1]);return [b.slice().reverse(),t,...b.map((q,i)=>[q,b[(i+1)%4],t[(i+1)%4],t[i]])]};
  const walls=[{o:'wall',x:0,y:-7.6,p:{w:6,t:.2,h:2.7}},{o:'wall',x:0,y:7.6,p:{w:6,t:.2,h:2.7}},{o:'wall',x:-3,y:0,r:90,p:{w:15.2,t:.2,h:2.7}},{o:'wall',x:3,y:0,r:90,p:{w:15.2,t:.2,h:2.7}},{o:'wall',x:0,y:0,p:{w:6,t:.2,h:2.7}}];
  const boxes=[{o:'flatroof',x:0,y:-3.875,z:2.7,r:180,p:{w:6,d:7.45,h:.2,b:0}},{o:'flatroof',x:0,y:3.875,z:2.7,r:180,p:{w:6,d:7.45,h:.2,b:0}}];
  const bridge={o:'group',x:0,y:0,z:2.7,n:'Actual coplanar imported slab band',parts:[{t:'mesh',k:'roof',c:0,polys:prism(-3,3,-.15,.15,0,.2)}]};
  const model=withBridge=>({type:'blank',ground:'none',ink:'line',extra:[...walls,...boxes,...(withBridge?[bridge]:[])]});
  // Same saved-model route as a user handoff; fixture is ours, not their localStorage.
  await ev('AXO.put('+JSON.stringify(model(true))+');true');await call('Page.navigate',{url:base+'/axo/?sheet=handoff&lang=en#saved'});await until('AXO?.ready&&AXO.model.parts.some(p=>p.t==="mesh"&&p.k==="roof")');
  const sourceMesh=await ev('(()=>{const p=AXO.model.parts.find(q=>q.t==="mesh"&&q.k==="roof"),v=p.polys.flat();return {y:[Math.min(...v.map(q=>q[1])),Math.max(...v.map(q=>q[1]))],z:[Math.min(...v.map(q=>q[2])),Math.max(...v.map(q=>q[2]))]}})()');assert.ok(Math.abs(sourceMesh.y[0]+.15)<1e-8&&Math.abs(sourceMesh.y[1]-.15)<1e-8&&Math.abs(sourceMesh.z[0]-2.7)<1e-8&&Math.abs(sourceMesh.z[1]-2.9)<1e-8);
  const open=async()=>{const q=await ev('AXO.sheet({name:"A1",family:"iso",scale:50,portrait:false,only:["front","right"],tables:false,cuts:false,initialDims:true},{open:true})');assert.ok(q&&q.k===50,'actual 1:50 elevation sheet');await until('document.querySelector("#sheets[open] [data-vp-art=right] [data-edge]")&&document.querySelector("#sheets[open] [data-vp-art=front] [data-edge]")');return q};
  const get=async id=>{const d=await ev('document.querySelector("#sheets[open] [data-vp-art='+id+'] [data-edge]").getAttribute("d")'),rows=new Map();for(const m of d.matchAll(/M([-\d.]+) ([-\d.]+)H([-\d.]+)/g)){const y=+m[2];if(!rows.has(y))rows.set(y,[]);rows.get(y).push([+m[1],+m[3]])}return [...rows.values()].map(v=>v.sort((a,b)=>a[0]-b[0]))};
  const longest=rows=>Math.max(...rows.flat().map(([a,b])=>b-a));
  await open();const full=await get('right'),front=await get('front');assert.ok(full.some(row=>row.length===1&&Math.abs(row[0][1]-row[0][0]-304)<.06),'continuous right-elevation 15.20m at 1:50: '+JSON.stringify(full));assert.ok(Math.abs(longest(front)-120)<.06,'front roof projects 6m');
  const snap=await ev('JSON.stringify(AXO.spec.extra.filter(e=>e.o==="flatroof"||e.o==="group"))');const markup=await ev('(()=>{const d=document.querySelector("#sheets"),b=[...d.querySelectorAll("footer button")].find(x=>/print or save/i.test(x.textContent));b.click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);f.onload=null;return f.srcdoc})()');assert.match(markup,/data-vp-art="right"/);assert.match(markup,/data-edge/);assert.equal(await ev('JSON.stringify(AXO.spec.extra.filter(e=>e.o==="flatroof"||e.o==="group"))'),snap);
  await ev('document.querySelector("#sheets").close();AXO.put('+JSON.stringify(model(false))+');true');await until('AXO.model.parts.filter(p=>p.t==="mesh"&&p.k==="roof").length===0');const negativeRoof=await ev('JSON.stringify(AXO.spec.extra.filter(e=>e.o==="flatroof"))');await open();assert.equal(await ev('JSON.stringify(AXO.spec.extra.filter(e=>e.o==="flatroof"))'),negativeRoof,'explicit native roof panels must not be replaced by auto-roof');const gap=await get('right'),frontGap=await get('front');assert.ok(gap.some(row=>row.length===2&&Math.abs(row[1][0]-row[0][1]-6)<.06),'real 0.30m through opening remains a 6mm vector gap: '+JSON.stringify(gap));assert.ok(longest(gap)<150);assert.ok(Math.abs(longest(frontGap)-120)<.06,'depth projection remains continuous from front');
  const pdfDoc=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:pdfDoc.frameTree.frame.id,html:markup});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert.ok(bytes.length>5000);const box=bytes.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert.ok(box&&Math.abs(+box[1]-841*72/25.4)<4&&Math.abs(+box[2]-594*72/25.4)<4,'actual A1 landscape PDF');
  console.log('Actual AXO roof elevation edge',JSON.stringify({sourceMesh,fullRight:full,front,realGapRight:gap,frontGap,pdfBytes:bytes.length,scale:50}));
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
