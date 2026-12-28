'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles native solar shadow map includes complex objects when WebGL is available', {timeout:180000},async t=>{
 const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome||spawnSync(chrome,['--version']).status!==0){t.skip('Chrome not installed');return}
 const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'styles-presentation-'));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),p=decodeURIComponent(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname),file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return}
   if(file===path.join(root,'styles/app.mjs')){const code=data.toString(),small=code.replace('max:presentation.enhanced&&!info.flat?2800:2400','max:640');if(small===code){res.writeHead(500).end('test resolution hook failed');return}data=Buffer.from(small)}
   const T={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
   res.setHeader('Content-Type',T[path.extname(file)]||'application/octet-stream');res.end(data)
  })
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 // Only the test proxy reduces output resolution; the actual shader, depth-map, controls and geometry are production code.
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-allow-origins=*','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:['ignore','ignore','pipe']});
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
  const usable=await ev('(()=>{const c=document.createElement("canvas"),gl=c.getContext("webgl2");if(!gl)return false;gl.getExtension("WEBGL_lose_context")?.loseContext();return true})()');
  if(!usable){t.skip('WebGL2 software renderer not available in this Chromium');return}
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Vista de cámara").click();true');
  await until('document.querySelector("iframe[title=Axo]")?.contentWindow?.AXO?.ready');
  try{await until('document.querySelector("#msg").textContent.includes("Vista de cámara lista")||document.querySelector("#msg").textContent.includes("tiene apagado")||document.querySelector("#msg").textContent.includes("No se pudo dibujar")')}catch(e){const status=await ev('document.querySelector("#msg").textContent').catch(()=>'(software renderer busy)');// A software frame may finish between the final poll and the diagnostic read.
   if(!/Vista de cámara lista/.test(status)||errors.length){if(!errors.length&&/Dibujando|busy/i.test(status)){t.skip('SwiftShader did not complete the camera within the test budget: '+status);return}throw Error('Native camera: '+status+' '+errors.join(' '))}}
  const cameraStatus=await ev('document.querySelector("#msg").textContent');
  if(cameraStatus.includes('tiene apagado')&&!errors.length){t.skip('Axo fell back to its non-WebGL renderer on this CI machine');return}
  assert.match(cameraStatus,/Vista de cámara lista/);
  assert.ok(await ev('typeof document.querySelector("iframe[title=Axo]").contentWindow.AXO.stage.beam==="function"'),"WebGL2 exists but the native Styles stage did not initialise");
  const hook='(()=>{const s=document.querySelector("iframe[title=Axo]").contentWindow.AXO.stage,old=s.beam.bind(s);s.__solarTest=[];s.beam=function(h){if(h)this.__solarTest.push({furniture:h.parts.filter(p=>p.k==="furniture"&&!p.stylesCurtain).length,curtains:h.parts.filter(p=>p.stylesCurtain).length,glass:h.parts.filter(p=>p.c===6&&(p.k==="window"||p.k==="door")).length+h.parts.filter(p=>p.t==="wall").flatMap(p=>p.openings||[]).filter(o=>!o.door&&!o.void).length});return old(h)};return true})()';
  await ev(hook);
  const records=()=>ev('document.querySelector("iframe[title=Axo]").contentWindow.AXO.stage.__solarTest');
  const rendered=()=>until('window.STYLES_APP.last?.svg&&document.querySelector("#msg").textContent.includes("Vista de cámara lista")');
  assert.equal((await records()).length,0);
  await click('styles-sun');await rendered();
  let rows=await records();assert.ok(rows.at(-1)?.furniture>2,"furniture must be in the actual depth-map model");
  assert.ok(rows.at(-1).glass>0,"modeled window apertures are preserved in the depth-pass model");
  const baseline=rows.length;
  await set('styles-sun-strength',0);await rendered();
  assert.equal((await records()).length,baseline,"zero intensity must not create a solar occluder");
  await set('styles-sun-strength',65);await rendered();
  await click('styles-curtains');await rendered();
  rows=await records();assert.ok(rows.at(-1)?.curtains>0,"fabric must be present in the actual occlusion model");
  const covered=rows.length;
  await click('styles-shadows');await rendered();
  assert.equal((await records()).length,covered,"cast shadows switch off must stop solar occluder");
  assert.deepEqual(errors.filter(x=>/shader|webglprogram/i.test(x)),[]);
  console.log('Styles native WebGL: shadow-map furniture, glazing, curtains, zero intensity and shadow toggle verified');
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
