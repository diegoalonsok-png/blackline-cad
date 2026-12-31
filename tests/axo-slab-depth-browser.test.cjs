'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO facade uses three actual slab depths as different lineweights without a new silhouette seam', {timeout:240000},async t=>{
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
  const wall=(x,y,w,r=0)=>({o:'wall',x,y,z:0,r,p:{w,t:.2,h:2.7}}),roof=(x,y,d)=>({o:'flatroof',x,y,z:2.7,r:180,p:{w:3,d,h:.2,b:0}}),model={type:'blank',ground:'none',ink:'line',extra:[wall(0,-3,9),wall(0,3,9),wall(-4.5,0,6,90),wall(4.5,0,6,90),roof(-3,0,6),roof(0,1,4),roof(3,2,2)]};
  await ev('AXO.put('+JSON.stringify(model)+');true');await call('Page.navigate',{url:base+'/axo/?sheet=handoff&lang=en#saved'});await until('AXO?.ready&&AXO.model.parts.some(p=>p.k==="roof")');
  const q=await ev('AXO.sheet({name:"A1",family:"iso",scale:50,portrait:false,only:["front"],tables:false,cuts:false,initialDims:true},{open:true}).then(q=>q&&{k:q.k})');assert.ok(q&&q.k===50);
  await until('document.querySelector("#sheets[open] [data-vp-art=front] [data-edge]")');
  const source=await ev('JSON.stringify(AXO.spec.extra)'),actualRoofs=await ev('AXO.model.parts.filter(p=>p.k==="roof"&&p.t==="box").map(p=>({x:p.x,y:p.y,w:p.w,d:p.d,z:p.z,h:p.h}))');assert.equal(actualRoofs.length,3,JSON.stringify(actualRoofs));assert.deepEqual(actualRoofs.map(p=>p.d).sort((a,b)=>a-b),[2,4,6]);assert.ok(actualRoofs.every(p=>Math.abs(p.w-3)<1e-6&&Math.abs(p.z-2.7)<1e-6&&Math.abs(p.h-.2)<1e-6));const paths=await ev('(()=>[...document.querySelectorAll("#sheets [data-vp-art=front] [data-edge]")].map(p=>({tier:p.dataset.slabDepth,width:+p.getAttribute("stroke-width"),d:p.getAttribute("d")})))()');console.log("Actual three-depth front elevation",JSON.stringify(paths));
  assert.deepEqual(paths.map(p=>p.tier).sort(),["far","middle","near"]);const a=paths.find(p=>p.tier==="near"),b=paths.find(p=>p.tier==="middle"),c=paths.find(p=>p.tier==="far");assert.ok(a.width>b.width&&b.width>c.width);const ranges=[],vertical=[];for(const p of paths){const H=[...p.d.matchAll(/M([-\d.]+) ([-\d.]+)H([-\d.]+)/g)].map(m=>({x:+m[1],y:+m[2],end:+m[3],tier:p.tier}));assert.equal(H.length,2);assert.ok(H.every(m=>Math.abs(m.end-m.x-60)<.08));assert.ok(Math.abs(Math.abs(H[0].y-H[1].y)-4)<.08);ranges.push(...H);vertical.push(...[...p.d.matchAll(/M([-\d.]+) ([-\d.]+)V([-\d.]+)/g)].map(m=>({x:+m[1],y:+m[2],end:+m[3]})))}
  for(const y of [...new Set(ranges.map(r=>r.y))]){const R=ranges.filter(r=>r.y===y).sort((a,b)=>a.x-b.x);assert.equal(R.length,3);assert.ok(R.every((r,i)=>i===0||Math.abs(r.x-R[i-1].end)<.02));assert.ok(Math.abs(R.at(-1).end-R[0].x-180)<.06)}assert.equal(vertical.length,2);const l=Math.min(...ranges.map(q=>q.x)),r=Math.max(...ranges.map(q=>q.end));assert.ok(vertical.every(q=>Math.abs(q.x-l)<.02||Math.abs(q.x-r)<.02));assert.equal(await ev('JSON.stringify(AXO.spec.extra)'),source);
  const html=await ev('(()=>{const D=document.querySelector("#sheets"),b=[...D.querySelectorAll("footer button")].find(x=>/print|imprimir/i.test(x.textContent));b.click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);f.onload=null;return f.srcdoc})()');assert.match(html,/data-slab-depth="near"/);assert.match(html,/data-slab-depth="middle"/);assert.match(html,/data-slab-depth="far"/);await call('Page.navigate',{url:'about:blank'});const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');console.log('Three line weights; continuous 180mm top/bottom, 4mm thickness, physical PDF',bytes.length);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
