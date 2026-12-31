'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO viewport section styles are independent, metric and print actual vector fills', {timeout:330000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});
  await until('window.AXO?.ready');
  const w=(x,y,len,r=0,mt)=>({o:'wall',x,y,z:0,r,mt,p:{w:len,t:.2,h:2.7}});
  const model={type:'blank',ground:'none',extra:[{o:'slab',x:0,y:0,z:-.2,mt:'concrete',p:{w:8,d:4,h:.2,drainageUse:'off'}},w(0,-2,8,0,'brick'),w(0,2,8,0,'brick'),w(-4,0,4,90,'brick'),w(4,0,4,90,'wood'),{o:'window',x:1.3,y:-2,p:{w:1.3,h:1.2,sill:.9}},{o:'flatroof',x:0,y:0,z:2.7,mt:'concrete',p:{w:8,d:4,h:.3,b:0}}]};
  await ev('AXO.put('+JSON.stringify(model)+');document.querySelector("#sheets-go").click();true');
  for(let i=0;i<360&&!await ev('!!document.querySelector("#sheets [data-path-toggle=diagonal]")');i++){await ev('document.querySelector("dialog.foreman [data-do=go]")?.click();true');await sleep(125)}
  await until('document.querySelector("#sheets [data-path-toggle=diagonal]")');
  for(const id of ['long','cross'])await ev('(()=>{const c=document.querySelector("#sheets [data-view='+id+']");if(c&&!c.checked)c.click();return true})()');
  const source=await ev('JSON.stringify(AXO.spec)');
  const select=async id=>{
   const selector='#sheets [data-vp='+JSON.stringify(id)+']';
   await until('document.querySelector('+JSON.stringify(selector)+')');
   const point=await ev('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.scrollIntoView({block:"center",inline:"center"});const r=e.getBoundingClientRect(),L=Math.max(5,r.x),R=Math.min(innerWidth-5,r.right),T=Math.max(5,r.y),B=Math.min(innerHeight-5,r.bottom);for(const v of [.2,.35,.65,.8,.1,.9,.5])for(const u of [.2,.35,.65,.8,.1,.9,.5]){const x=L+u*(R-L),y=T+v*(B-T);if(document.elementFromPoint(x,y)===e)return{x,y}}return {miss:true,rect:[L,T,R,B]}})()');
   assert.ok(!point.miss,'No visible viewport target '+id+' '+JSON.stringify(point));
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x:point.x,y:point.y,button:'left',buttons:1,clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x,y:point.y,button:'left',buttons:0,clickCount:1});
   await until('document.querySelector("#sheets [data-section-treatment]")&&document.querySelector('+JSON.stringify(selector)+')?.getAttribute("stroke")==="#1f6fd6"');
  };
  const set=(selector,value)=>ev('(()=>{const s=document.querySelector('+JSON.stringify(selector)+');s.value='+JSON.stringify(value)+';s.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const inspect=id=>ev('('+((id)=>{
   const p=document.querySelector('#sheets').sheet(),doc=new DOMParser().parseFromString(p.svg,'image/svg+xml'),g=doc.querySelector('[data-vp-art="'+id+'"]'),mark=g.querySelector('[data-section-graphic]'),arts=[...g.querySelectorAll('[data-cut-material] path,[data-path-part]')];
   return {kind:mark?.dataset.sectionGraphic||'',palette:mark?.dataset.sectionPalette||'',geom:arts.map(n=>n.getAttribute('d')),fill:arts.map(n=>n.getAttribute('fill')),patterns:g.querySelectorAll('pattern').length,marks:[...doc.querySelectorAll('[data-cut]')].map(n=>n.outerHTML),size:[p.w,p.h,p.k],img:[...g.querySelectorAll('image')].map(n=>[n.getAttribute('width'),n.getAttribute('height')]),source:JSON.stringify(AXO.spec)};
  }).toString()+')('+JSON.stringify(id)+')');
  await select('long');const a=await inspect('long'),b=await inspect('cross');assert.ok(a.geom.length&&b.geom.length&&a.patterns>0&&b.patterns>0);
  await set('#sheets [data-viewport-look]','warmstudy');const aw=await inspect('long');assert.equal(aw.palette,'warmstudy');assert.equal(aw.kind,'palette');assert.notDeepEqual(aw.fill,a.fill);assert.deepEqual(aw.geom,a.geom);assert.deepEqual(aw.size,a.size);assert.deepEqual(aw.marks,a.marks);assert.deepEqual(await inspect('cross'),b);
  await select('cross');await set('#sheets [data-viewport-look]','blueline');await set('#sheets [data-section-treatment]','poche');const bb=await inspect('cross');assert.equal(bb.kind,'poche');assert.equal(bb.palette,'blueline');assert.ok(bb.fill.includes('#46608a'));assert.notDeepEqual(bb.fill,b.fill);assert.deepEqual(bb.geom,b.geom);assert.deepEqual(bb.size,b.size);assert.deepEqual(await inspect('long'),aw);
  await ev('document.querySelector("#sheets [data-cut-hatches]").click();true');const bh=await inspect('cross');assert.equal(bh.patterns,0);assert.ok(bh.fill.includes('#46608a'));assert.equal((await inspect('long')).patterns,aw.patterns);
  await ev('document.querySelector("#sheets [data-cut-hatches]").click();true');assert.deepEqual(await inspect('cross'),bb);
  // The C-C profile has no invented background projection, but graphic treatment is editable.
  await ev('document.querySelector("#sheets [data-path-toggle=diagonal]").click();true');await until('document.querySelector("#sheets [data-path-profile=diagonal]")');
  await select('diagonal');const d0=await inspect('diagonal');await set('#sheets [data-viewport-look]','terracotta');const d1=await inspect('diagonal');assert.equal(d1.palette,'terracotta');assert.equal(d1.kind,'palette');assert.notDeepEqual(d1.fill,d0.fill);assert.deepEqual(d1.geom,d0.geom);assert.deepEqual(d1.size,d0.size);
  await set('#sheets [data-section-treatment]','white');const d2=await inspect('diagonal');assert.equal(d2.kind,'white');assert.ok(d2.fill.includes('#ffffff'));assert.deepEqual(d2.geom,d0.geom);assert.equal(await ev('JSON.stringify(AXO.spec)'),source);
  const svg=await ev('(async()=>{const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{const d=document.querySelector("#sheets");[...d.querySelectorAll("footer button")].find(x=>/svg/i.test(x.textContent)).click();return await blob.text()}finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}})()');
  for(const k of ['warmstudy','blueline','terracotta'])assert.ok(svg.includes('data-section-palette="'+k+'"'));
  assert.ok(svg.includes('data-path-profile="diagonal"')&&svg.includes('#46608a'));assert.ok(!svg.includes('data-vp-ui='));
  const screenshot=await call('Page.captureScreenshot',{format:'png'});if(process.env.AXO_SECTION_STYLE_EVIDENCE){fs.mkdirSync(process.env.AXO_SECTION_STYLE_EVIDENCE,{recursive:true});fs.writeFileSync(path.join(process.env.AXO_SECTION_STYLE_EVIDENCE,'viewport-styles.png'),Buffer.from(screenshot.data,'base64'))}
  const print=await ev('(()=>{const d=document.querySelector("#sheets"),b=[...d.querySelectorAll("footer button")].find(x=>/print|imprimir/i.test(x.textContent));b.click();const f=[...document.querySelectorAll("iframe[srcdoc]")].at(-1);return f.srcdoc})()');
  for(const k of ['warmstudy','blueline','terracotta'])assert.ok(print.includes('data-section-palette="'+k+'"'));
  // Restore one viewport's own previous graphic state without changing the other two.
  await select('diagonal');await set('#sheets [data-section-treatment]','material');await set('#sheets [data-viewport-look]','');assert.deepEqual((await inspect('diagonal')).fill,d0.fill);assert.equal((await inspect('long')).palette,'warmstudy');assert.equal((await inspect('cross')).palette,'blueline');assert.equal(await ev('JSON.stringify(AXO.spec)'),source);
  await call('Page.navigate',{url:'about:blank'});const frame=await call('Page.getFrameTree');await call('Page.setDocumentContent',{frameId:frame.frameTree.frame.id,html:print});const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true}),bytes=Buffer.from(pdf.data,'base64');assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert.ok(bytes.length>5000);if(process.env.AXO_SECTION_STYLE_EVIDENCE)fs.writeFileSync(path.join(process.env.AXO_SECTION_STYLE_EVIDENCE,'viewport-styles.pdf'),bytes);
  console.log('Independent section styles and actual PDF',bytes.length,'bytes');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
