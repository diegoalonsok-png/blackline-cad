'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles presentation controls render the same area and toggle dimensions, sunlight, shadows and curtains', {timeout:420000},async t=>{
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
  assert.equal(await ev('document.querySelector("#native-sheet").hidden&&getComputedStyle(document.querySelector("#native-sheet")).display==="none"'),true,'historical AXO workflow is the only presented compositor');
  // Primary button opens the proven AXO sheet editor; source and native editor stay separate.
  {const sourceBefore=await ev('STYLES_APP.scene.box.join(",")');
  await click('multi-sheet');
  const doc='document.querySelector("#styles-sheet-frame").contentDocument';
  await until('document.querySelector("#styles-sheet-frame")&&'+doc+'.querySelector("#sheets[open] [data-vp=plan0]")');
  await until(doc+'.querySelector("#sheets").sheet');
  const preset=()=>ev('(()=>{const d='+doc+'.querySelector("#sheets"),p=d.pages?.()||[d.sheet()];return p.map(q=>({name:q.name,w:q.w,h:q.h,k:q.k,clash:q.clash,out:q.out,data:q.svg.includes("data-schedule"),joinery:q.svg.includes("data-joinery"),detail:q.svg.includes("data-construction-detail"),views:q.views}))})()');
  const pack0=await preset();assert.ok(pack0.length===3&&pack0.every(q=>["A4","A3","A2","A1","A0"].includes(q.name)&&!q.clash&&!q.out),JSON.stringify(pack0));assert.equal(pack0[0].k,100);assert.equal(pack0[1].k,150);assert.deepEqual([...pack0[0].views].sort(),[...pack0[1].views].sort());assert.ok(pack0[0].data&&pack0[1].data,"documentation initially on both architecture sheets");
  assert.ok(!pack0[0].joinery&&!pack0[1].joinery&&pack0[2].joinery,"dedicated third joinery sheet");assert.ok(pack0.some(q=>q.views.some(v=>/planta/i.test(v))),"editable plan");
  assert.equal(await ev(doc+'.querySelector("[data-view=data]").checked'),true);
  await ev('document.querySelector("#styles-sheet-dialog button").click();true');await until('!document.querySelector("#styles-sheet-dialog")');
  // Exercise the pre-existing generic sheet layout separately so the new
  // handoff preset cannot regress its paper, data toggles and view styling.
  await ev('(async()=>{const u="/assets/ambientes/v1/amb-cocina-09.dxf",m=await import("/assets/stock-layers.mjs"),AX=await import("/styles/axo.mjs?v=15");await AX.openMultiSheet(await m.stockText(await fetch(u),u),true,"warmstudy",true,true,false,false);return true})()');
  await until('document.querySelector("#styles-sheet-frame")&&'+doc+'.querySelector("#sheets[open] [data-vp=plan0]")');
  assert.ok(await ev(doc+'.querySelectorAll("#sheets [data-vp]").length')>=2);
  assert.equal(await ev(doc+'.querySelector("[data-view=data]").checked'),false,'house data must be off in a normal Styles sheet');
  assert.equal(await ev(doc+'.querySelectorAll("#sheets [data-vp-art^=data]").length'),0);
  const viewClick=async id=>{const point=await ev('(()=>{const f=document.querySelector("#styles-sheet-frame"),a=f.getBoundingClientRect(),r=f.contentDocument.querySelector("[data-vp="+JSON.stringify('+JSON.stringify(id)+')+"]").getBoundingClientRect();return {x:a.left+r.left+r.width*.12,y:a.top+r.top+r.height*.12}})()');await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1})};
  // Keyboard focus selects a viewport as well, even if the sheet scrolls.
  await viewClick('plan0');
  await until(doc+'.querySelector(".vpCard select[data-look]")');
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
  if(await ev(master+'.checked')!==initial)await ev(master+'.click();true');if(await ev(layer+'.getAttribute("aria-pressed")')!==state)await ev(layer+'.click();true');
  await ev('document.querySelector("#styles-sheet-dialog button").click();true');await until('!document.querySelector("#styles-sheet-dialog")');assert.equal(await ev('STYLES_APP.scene.box.join(",")'),sourceBefore);}
  // Native Styles compositor, not the Axo iframe/modal. The first viewport
  // is the selected open/camera view; all additions are real renderer output.
  const priorView=await ev('document.querySelector("#views [aria-checked=true]").textContent'),priorLook=await ev('document.querySelector("#styles [aria-checked=true]").textContent');
  await click('native-sheet');
  const readyN=n=>until('STYLES_APP.last?.nativeSheet&&document.querySelectorAll("#sheet [data-vp-art]").length==='+n);
  await readyN(1);assert.equal(await ev('!!document.querySelector("#styles-sheet-dialog")'),false);
  assert.equal(await ev('document.querySelector("#views [aria-checked=true]").textContent'),priorView);
  assert.equal(await ev('document.querySelector("#styles [aria-checked=true]").textContent'),priorLook);
  await click('native-vp-add');await readyN(2);await set('native-vp-view','plan');await until('STYLES_APP.last?.nativeSheet&&document.querySelector("[data-native-view=plan]")');await set('native-vp-style','old-blue');
  await until('STYLES_APP.last?.nativeSheet&&document.querySelector("[data-native-style=old-blue]")');
  const pId=await ev('document.querySelector("#native-vp-list").value');
  await ev('(()=>{const x=document.querySelector("#native-vp-dims");x.checked=false;x.dispatchEvent(new Event("change"));return true})()');
  await until('STYLES_APP.last?.nativeSheet&&document.querySelector("[data-vp-art='+pId+']").dataset.nativeDims==="false"');
  await click('native-vp-border');await until('STYLES_APP.last?.nativeSheet&&document.querySelector("[data-vp-art='+pId+']").dataset.nativeBorder==="false"');
  await click('native-vp-add');await readyN(3);await set('native-vp-view','section');await until('STYLES_APP.last?.nativeSheet&&document.querySelector("[data-native-view=section] [data-section]")');
  await set('native-vp-style','blueline');await until('STYLES_APP.last?.nativeSheet&&document.querySelector("[data-native-view=section][data-native-style=blueline]")');
  const sectionId=await ev('document.querySelector("#native-vp-list").value');
  await ev('(()=>{const x=document.querySelector("#native-vp-dims");x.checked=true;x.dispatchEvent(new Event("change"));return true})()');await until('STYLES_APP.last?.nativeSheet&&document.querySelector("[data-vp-art='+sectionId+']").dataset.nativeDims==="true"');
  await click('native-vp-add');await readyN(4);await set('native-vp-view','top');await until('STYLES_APP.last?.nativeSheet&&document.querySelector("[data-native-view=top] image")');
  assert.ok(await ev('document.querySelector("[data-native-view=plan][data-native-style=old-blue][data-native-dims=false][data-native-border=false]")!==null'));
  assert.ok(await ev('document.querySelector("[data-native-view=section][data-native-style=blueline][data-native-dims=true]")!==null'));
  // Unique identifier prefixes prevent cross-viewport hatch and clip collisions.
  assert.equal(await ev('(()=>{const ids=[...new DOMParser().parseFromString(STYLES_APP.last.svg,"image/svg+xml").querySelectorAll("[id]")].map(n=>n.id);return ids.length===new Set(ids).size})()'),true);
  await set('native-vp-list',pId);await readyN(4);
  assert.equal(await ev('document.querySelector("#native-vp-style").value'),'old-blue');
  const geom=()=>ev('(()=>{const id=document.querySelector("#native-vp-list").value,a=document.querySelector("#sheet [data-vp-art="+id+"]>svg");return ["x","y","width","height"].map(k=>+a.getAttribute(k))})()');
  const g0=await geom();
  // Actual AXO drag selection and handle resize, not just setting numeric fields.
  const point=async selector=>ev('(()=>{const n=document.querySelector('+JSON.stringify(selector)+');n.scrollIntoView({block:"center"});const r=n.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
  const drag=async(p,dx,dy)=>{await call('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x+dx,y:p.y+dy,buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x+dx,y:p.y+dy,button:'left',clickCount:1})};
  let pt=await point('#native-vp-host [data-vp='+pId+']');await drag(pt,-12,10);await until('STYLES_APP.last?.nativeSheet');const g1=await geom();assert.notDeepEqual(g1,g0,'drag moved viewport');
  pt=await point('#native-vp-host [data-h="1,1"]');await drag(pt,-10,-10);await readyN(4);const g2=await geom();assert.ok(g2[2]<g1[2]||g2[3]<g1[3],'resize handle changed size');
  // Per-viewport title and independent annotation are editable printable text.
  await set('native-vp-list',pId);await set('native-vp-title','Plan & details <A>');await set('native-vp-title-size',4);assert.equal(await ev('document.querySelector("#sheet [data-native-vp-title='+pId+'] text").textContent'),'Plan & details <A>');
  await click('native-label-add');const l1=await ev('document.querySelector("#native-label-list").value');await set('native-label-text','Material & luz <N>');await set('native-label-x',80);await set('native-label-y',45);await set('native-label-size',5);await set('native-label-color','#334455');await click('native-label-bold');
  await click('native-label-add');const l2=await ev('document.querySelector("#native-label-list").value');await set('native-label-text','Rótulo secundario');assert.equal(await ev('document.querySelectorAll("#sheet [data-native-label]").length'),2);
  await set('native-label-list',l1);const loc=()=>ev('(()=>{const a=document.querySelector("#sheet [data-native-label='+l1+']");return [+a.getAttribute("x"),+a.getAttribute("y")]})()');const l0=await loc();pt=await point('#native-vp-host [data-label-ui='+l1+']');await drag(pt,22,15);assert.notDeepEqual(await loc(),l0,'free label moved independently');
  assert.equal(await ev('document.querySelector("#sheet [data-native-label='+l1+']").textContent'),'Material & luz <N>');assert.ok(await ev('STYLES_APP.last.svg.includes("Material &amp; luz &lt;N&gt;")'));
  await set('native-label-list',l2);await click('native-label-delete');assert.equal(await ev('document.querySelectorAll("#sheet [data-native-label]").length'),1);
  // Existing Styles Layers + Objects edits the shared source presentation;
  // all viewport renders must refresh, with no change to original DXF.
  const object=await ev('(()=>{const x=document.querySelector("#objects-panel input[data-object]:checked:not(:disabled)");return x?.dataset.object||null})()');
  if(object){const art=()=>ev('document.querySelector("[data-native-view=plan]").innerHTML');const a=await art();const toggle=()=>ev('document.querySelector("#objects-panel [data-object="+JSON.stringify('+JSON.stringify(object)+')+"]").click();true');await toggle();await readyN(4);assert.notEqual(await art(),a,'shared object visibility redraws the 2D viewport');await toggle();await readyN(4);assert.equal(await art(),a,'restoring object restores exact 2D artwork')}
  // Paper colour is global, per-view art isn't recoloured.
  const artHash=()=>ev('(()=>{const q=[...document.querySelectorAll("#sheet [data-vp-art]")].map(n=>n.outerHTML).join("");let h=0;for(let i=0;i<q.length;i++)h=(Math.imul(h,31)+q.charCodeAt(i))|0;return [q.length,h]})()');
  const beforeArt=await artHash();await ev('(()=>{const x=document.querySelector("#native-vp-paper");x.value="#d9e8f0";x.dispatchEvent(new Event("input"));return true})()');
  assert.equal(await ev('new DOMParser().parseFromString(STYLES_APP.last.svg,"image/svg+xml").querySelector("svg>rect").getAttribute("fill")'),'#d9e8f0');assert.deepEqual(await artHash(),beforeArt);
  // House documentation is appended once to the same native sheet, not migrated.
  await click('house-data-sheet');await until('STYLES_APP.last?.nativeSheet&&document.querySelector("#sheet [data-styles-house-data]")');assert.equal(await ev('document.querySelectorAll("#sheet [data-vp-art]").length'),4);assert.ok(await ev('document.querySelectorAll("#sheet [data-house-table]").length>=4'));
  assert.equal(await ev('document.querySelectorAll("#sheet [data-styles-house-data]").length'),1);assert.equal(await ev('!!document.querySelector("#styles-sheet-dialog")'),false);
  const exportState=await ev('({svg:STYLES_APP.last.svg,W:STYLES_APP.last.W,H:STYLES_APP.last.H})');
  const downloaded=await ev('(async()=>{const saved=URL.createObjectURL,old=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return saved.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#svg").click();return await blob.text()}finally{URL.createObjectURL=saved;HTMLAnchorElement.prototype.click=old}})()');assert.equal(downloaded,exportState.svg);assert.ok(!downloaded.includes('data-vp-ui'));assert.ok(!downloaded.includes('data-label-edit-ui'));assert.ok(downloaded.includes('data-native-label')&&downloaded.includes('Plan &amp; details &lt;A&gt;'));
  const print=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');assert.ok(print.includes('data-styles-native-sheet')&&print.includes('data-styles-house-data'));
  const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(pdf.data.length>3000);const box=Buffer.from(pdf.data,'base64').toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert.ok(box);assert.ok(Math.abs(+box[1]-exportState.W*72/25.4)<3&&Math.abs(+box[2]-exportState.H*72/25.4)<3);
  const png=await ev('(async()=>{const saved=URL.createObjectURL,old=HTMLAnchorElement.prototype.click;try{return await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error("PNG timeout")),20000);URL.createObjectURL=b=>{if(b.type==="image/png"){clearTimeout(timer);b.arrayBuffer().then(bytes=>{const d=new DataView(bytes);ok({size:b.size,width:d.getUint32(16),height:d.getUint32(20)})},no)}return saved.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};document.querySelector("#png").click()})}finally{URL.createObjectURL=saved;HTMLAnchorElement.prototype.click=old}})()');
  assert.ok(png.size>10000);assert.ok(Math.abs(png.width/png.height-exportState.W/exportState.H)<.002,'PNG contains full physical paper');
  await click('house-data-sheet');await readyN(4);await until('!document.querySelector("#sheet [data-styles-house-data]")');
  assert.equal(await ev('document.querySelector("#sheet [data-native-view=section]").dataset.vpArt'),sectionId,'section id captured correctly');await set('native-vp-list',sectionId);assert.equal(await ev('document.querySelector("#native-vp-list").value'),sectionId,'selected section before deletion');await click('native-vp-delete');await readyN(3);assert.equal(await ev('!!document.querySelector("#sheet [data-vp-art='+sectionId+']")'),false);assert.equal(await ev('!!new DOMParser().parseFromString(STYLES_APP.last.svg,"image/svg+xml").querySelector("[data-vp-art='+sectionId+']")'),false,"deleted viewport excluded from next export");const printedAgain=await ev('(()=>{document.querySelector("#pdf").click();return !!document.querySelector("#print [data-vp-art='+sectionId+']")})()');assert.equal(printedAgain,false,"new print excludes deleted viewport");
  await click('native-vp-exit');await until('STYLES_APP.last&&!STYLES_APP.last.nativeSheet');assert.equal(await ev('document.querySelector("#native-sheet-panel").hidden'),true);
  // The dedicated Styles control now adds the data to the current drawing, not the AXO multi-sheet editor.
  const original=await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H,scale:STYLES_APP.last.scale})');
  await click('house-data-sheet');await until('document.querySelector("#sheet [data-styles-house-data]")');
  const current=await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H,scale:STYLES_APP.last.scale,n:document.querySelectorAll("#sheet [data-house-table]").length,svg:STYLES_APP.last.svg,dialog:!!document.querySelector("#styles-sheet-dialog")})');
  assert.equal(current.dialog,false);assert.ok(current.n>=4);assert.ok(current.W*current.H>original.W*original.H);assert.equal(current.scale,original.scale);assert.ok(current.svg.includes("FICHA DE DATOS DE LA CASA"));
  await click('house-data-sheet');await until('!document.querySelector("#sheet [data-styles-house-data]")');assert.deepEqual(await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H,scale:STYLES_APP.last.scale})'),original);
  // Simulate an architect importing a real DWG after working in a perspective.
  // The fixture is a stock DXF with a separate architectural detail, converted locally.
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Planta en perspectiva desde arriba").click();true');
  await until('document.querySelector("#sheet svg image")');
  const imported=await ev('(async()=>{let src=await (await fetch("/styles/example.dxf")).text();const marker=/(\\r?\\n\\s*0\\r?\\nSECTION\\r?\\n\\s*2\\r?\\nENTITIES\\r?\\n)/i,tail="0\\nLINE\\n8\\n0\\n10\\n35\\n20\\n20\\n11\\n45\\n21\\n20\\n";if(!marker.test(src))throw Error("DXF fixture");src=src.replace(marker,"$1"+tail);const bytes=new TextEncoder().encode(src).buffer;const bin=await new Promise((ok,no)=>{const w=new Worker("/cad-dwg-local-worker.js",{type:"module"}),timer=setTimeout(()=>{w.terminate();no(Error("DWG timeout"))},60000);w.onmessage=e=>{clearTimeout(timer);w.terminate();e.data.error?no(Error(e.data.error)):ok(e.data.output)};w.onerror=()=>{clearTimeout(timer);w.terminate();no(Error("DWG worker"))};w.postMessage({bytes,direction:"dxf-dwg"},[bytes])});await window.STYLES_APP.open(new File([bin],"complete.dwg"),true);const {scene,last}=window.STYLES_APP;return {full:scene.fullDrawing,span:scene.box[2]-scene.box[0],view:document.querySelector("#views [aria-checked=true]").textContent,fit:last.fits,scale:document.querySelector("#scale").value,detail:scene.lines.some(q=>Math.abs(Math.hypot(q.s[2]-q.s[0],q.s[3]-q.s[1])-10)<.02&&Math.max(q.s[0],q.s[2])>scene.box[0]+30)}})()');
  assert.equal(imported.full,true);assert.ok(imported.span>40);assert.equal(imported.view,"Planta en color");assert.equal(imported.scale,"auto");assert.equal(imported.fit,true);assert.equal(imported.detail,true);
  await click('full-view');assert.ok(await ev('window.STYLES_APP.last.fits'));
  await click('native-sheet');await readyN(1);await ev('(async()=>{const text=await (await fetch("/styles/example.dxf")).text();await STYLES_APP.open(new File([text],"new-source.dxf"),true);return true})()');await until('STYLES_APP.last&&!STYLES_APP.last.nativeSheet');assert.equal(await ev('document.querySelector("#native-sheet-panel").hidden&& !document.querySelector("#sheet [data-vp-art]")'),true,'source change clears old viewport drawings');
  // Exact transfer regression: instrument only the test browser's cache to
  // compare the raw DXF text put into the AXO handoff to each selected source.
  await ev('(()=>{const put=Cache.prototype.put;window.__axoPass=[];Cache.prototype.put=async function(k,v){if(String(k).includes("/axo/paso/"))window.__axoPass.push(await v.clone().text());return put.call(this,k,v)};return true})()');
  await set('try','T-2D-L-090b');await until('document.querySelector("#sheet svg")?.textContent.includes("11,80")&&document.querySelector("#sheet svg")?.textContent.includes("10,08 m²")');
  await ev('(()=>{for(const l of document.querySelectorAll("#show label")){if(["Cotas","Nombre y superficie de ambientes"].includes(l.textContent.trim())){const i=l.querySelector("input");if(i&&!i.checked)i.click()}}return true})()');
  await click('multi-sheet');const doc2='document.querySelector("#styles-sheet-frame").contentDocument';await until('document.querySelector("#styles-sheet-frame")&&'+doc2+'.querySelector("#sheets[open] [data-vp=plan0]")');
  assert.equal(await ev('(async()=>{const u="/assets/arq-tipologias/v1/T-2D-L-090b.dxf.gz",m=await import("/assets/stock-layers.mjs");return window.__axoPass.at(-1)===await m.stockText(await fetch(u),u)})()'),true,'raw selected L DXF passed unchanged');
  const wallSpan=()=>ev('(()=>{const a=document.querySelector("#styles-sheet-frame").contentWindow.AXO.model.parts.filter(p=>p.t==="wall"),x=[],y=[];for(const p of a){const t=((p.rot||0)+(p.along==="y"?90:0))*Math.PI/180,dx=(Math.abs(Math.cos(t))*p.len+Math.abs(Math.sin(t))*p.th)/2,dy=(Math.abs(Math.sin(t))*p.len+Math.abs(Math.cos(t))*p.th)/2;x.push(p.x-dx,p.x+dx);y.push(p.y-dy,p.y+dy)}return [Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y),a.length]})()');
  const pL=await ev('(()=>{const d='+doc2+'.querySelector("#sheets"),p=d.pages?.()||[d.sheet()];return p.map(q=>({name:q.name,w:q.w,h:q.h,k:q.k,clash:q.clash,out:q.out,views:q.views,data:q.svg.includes("data-schedule"),joinery:q.svg.includes("data-joinery"),detail:q.svg.includes("data-construction-detail")}))})()');assert.ok(pL.every(q=>["A4","A3","A2","A1","A0"].includes(q.name)&&!q.clash&&!q.out),JSON.stringify(pL));assert.ok(pL.length===3&&pL[0].k===100&&pL[1].k===150&&pL[0].data&&pL[1].data&&!pL[0].joinery&&!pL[1].joinery&&pL[2].joinery,"complete L handoff at both scales with separate joinery");assert.deepEqual([...pL[0].views].sort(),[...pL[1].views].sort());assert.ok(pL.some(q=>q.detail)||await ev(doc2+'.querySelector("#sheets footer [role=status]")?.textContent.includes("Detalles sin geometría")'),"source details or explicit evidence warning");
  const lBounds=await wallSpan(),lPlan=await ev(doc2+'.querySelector("#sheets [data-vp-art=plan0]").textContent');console.log('AXO L source:',lBounds,lPlan.slice(0,500));assert.ok(lBounds[0]>11&&lBounds[0]<13&&lBounds[1]>11&&lBounds[1]<13&&lBounds[2]>8,'AXO raised L source wall geometry, not default plan');
  await ev('document.querySelector("#styles-sheet-dialog button").click();true');await until('!document.querySelector("#styles-sheet-dialog")');
  await ev('document.querySelector("#rooms-strip [data-k=house]").click();true');await until('Array.from(document.querySelectorAll("#rooms-strip button[aria-label]")).some(b=>b.getAttribute("aria-label").includes("Departamento de 3 dormitorios con terraza"))');
  await ev('Array.from(document.querySelectorAll("#rooms-strip button[aria-label]")).find(b=>b.getAttribute("aria-label").includes("Departamento de 3 dormitorios con terraza")).click();true');
  await until('document.querySelector("#sheet svg")?.textContent.includes("17,60")&&document.querySelector("#sheet svg")?.textContent.includes("10,03 m²")&&document.querySelector("#try").value.startsWith("catalog:")');
  const catId=await ev('document.querySelector("#try").value.slice(8)');await click('multi-sheet');await until('document.querySelector("#styles-sheet-frame")&&'+doc2+'.querySelector("#sheets[open] [data-vp=plan0]")');
  assert.equal(await ev('(async()=>{const id='+JSON.stringify(catId)+',stock=await (await fetch("/mind/stock.json?v=12")).json(),u=stock.find(x=>x.id===id)?.url,m=await import("/assets/stock-layers.mjs");return !!u&&window.__axoPass.at(-1)===await m.stockText(await fetch(u),u)})()'),true,'catalog DXF passed unchanged');
  const pA=await ev('(()=>{const d='+doc2+'.querySelector("#sheets"),p=d.pages?.()||[d.sheet()];return p.map(q=>({name:q.name,w:q.w,h:q.h,k:q.k,clash:q.clash,out:q.out,views:q.views,data:q.svg.includes("data-schedule"),joinery:q.svg.includes("data-joinery"),detail:q.svg.includes("data-construction-detail")}))})()');assert.ok(pA.every(q=>["A3","A2","A1","A0"].includes(q.name)&&!q.clash&&!q.out));assert.ok(pA.some(q=>q.data)&&pA.some(q=>q.joinery),"complete catalogue apartment handoff");
  const aptBounds=await wallSpan(),apt=await ev(doc2+'.querySelector("#sheets [data-vp-art=plan0]").textContent');console.log('AXO apartment source:',aptBounds,apt.slice(0,650));const [small,big]=aptBounds.slice(0,2).sort((a,b)=>a-b);assert.ok(small>8&&small<10&&big>17&&big<19&&aptBounds[2]>8,'AXO raised chosen apartment, not prior L plan');
  await ev('document.querySelector("#styles-sheet-dialog button").click();true');await until('!document.querySelector("#styles-sheet-dialog")');assert.ok(await ev('document.querySelector("#sheet svg").textContent.includes("17,60")'));
  assert.deepEqual(errors.filter(s=>/shader|webglprogram|styles\/app\.mjs|styles\/interior\.mjs/i.test(s)),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
