'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles presentation controls render the same area and toggle dimensions, sunlight, shadows and curtains', {timeout:180000},async t=>{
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
  await call('Page.navigate',{url:base+'/styles/?lang=es&interior=amb-cocina-09&look=warmstudy'});
  await until('document.querySelector("#sheet [data-section]")&&document.querySelector("#styles-dimensions")');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const set=(id,value)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  assert.equal(await ev('document.querySelector("#sheet [data-room-areas]").textContent.includes("15,00 m²")'),true);
  await click('enhance-view');await until('document.querySelector("#sheet svg[data-enhanced]")&&document.querySelector("#sheet [data-detail-material]")');
  assert.ok(await ev('!!document.querySelector("#sheet [data-detail-plan-item]")'));assert.ok(await ev('!!document.querySelector("#sheet [data-contact-shadows]")'));
  assert.ok(await ev('window.STYLES_APP.last.svg.includes("section-detail-g")'));assert.ok(await ev('document.querySelector("#sheet svg").textContent.includes("15,00 m²")'));
  await click('enhance-view');assert.equal(await ev('!!document.querySelector("#sheet svg[data-enhanced]")'),false);
  await click('styles-dimensions');assert.equal(await ev('document.querySelector("#sheet svg").textContent.includes("Cotas en m")'),false);
  await click('styles-shadows');assert.equal(await ev('!!document.querySelector("#sheet [data-cast-shadows]")'),false);
  await click('styles-sun');await set('styles-sun-strength',90);await set('styles-sun-color','#ffcc88');assert.equal(await ev('!!document.querySelector("#sheet [data-window-light]")'),true);
  await click('styles-glass');assert.equal(await ev('document.querySelector("#sheet [data-glazing=window]").getAttribute("opacity")'),'0.14');
  await click('styles-curtains');assert.equal(await ev('document.querySelectorAll("#sheet [data-interior-curtain]").length>0'),true);
  assert.equal(await ev('!!document.querySelector("#sheet [data-window-light]")'),false);await click('styles-curtains');
  await click('styles-shadows');await click('styles-shadow-custom');await set('styles-shadow-strength',85);await set('styles-shadow-color','#75654c');
  assert.equal(await ev('document.querySelector("#sheet [data-cast-shadows] [data-solar-occlusion]").getAttribute("opacity")'),'0.563');
  assert.equal(await ev('document.querySelector("#sheet [data-cast-shadows] polygon").getAttribute("fill")'),'#75654c');
  // The same code drives the actual Axo renderer, not a static illustration.
  const hasGL=await ev('!!document.createElement("canvas").getContext("webgl2")');
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Casa abierta en axonometría").click();true');
  await until('document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("lista")');
  assert.equal(await ev('document.querySelector("#sheet svg").textContent.includes("15,00 m²")'),true);
  const imageHash='(()=>{const s=document.querySelector("#sheet image")?.getAttribute("href")||"";let h=0;for(let i=0;i<s.length;i++)h=(Math.imul(h,31)+s.charCodeAt(i))|0;return h})()';
  const baseImage=await ev(imageHash);await click('enhance-view');await until('document.querySelector("#msg").textContent.includes("lista")&&'+imageHash+'!=='+baseImage);
  assert.equal(await ev('document.querySelector("#enhance-view").getAttribute("aria-pressed")'),'true');assert.ok(await ev('window.STYLES_APP.last.svg.includes("15,00 m²")'));
  await click('enhance-view');await until('document.querySelector("#msg").textContent.includes("lista")&&'+imageHash+'==='+baseImage);
  if(hasGL&&!await ev('document.querySelector("#msg").textContent.includes("no tiene WebGL")')){
   await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Vista de cámara").click();true');
   await until('document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("lista")');
   // Hash the returned image before and after toggle; only a short checksum leaves the page.
   const hash='(()=>{const s=document.querySelector("#sheet svg image").getAttribute("href");let a=0;for(let i=0;i<s.length;i++)a=(Math.imul(a,31)+s.charCodeAt(i))|0;return a})()';
   await ev(hash);await click('styles-sun');await until('document.querySelector("#msg").textContent.includes("Vista de cámara lista")');
   assert.equal(await ev('document.querySelector("#styles-sun").checked'),false);
   console.log('Styles: WebGL camera and sun state verified');
  }else console.log('Styles: WebGL unavailable; verified SVG and axonometric fallback');
  // Multi-viewport uses the actual native editor inside the same model iframe.
  await click('multi-sheet');
  const doc='document.querySelector("#styles-sheet-frame").contentDocument';
  await until('document.querySelector("#styles-sheet-frame")&&'+doc+'.querySelector("#sheets[open] [data-vp=plan0]")');
  assert.ok(await ev(doc+'.querySelectorAll("#sheets [data-vp]").length')>=2);
  assert.equal(await ev(doc+'.querySelector("[data-view=data]").checked'),false,'house data must be off in a normal Styles sheet');
  assert.equal(await ev(doc+'.querySelectorAll("#sheets [data-vp-art^=data]").length'),0);
  const viewClick=async id=>{const point=await ev('(()=>{const f=document.querySelector("#styles-sheet-frame"),a=f.getBoundingClientRect(),r=f.contentDocument.querySelector("[data-vp="+JSON.stringify('+JSON.stringify(id)+')+"]").getBoundingClientRect();return {x:a.left+r.left+r.width*.12,y:a.top+r.top+r.height*.12}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1})};
  // Keyboard focus selects a viewport as well, even if the sheet scrolls.
  await viewClick('plan0');
  await until(doc+'.querySelector(".vpCard select[data-look]")');
  await ev('(()=>{const x='+doc+'.querySelector(".vpCard input[data-vp-caption]");x.value="Planta A & B";x.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}));return true})()');
  await until(doc+'.querySelector("[data-vp-art=plan0] [data-viewport-caption]")?.textContent.includes("Planta A & B")');
  assert.ok(await ev('!'+doc+'.querySelector("[data-vp-art=axon] [data-viewport-caption]")'));
  await ev('(()=>{const x='+doc+'.querySelector(".vpCard select[data-look]");x.value="blueline";x.dispatchEvent(new Event("change"));return true})()');
  await until(doc+'.querySelector(".vpCard select[data-look]")?.value==="blueline"');
  await viewClick('axon');
  await until(doc+'.querySelector(".vpCard select[data-look]")');
  await ev('(()=>{const x='+doc+'.querySelector(".vpCard select[data-look]");x.value="warmstudy";x.dispatchEvent(new Event("change"));return true})()');
  await until(doc+'.querySelector(".vpCard select[data-look]")?.value==="warmstudy"');
  await viewClick('plan0');await until(doc+'.querySelector(".vpCard select[data-look]")?.value==="blueline"');
  // Paper fill is independent from the views and is part of the exported SVG.
  const paper=doc+'.querySelector("#sheets [data-sheet-paper]")', exported='(()=>{const d='+doc+'.querySelector("#sheets");return new DOMParser().parseFromString(d.sheet().svg,"image/svg+xml").querySelector("[data-sheet-paper]").getAttribute("fill")})()';
  const art='(()=>{const d='+doc+',s=[...d.querySelectorAll("#sheets [data-vp-art]")].map(n=>n.outerHTML).join("");let h=0;for(let i=0;i<s.length;i++)h=(Math.imul(h,31)+s.charCodeAt(i))|0;return [s.length,h]})()';
  const beforeArt=await ev(art);
  await ev(doc+'.querySelector("#sheet-paper-white").click();true');
  assert.equal(await ev(paper+'.getAttribute("fill")'),'#ffffff');
  assert.equal(await ev(exported),'#ffffff');
  await ev('(()=>{const x='+doc+'.querySelector("#sheet-paper-color");x.value="#d9e8f0";x.dispatchEvent(new Event("change"));return true})()');
  assert.equal(await ev(paper+'.getAttribute("fill")'),'#d9e8f0');
  assert.equal(await ev(exported),'#d9e8f0');
  assert.deepEqual(await ev(art),beforeArt,'changing paper must not change or reposition any viewport');
  assert.equal(await ev(doc+'.querySelector(".vpCard select[data-look]").value'),'blueline');
  await ev(doc+'.querySelector("#sheet-paper-style").click();true');
  assert.notEqual(await ev(paper+'.getAttribute("fill")'),'#d9e8f0');
  assert.equal(await ev(paper+'.getAttribute("fill")'),await ev(exported));
  const layer=doc+'.querySelector(".vpLayer button")';
  const state=await ev(layer+'.getAttribute("aria-pressed")');await ev(layer+'.click();true');assert.notEqual(await ev(layer+'.getAttribute("aria-pressed")'),state);
  const master=doc+'.querySelector("#sheet-dims-master")';const initial=await ev(master+'.checked');await ev(master+'.click();true');assert.notEqual(await ev(master+'.checked'),initial);
  // Add all house data to a small paper, automatically enlarge it, then remove it.
  await ev('(()=>{const d='+doc+',s=[...d.querySelectorAll("#sheets select")].find(x=>[...x.options].some(o=>o.value==="A4@land"));s.value="A4@land";s.dispatchEvent(new Event("change"));return true})()');
  const beforePaper=await ev('Number('+doc+'.querySelector("#sheets [data-sheet-paper]").getAttribute("width"))');
  await ev(doc+'.querySelector("[data-view=data]").click();true');
  await until(doc+'.querySelectorAll("#sheets [data-vp-art^=data]").length>=4');
  const houseInfo=await ev('(()=>{const d='+doc+',q=d.querySelector("#sheets").sheet();return {w:q.w,k:q.k,out:q.out,clash:q.clash,summary:q.svg.includes("Volumen interior"),room:q.svg.includes("DATOS DE AMBIENTES"),glass:q.svg.includes("Vidrio/piso"),csv:!!d.querySelector("#house-data-csv")}})()');
  assert.ok(houseInfo.w>beforePaper,'a small sheet grows to accommodate the documentation');assert.ok(houseInfo.k<=50,'automatic layout must keep this small room at a readable scale');assert.equal(houseInfo.out,0);assert.equal(houseInfo.clash,0);assert.ok(houseInfo.summary&&houseInfo.room&&houseInfo.glass&&houseInfo.csv);
  await ev(doc+'.querySelector("[data-view=data]").click();true');
  assert.equal(await ev(doc+'.querySelectorAll("#sheets [data-vp-art^=data]").length'),0);
  assert.ok(await ev(doc+'.querySelector("#sheets [data-vp=plan0]")!==null'));
  await ev('document.querySelector("#styles-sheet-dialog button").click();true');await until('!document.querySelector("#styles-sheet-dialog")');
  // The dedicated Styles control now adds the data to the current drawing, not the AXO multi-sheet editor.
  const original=await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H,scale:STYLES_APP.last.scale})');
  await click('house-data-sheet');await until('document.querySelector("#sheet [data-styles-house-data]")');
  const current=await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H,scale:STYLES_APP.last.scale,n:document.querySelectorAll("#sheet [data-house-table]").length,svg:STYLES_APP.last.svg,dialog:!!document.querySelector("#styles-sheet-dialog")})');
  assert.equal(current.dialog,false);assert.ok(current.n>=4);assert.ok(current.W*current.H>original.W*original.H);assert.equal(current.scale,original.scale);assert.ok(current.svg.includes("FICHA DE DATOS DE LA CASA"));
  await set('house-data-size',150);await until('STYLES_APP.last?.houseData?.textScale===150');
  assert.equal(await ev('STYLES_APP.last.scale'),original.scale);
  await set('house-data-size',100);
  await click('house-data-sheet');await until('!document.querySelector("#sheet [data-styles-house-data]")');assert.deepEqual(await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H,scale:STYLES_APP.last.scale})'),original);
  // Simulate an architect importing a real DWG after working in a perspective.
  // The fixture is a stock DXF with a separate architectural detail, converted locally.
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Planta en perspectiva desde arriba").click();true');
  await until('document.querySelector("#sheet svg image")');
  const imported=await ev('(async()=>{let src=await (await fetch("/styles/example.dxf")).text();const marker=/(\\r?\\n\\s*0\\r?\\nSECTION\\r?\\n\\s*2\\r?\\nENTITIES\\r?\\n)/i,tail="0\\nLINE\\n8\\n0\\n10\\n35\\n20\\n20\\n11\\n45\\n21\\n20\\n";if(!marker.test(src))throw Error("DXF fixture");src=src.replace(marker,"$1"+tail);const bytes=new TextEncoder().encode(src).buffer;const bin=await new Promise((ok,no)=>{const w=new Worker("/cad-dwg-local-worker.js",{type:"module"}),timer=setTimeout(()=>{w.terminate();no(Error("DWG timeout"))},60000);w.onmessage=e=>{clearTimeout(timer);w.terminate();e.data.error?no(Error(e.data.error)):ok(e.data.output)};w.onerror=()=>{clearTimeout(timer);w.terminate();no(Error("DWG worker"))};w.postMessage({bytes,direction:"dxf-dwg"},[bytes])});await window.STYLES_APP.open(new File([bin],"complete.dwg"),true);const {scene,last}=window.STYLES_APP;return {full:scene.fullDrawing,span:scene.box[2]-scene.box[0],view:document.querySelector("#views [aria-checked=true]").textContent,fit:last.fits,scale:document.querySelector("#scale").value,detail:scene.lines.some(q=>Math.abs(Math.hypot(q.s[2]-q.s[0],q.s[3]-q.s[1])-10)<.02&&Math.max(q.s[0],q.s[2])>scene.box[0]+30)}})()');
  assert.equal(imported.full,true);assert.ok(imported.span>40);assert.equal(imported.view,"Planta en color");assert.equal(imported.scale,"auto");assert.equal(imported.fit,true);assert.equal(imported.detail,true);
  await click('full-view');assert.ok(await ev('window.STYLES_APP.last.fits'));
  await call('Page.navigate',{url:base+'/styles/?lang=es&interior=amb-estar-08&view=photo'});
  await until('STYLES_APP.last?.photo&&STYLES_APP.last.litWalls>0&&document.querySelector("#sheet [data-view=photo] image")');
  assert.equal(await ev('STYLES_APP.last.url.startsWith("data:image/png;")'),true);
  await set('styles-door-opening',10);await until('STYLES_APP.last?.doors===1');
  await click('styles-sun');await until('STYLES_APP.last?.litPixels===0');
  await ev('document.querySelector("#views [data-view=section]").click();true');
  await until('document.querySelector("#sheet [data-door-opening]")?.getAttribute("data-door-opening")==="10"');
  assert.deepEqual(errors.filter(s=>/shader|webglprogram|styles\/app\.mjs|styles\/interior\.mjs/i.test(s)),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
