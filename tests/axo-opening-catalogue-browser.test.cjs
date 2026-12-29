'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: AXO browse whole door/window catalogue through actual hosted opening and replace without resizing', {timeout:240000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cad-a1-handoff-'));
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  const connect=async target=>{ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});ws.addEventListener('message',handle);await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false})};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/axo/?lang=es'});await until('window.AXO?.ready');
  await ev(`AXO.put({type:'blank',ground:'none',extra:[{o:'wall',p:{w:6,h:2.7,t:.2}},{o:'door',x:-1.5,p:{w:.9,h:2.1}},{o:'window',x:1.3,p:{w:1.2,h:1.2,sill:.9}}]});AXO.ed.see('front');document.querySelector('.bim-palette button[title=\"Cerrar\"]')?.click();true`);
  await until('Math.abs(AXO.stage.el)<.2&&Math.abs(Math.sin(AXO.stage.az*Math.PI/180))<.005&&Math.cos(AXO.stage.az*Math.PI/180)>.99');
  const clickOpening=async (x,z,side='right')=>{
   const pt=await ev('AXO.stage.screen('+x+',0,'+z+')');assert.ok(pt&&pt.length>=2);
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x:pt[0],y:pt[1],button:side,buttons:side==='right'?2:1,clickCount:1});
   await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt[0],y:pt[1],button:side,buttons:0,clickCount:1});
  };

  const openCatalogue=async(x,z,kind,count)=>{await clickOpening(x,z);await until('!document.querySelector("#openmenu").hidden');assert.ok(await ev('document.querySelector("#openmenu").textContent.includes('+JSON.stringify(kind)+')'));await ev('[...document.querySelectorAll("#openmenu button")].find(q=>q.textContent.includes("Cambiar familia / tipo BIM")).click();true');await until('document.querySelector("dialog.bim-palette[open]")');const r=await ev('({count:document.querySelector("dialog.bim-palette .bim-pages span").textContent,tiles:document.querySelectorAll("dialog.bim-palette .bim-tiles button").length})');assert.ok(r.count.endsWith("/ "+count),r.count);assert.equal(r.tiles,12)};
  const filter=(label,value)=>ev('(()=>{const n=[...document.querySelectorAll("dialog.bim-palette [aria-label]")].find(x=>x.getAttribute("aria-label")==='+JSON.stringify(label)+');n.value='+JSON.stringify(value)+';n.dispatchEvent(new Event(n.tagName==="SELECT"?"change":"input",{bubbles:true}));return true})()');
  await openCatalogue(-1.5,1.0,"Cambiar puerta",603);
  await filter('Apertura','pivot');await filter('Acabado','white');await filter('Ancho (m)','1.2');await filter('Alto (m)','2.4');
  const door='door:bl-carp3-pivot-white-plain';
  // Pivot excludes louver; seven compatible patterns are generated per finish.
  assert.equal(await ev('document.querySelectorAll("dialog.bim-palette [data-model-id]").length'),7);
  assert.ok(await ev('document.querySelector("dialog.bim-palette [data-model-id=\\\"'+door+'\\\"] svg polygon").getAttribute("points").length>5'));
  await ev('document.querySelector("dialog.bim-palette [data-model-id=\\\"'+door+'\\\"]").click();true');
  await until('AXO.spec.extra[1].p.st==="bl-carp3-pivot-white-plain"');
  assert.deepEqual(await ev('({x:AXO.spec.extra[1].x,w:AXO.spec.extra[1].p.w,h:AXO.spec.extra[1].p.h})'),{x:-1.5,w:.9,h:2.1});
  await clickOpening(-1.5,1.0);await until('!document.querySelector("#openmenu").hidden');await ev('[...document.querySelectorAll("#openmenu button")].find(q=>q.textContent==="Editar parámetros y familia").click();true');
  await until('document.querySelector("#edit input[aria-label=Ancho]")');
  await ev('(()=>{const f=document.querySelector("#edit input[aria-label=Ancho]");f.value="1,20";f.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await until('AXO.spec.extra[1].p.w===1.2');assert.ok(await ev('AXO.model.parts.find(p=>p.t==="wall").openings.some(o=>o.own===2&&Math.abs(o.w-1.2)<.001)'));
  await ev('AXO.ed.see("front");true');await until('Math.abs(AXO.stage.el)<.2');
  await openCatalogue(1.3,1.4,"Cambiar ventana",375);await filter('Apertura','sash');await filter('Acabado','black');await filter('Ancho (m)','1');await filter('Alto (m)','1.4');
  const win='window:bl-carp3-sash-black-plain';assert.equal(await ev('document.querySelectorAll("dialog.bim-palette [data-model-id]").length'),4);
  await ev('document.querySelector("dialog.bim-palette [data-model-id=\\\"'+win+'\\\"]").click();true');
  await until('AXO.spec.extra[2].p.st==="bl-carp3-sash-black-plain"');
  assert.deepEqual(await ev('({x:AXO.spec.extra[2].x,w:AXO.spec.extra[2].p.w,h:AXO.spec.extra[2].p.h,sill:AXO.spec.extra[2].p.sill})'),{x:1.3,w:1.2,h:1.2,sill:.9});assert.equal(await ev('AXO.spec.extra.length'),3);
  assert.ok(await ev('AXO.model.parts.find(p=>p.t==="wall").openings.some(o=>o.own===3&&o.st==="bl-carp3-sash-black-plain"&&Math.abs(o.w-1.2)<.001)'));
  assert.deepEqual(errors.filter(e=>/carpinteria|paleta|openings\.js/i.test(e)),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
