'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO expanded sheet, individual viewport selection, scale, crop, move and restore', {timeout:420000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'axo-viewport-'));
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},120000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("blackline-axo-auto-set","0")}catch{}'});await call('Emulation.setDeviceMetricsOverride',{width:1240,height:610,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');

  const raw=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','axo-mep-complete-house.json'),'utf8'));
  await ev('AXO.put('+JSON.stringify(raw)+');AXO.ed.see("model");true');
  await until('AXO.model.parts.some(p=>p.lay==="AGUA_FRIA")');
  await ev('document.querySelector("#sheet-auto").click();true');
  await until('document.querySelector("#sheets[open]")?.sheet?.() && document.querySelector("[data-vp=plan0]")');
  const run=fn=>ev('(()=>{const d=document.querySelector("#sheets"),q=s=>d.querySelector(s),all=s=>[...d.querySelectorAll(s)],box=e=>e.getBoundingClientRect();'+fn+'})()');
  const click=s=>run('q('+JSON.stringify(s)+').click();return true');
  const choose=id=>run('const p=q(".vpTools select"); p.value='+JSON.stringify(id)+';p.dispatchEvent(new Event("change"));return true');
  const size=()=>run('return [d.clientWidth,d.clientHeight,q(".bsView").clientWidth,q(".bsView").clientHeight]');
  const footer=()=>run('return box(q("footer")).height');
  const rect=id=>run('const r=all("[data-vp]").find(e=>e.dataset.vp==='+JSON.stringify(id)+');return ["x","y","width","height"].map(k=>+r.getAttribute(k))');
  const initial=await size();
  const originalFooter=await footer();
  await run('window.beforeDrawing=d.sheet().svg;window.beforeModel=JSON.stringify(AXO.spec);return true');
  await click('.blZoom button:nth-of-type(2)');await click('.blZoom button:nth-of-type(2)');
  await click('.vpExpand');
  const expanded=await size();
  console.log({initial,expanded});
  assert.ok(expanded[0]>=1238&&expanded[1]>=608&&expanded[3]>initial[3]+70);
  const ids=await run('return all(".vpTools option").map(e=>e.value).filter(Boolean)');
  assert.ok(ids.includes('plan0')&&ids.length>2);
  assert.deepEqual(ids.slice().sort(),(await run('return all("[data-vp]").map(e=>e.dataset.vp)')).sort());
  for(const id of ids){
   await choose(id);
   const check=await run('const panel=box(q(".vpDock .vpCard")),v=box(q(".bsView")),r=box(all("[data-vp]").find(e=>e.dataset.vp===q(".vpTools select").value));return [panel.left>=v.right-1,r.left>=v.left-2&&r.right<=v.right+2&&r.top>=v.top-2&&r.bottom<=v.bottom+2]');
   assert.deepEqual(check,[true,true],'accessible frame and separate panel for '+id)
  }
  assert.equal(await run('return d.sheet().svg===window.beforeDrawing'),true,'navigation does not affect print');
  await click('.vpExpand');assert.deepEqual(await size(),initial,'restore without edits');
  await click('.vpExpand');
  await choose('plan0');
  await until('document.querySelectorAll("#sheets [data-h]").length===8');
  assert.ok(await run('return parseInt(q(".blZoom output").textContent)>100'));
  const before=await rect('plan0'),other=ids.find(id=>id!=='plan0'),untouched=await rect(other);
  await run('const a=k=>q("[data-vp-dimension="+k+"]");a("x").value=+a("x").value+2;a("w").value=+a("w").value-5;q(".vpFrame button").click();return true');
  const sized=await rect('plan0');
  assert.ok(Math.abs(sized[0]-before[0]-2)<.02&&Math.abs(sized[2]-before[2]+5)<.02);
  assert.deepEqual(await rect(other),untouched);
  const changed=await run('const s=q("[data-viewport-scale]"),k=s.value,option=[...s.options].find(e=>+e.value>+k);if(!option)return false;s.value=option.value;s.dispatchEvent(new Event("change"));return q("[data-viewport-scale]").value===option.value');
  assert.equal(changed,true,'per-viewport scale');
  assert.deepEqual(await rect(other),untouched);
  await click('[data-vp-pan]');assert.equal(await run('return q("[data-vp-pan]").ariaPressed'),'true');
  await click('[data-vp-pan]');
  await click('.vpTools button:nth-of-type(2)');assert.notEqual(await run('return q(".vpTools select").value'),'plan0');
  await click('.vpTools button:first-child');assert.equal(await run('return q(".vpTools select").value'),'plan0');
  assert.equal(await run('return !/data-vp-ui|vpTools|vpCard|vpFrame/.test(d.sheet().svg)&&JSON.stringify(AXO.spec)===window.beforeModel'),true);
  await click('.vpExpand');
  // Changing print scale can reflow the sheet summary by a line. The preview
  // must fill exactly the space left by that summary in the restored dialog.
  const restored=await size();
  assert.deepEqual(restored.slice(0,3),initial.slice(0,3));
  assert.ok(Math.abs(restored[3]+await footer()-initial[3]-originalFooter)<=1);
  assert.ok(await run('return box(q("footer button")).height>0&&box(q(".bsForm")).height>0'));
  await click('.vpExpand');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});
  await choose('plan0');
  await until('document.querySelector(".vpDock").getBoundingClientRect().top>=document.querySelector(".bsView").getBoundingClientRect().bottom-1');
  const responsive=await run('return {scroll:d.scrollWidth,width:d.clientWidth,view:q(".bsView").clientHeight,dock:q(".vpDock").clientHeight,buttons:[...d.querySelectorAll(".vpClipboard button")].map(b=>({width:b.clientWidth,overflow:b.scrollWidth>b.clientWidth+1,visible:box(b).height>0,label:b.textContent}))}');console.log("Responsive sheet",JSON.stringify(responsive));assert.ok(responsive.scroll<=responsive.width+1&&responsive.view>210&&responsive.dock>150,JSON.stringify(responsive));assert.equal(responsive.buttons.length,6);assert.match(responsive.buttons.at(-1).label,/Seleccionar grupo|Select group/i);assert.ok(responsive.buttons.every(b=>b.width>35&&!b.overflow&&b.visible),JSON.stringify(responsive));
  await run('d.dispatchEvent(new Event("cancel",{cancelable:true}));return true');
  assert.equal(await run('return d.open&&!d.classList.contains("vpExpanded")'),true);
  assert.deepEqual(errors,[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
