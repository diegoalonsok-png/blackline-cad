'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Mind and Convert exchange original stock JPEG and reviewed DXF with originating chat provenance', {timeout:330000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-a1-handoff-'));
 const posts=[];const server=http.createServer((req,res)=>{
  if(req.method==='POST'&&req.url==='/mind/think'){let body='';req.on('data',x=>body+=x);req.on('end',()=>{posts.push(JSON.parse(body));res.setHeader('Content-Type','application/x-ndjson');res.end(JSON.stringify({text:'Local test response; no document was attached.'})+'\n')});return}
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
  const fixture=path.resolve(root,'assets/arq-tipologias/v1/T-2D-075a.jpg'),expected=require('node:crypto').createHash('sha256').update(fs.readFileSync(fixture)).digest('hex');
  await call('Page.navigate',{url:base+'/mind/?lang=en&vector-test=1'});await until('document.querySelector("#q")&&document.querySelector("#new")?.onclick');
  await ev(`(()=>{localStorage.setItem('blackline-mind-chats',JSON.stringify([{id:'archived-b',title:'Archived B',msgs:[{q:'Unrelated work',text:'This must never receive the other drawing.'}]}]));return true})()`);
  await call('DOM.enable');const tree=await call('DOM.getDocument'),node=await call('DOM.querySelector',{nodeId:tree.root.nodeId,selector:'#file'});await call('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[fixture]});
  await until('document.querySelector("#shot img")&&document.querySelector("#go")&&!document.querySelector("#go").disabled');
  await ev(`(()=>{document.querySelector('#q').value='Convert this JPG to DXF';document.querySelector('#form').requestSubmit();return true})()`);
  await until('document.querySelector("#talk a[href*=mind-source]")&&document.querySelector("#go").textContent==="↑"');
  const link=await ev('document.querySelector("#talk a[href*=mind-source]").href'),token=link.split('#mind-source=')[1],title=await ev('document.querySelector("#title").textContent');assert.match(token,/^[a-f0-9]{32}$/);
  const source=await ev(`(async()=>{const c=await caches.open('blackline-vector-pass-v1'),m=await(await c.match('/blackline/plan-transfer/${token}/source-meta')).json(),r=await c.match('/blackline/plan-transfer/${token}/source'),h=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());return {m,hex:[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}})()`);
  assert.equal(source.hex,expected,'original selected JPEG bytes preserved exactly');assert.equal(source.m.name,'T-2D-075a.jpg');
  await call('Page.navigate',{url:link});await until('document.querySelector("#filename")?.textContent.includes("T-2D-075a.jpg")&&!document.querySelector("#mark").disabled&&!document.querySelector("#mind-transfer").hidden');
  // Actual printed 8.60 m width on this stock 1200 x 1579 JPEG, endpoints (107,139) to (980,139).
  await ev(`(()=>{const c=document.querySelector('#preview'),input=document.querySelector('#metres');input.value='8.60';input.dispatchEvent(new Event('input'));document.querySelector('#mark').click();const r=c.getBoundingClientRect();for(const [x,y] of [[107,139],[980,139]])c.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+x/1200*r.width,clientY:r.top+y/1579*r.height}));return [c.width,c.height]})()`);
  await until('!document.querySelector("#review").disabled');await ev('document.querySelector("#review").click()');
  await until('!document.querySelector("#send-mind").disabled&&!document.querySelector("#loopPanel").hidden');
  const loop=await ev('({selected:Number(document.querySelector("#loopChoice").value),status:document.querySelector("#loopMetrics").textContent})');assert.ok(loop.selected>0&&/comparison gate|Not approved/.test(loop.status));
  await ev('document.querySelector("#send-mind").click()');await until('!document.querySelector("#mind-result").hidden');
  const resultUrl=await ev('document.querySelector("#mind-result").href'),resToken=resultUrl.split('#mind-result=')[1];assert.match(resToken,/^[a-f0-9]{32}$/);assert.notEqual(resToken,token);
  const res=await ev(`(async()=>{const c=await caches.open('blackline-vector-pass-v1'),m=await(await c.match('/blackline/plan-transfer/${resToken}/result-meta')).json(),r=await c.match('/blackline/plan-transfer/${resToken}/result'),text=await r.text(),parsed=CAD2DDxfParser.parse(text,{explodeInserts:true});return {m,entities:parsed.entities.length}})()`);
  assert.equal(res.m.chatId,source.m.chatId);assert.equal(res.m.sourceToken,token);assert.equal(res.m.scale.primary.kind,'dimension');assert.equal(res.m.scale.estimated,false);assert.ok(Math.abs(res.m.scale.k-8.6/873)<.0001);assert.ok(res.entities>0);assert.equal(res.m.review.semantic,'pending');assert.equal(res.m.review.selected,loop.selected);assert.equal(res.m.review.status,loop.status.includes('passes comparison gate')?'geometry-gate-passed':'geometry-gate-not-passed');
  let popup;for(let i=0;i<30;i++){const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();popup=tabs.find(t=>t.type==='page'&&t.id!==target.id&&t.url.startsWith(base+'/mind/'));if(popup)break;await sleep(100)}
  if(popup)await connect(popup);else await call('Page.navigate',{url:resultUrl});
  await until('document.querySelector("#shot")?.textContent.includes("T-2D-075a-calibrated.dxf")&&document.querySelector("#talk")?.textContent.includes("Foreman:")');
  assert.equal(await ev('document.querySelector("#title").textContent'),title);assert.ok(await ev('document.querySelector("#talk").textContent.includes("Candidate drawing, not semantic")'));
  const returned=await ev(`(()=>{const a=JSON.parse(localStorage.getItem('blackline-mind-chats'));return [a.find(c=>c.id===${JSON.stringify(source.m.chatId)})?.msgs.filter(m=>m.vectorToken===${JSON.stringify(resToken)}).length,a.find(c=>c.id==='archived-b')?.msgs.length]})()`);assert.deepEqual(returned,[1,1]);
  await ev(`[...document.querySelectorAll('#chats button')].find(x=>x.textContent==='Archived B').click()`);
  await until('document.querySelector("#title").textContent==="Archived B"&&document.querySelector("#shot").hidden');assert.equal(await ev('document.querySelector("#talk").textContent.includes("T-2D-075a")'),false);
  // A text-bearing PDF remains the exact original; a local vectorization request must not
  // leave its extracted text in the later unrelated chat-model request.
  const pdfFile=path.join(temp,'source-plan.pdf'),marker='PDF_PRIVATE_FIXTURE_MARKER',lines=Array.from({length:12},(_,i)=>'('+marker+' reference line '+i+' 8.60 metres on plan.) Tj T*'),stream='BT /F1 9 Tf 40 750 Td 12 TL '+lines.join(' ')+' ET',objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];let pdf='%PDF-1.4\n',offset=[0];for(let j=0;j<objects.length;j++){offset.push(Buffer.byteLength(pdf));pdf+=(j+1)+' 0 obj\n'+objects[j]+'\nendobj\n'}const xref=Buffer.byteLength(pdf);pdf+='xref\n0 '+offset.length+'\n0000000000 65535 f \n'+offset.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';fs.writeFileSync(pdfFile,pdf);
  await ev('document.querySelector("#new").click()');await until('document.querySelector("#title").textContent===""&&document.querySelector("#shot").hidden');
  await call('DOM.enable');const pt=await call('DOM.getDocument'),pn=await call('DOM.querySelector',{nodeId:pt.root.nodeId,selector:'#file'});await call('DOM.setFileInputFiles',{nodeId:pn.nodeId,files:[pdfFile]});
  await until('document.querySelector("#shot")?.textContent.includes("source-plan.pdf")&&!document.querySelector("#go").disabled');
  assert.equal(await ev('document.querySelectorAll("#shot img").length'),0,'PDF fixture follows text-bearing PDF path');
  await ev(`(()=>{document.querySelector('#q').value='Convert this PDF floor plan to DXF';document.querySelector('#form').requestSubmit();return true})()`);await until('document.querySelector("#talk a[href*=mind-source]")&&document.querySelector("#go").textContent==="↑"');
  const pdfToken=await ev('document.querySelector("#talk a[href*=mind-source]").href.split("#mind-source=")[1]'),pdfHash=await ev(`(async()=>{const c=await caches.open('blackline-vector-pass-v1'),r=await c.match('/blackline/plan-transfer/${pdfToken}/source'),h=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')})()`);
  assert.equal(pdfHash,require('node:crypto').createHash('sha256').update(fs.readFileSync(pdfFile)).digest('hex'),'PDF original bytes, not extracted text or thumbnail');
  assert.equal(posts.length,0,'local conversion paths do not invoke Mind model inference');
  await ev(`(()=>{document.querySelector('#q').value='Explain the difference between a beam and a column.';document.querySelector('#form').requestSubmit();return true})()`);await until('document.querySelector("#talk").textContent.includes("Local test response")');
  assert.equal(posts.length,1);assert.equal(posts[0].doc,undefined);assert.doesNotMatch(JSON.stringify(posts[0]),/PDF_PRIVATE_FIXTURE_MARKER/);
  console.log('Mind -> actual stock JPG -> calibrated Convert geometric loop -> originating chat:',res.entities,'DXF entities;',res.m.review.status,res.m.review.passes,'passes');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
