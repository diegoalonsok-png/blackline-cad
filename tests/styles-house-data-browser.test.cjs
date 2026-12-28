'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles optional House Data Sheet stays on every current view and exports', {timeout:240000},async t=>{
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
  const ready=()=>until('window.STYLES_APP.last&&document.querySelector("#sheet svg")');
  const state=()=>ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H,scale:STYLES_APP.last.scale??null,svg:STYLES_APP.last.svg,meta:STYLES_APP.last.houseData||null,pressed:document.querySelector("#house-data-sheet").getAttribute("aria-pressed"),note:document.querySelector("#house-data-page").textContent,tables:document.querySelectorAll("#sheet [data-house-table]").length,dialogs:document.querySelectorAll("#styles-sheet-dialog").length})');
  const click=()=>ev('document.querySelector("#house-data-sheet").click();true');
  const on=()=>until('STYLES_APP.last?.houseData&&document.querySelector("#sheet [data-styles-house-data]")');
  const off=()=>until('STYLES_APP.last&&!STYLES_APP.last.houseData&&!document.querySelector("#sheet [data-styles-house-data]")');
  await ev('(()=>{const p=document.querySelector("#page"),s=document.querySelector("#scale");p.value="a3p";p.dispatchEvent(new Event("change"));s.value="50";s.dispatchEvent(new Event("change"));return true})()');
  await ready();
  const names=['Colour plan','Plan in perspective, from above','Plan + perspective section','Perspective plan + perspective section'];
  for(const [i,name] of names.entries()){
   if(i){await view(name);await ready();if(i===1)await until('document.querySelector("#sheet svg image")&&document.querySelector("#msg").textContent.includes("ready, drawn by Axo")');else await until('document.querySelector("#sheet [data-section]")')}
   const initial=await state();let expectedScale=initial.scale;assert.equal(initial.meta,null);assert.equal(initial.pressed,'false');assert.equal(initial.W,297);assert.equal(initial.H,420);
   await click();await on();let a=await state();assert.equal(a.dialogs,0);assert.equal(a.pressed,'true');assert.equal(a.tables,5);assert.ok(a.W*a.H>initial.W*initial.H);assert.equal(a.scale,initial.scale);assert.equal(a.meta.baseW,initial.W);assert.equal(a.meta.baseH,initial.H);assert.ok(a.svg.includes('62.07 m²'));assert.ok(a.svg.includes('75.18 m²'));assert.match(a.svg,/<g data-styles-original-drawing="" data-width-mm="297" data-height-mm="420">/);assert.ok(a.note.includes('PDF'));
   // Reapplying a style or updating a title must not duplicate the table.
   await ev('(()=>{const x=document.querySelector("#title");x.value="TEST HOUSE";x.dispatchEvent(new Event("input"));return true})()');await on();a=await state();assert.equal(a.tables,5);assert.equal((a.svg.match(/data-styles-house-data=/g)||[]).length,1);
   if(i===0||i===3){
    const downloaded=await ev('(async()=>{const saved=URL.createObjectURL,old=HTMLAnchorElement.prototype.click;let blob;URL.createObjectURL=b=>{blob=b;return saved.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};try{document.querySelector("#svg").click();return await blob.text()}finally{URL.createObjectURL=saved;HTMLAnchorElement.prototype.click=old}})()');assert.equal(downloaded,a.svg);
    const print=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');assert.ok(print.includes('data-styles-house-data')&&print.includes('62.07 m²'));const pdf=await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});assert.ok(pdf.data.length>3000);const media=Buffer.from(pdf.data,'base64').toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert.ok(media,'PDF has MediaBox');assert.ok(Math.abs(+media[1]-a.W*72/25.4)<3&&Math.abs(+media[2]-a.H*72/25.4)<3,'PDF uses the enlarged physical paper');
    const png=await ev('(async()=>{const saved=URL.createObjectURL,old=HTMLAnchorElement.prototype.click;try{return await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error("PNG timeout")),20000);URL.createObjectURL=b=>{if(b.type==="image/png"){clearTimeout(timer);b.arrayBuffer().then(bytes=>{const d=new DataView(bytes);ok({size:b.size,type:b.type,width:d.getUint32(16),height:d.getUint32(20)})},no)}return saved.call(URL,b)};HTMLAnchorElement.prototype.click=function(){};document.querySelector("#png").click()})}finally{URL.createObjectURL=saved;HTMLAnchorElement.prototype.click=old}})()');assert.equal(png.type,'image/png');assert.ok(png.size>10000);assert.ok(Math.abs(png.width/png.height-a.W/a.H)<.002,'PNG uses the enlarged paper ratio');
   }
   if(i===0){
    // Format changes choose a fresh base paper; data grows from that size instead of compounding the previous extension.
    await ev('(()=>{const p=document.querySelector("#page"),s=document.querySelector("#scale");p.value="a4p";p.dispatchEvent(new Event("change"));s.value="auto";s.dispatchEvent(new Event("change"));return true})()');await on();const small=await state();assert.equal(small.meta.baseW,210);assert.equal(small.meta.baseH,297);assert.equal(small.tables,5);
    await ev('(()=>{const b=[...document.querySelectorAll("#show label")].find(x=>x.textContent==="Dimensions").querySelector("input");b.click();document.querySelector("#styles button:nth-child(2)").click();return true})()');await on();assert.equal((await state()).tables,5);
    await ev('(()=>{const b=[...document.querySelectorAll("#show label")].find(x=>x.textContent==="Dimensions").querySelector("input");if(!b.checked)b.click();document.querySelector("#styles button:first-child").click();const p=document.querySelector("#page"),s=document.querySelector("#scale");p.value="a3p";p.dispatchEvent(new Event("change"));s.value="50";s.dispatchEvent(new Event("change"));return true})()');await on();assert.equal((await state()).meta.baseW,297);
   }
   if(i===3){const selected=await ev('(()=>{const s=document.querySelector("#styles-room-scope");const opt=[...s.options].find(q=>!q.textContent.includes("Whole dwelling"));s.value=opt.value;s.dispatchEvent(new Event("change"));return opt.textContent.split(" · ")[0]})()');await on();const room=await state();expectedScale=room.scale;assert.equal(room.tables,5);assert.ok(room.svg.includes('62.07 m²'));const scope=await ev('document.querySelector("#sheet [data-house-table=summary]").textContent');assert.ok(scope.includes(selected.split(" ")[0]),scope);assert.equal(room.dialogs,0)}
   await click();await off();const final=await state();assert.equal(final.W,initial.W);assert.equal(final.H,initial.H);assert.equal(final.scale,expectedScale);assert.equal(final.pressed,'false');assert.equal(final.tables,0);assert.equal(final.dialogs,0);
  }
  // An enabled sheet never exports the old house while a new selection loads.
  await click();await on();await ev('(()=>{const p=document.querySelector("#try");p.value="T-M-030a";p.dispatchEvent(new Event("change"));return true})()');
  assert.equal(await ev('!!STYLES_APP.last'),false);await on();const other=await state();assert.ok(!other.svg.includes('62.07 m²'));const total=await ev('STYLES_APP.scene.rooms.filter(r=>Number.isFinite(r.area)&&r.area>0).reduce((s,r)=>s+r.area,0).toFixed(2)');assert.notEqual(total,'62.07');assert.ok(other.svg.includes(total+' m²'),'new source total matches actual measured rooms');assert.equal(other.tables,5);await click();await off();
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/house-data.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});