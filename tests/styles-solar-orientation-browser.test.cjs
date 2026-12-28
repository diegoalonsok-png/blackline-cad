'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Styles north and manual solar angle change real openings, preserve source and export perspective sheets', {timeout:240000},async t=>{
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
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const change=(id,v)=>ev('(()=>{const el=document.querySelector("#'+id+'");el.value='+JSON.stringify(String(v))+';el.dispatchEvent(new Event("change"));return true})()');

  const validImage=()=>ev('(async()=>{const img=new Image(),u=URL.createObjectURL(new Blob([window.STYLES_APP.last.svg],{type:"image/svg+xml"}));try{img.src=u;await img.decode();return img.naturalHeight>0}finally{URL.revokeObjectURL(u)}})()');
  assert.equal(await validImage(),true,'2D colour-plan SVG with north and entrance symbols decodes');
  await change('try','amb-cocina-09');
  await until('window.STYLES_APP.scene?.rooms?.length&&document.querySelector("#try").value==="amb-cocina-09"&&window.STYLES_APP.last?.svg?.includes("15.00 m²")');
  await view('Perspective plan + perspective section');
  await until('document.querySelector("#styles-north-visible")&&document.querySelector("#sheet [data-styles-north]")');
  const state=()=>ev('(()=>{const svg=document.querySelector("#sheet svg"),g=svg.querySelector("[data-manual-sun]"),a=svg.querySelector("[data-styles-north]");return {box:window.STYLES_APP.scene.box,svg:svg.outerHTML,angle:g?.getAttribute("data-sun-world-angle"),count:Number(g?.getAttribute("data-sun-apertures")),north:a?.outerHTML,hasSun:!!svg.querySelector("[data-sun-core], [data-solar-face-light]"),az:document.querySelector("#styles-sun-azimuth")?.value}})()');
  assert.equal(await validImage(),true,'section SVG decodes with North symbol');
  const original=await state();assert.ok(original.svg.includes('15.00 m²'));assert.ok(original.north);assert.ok(original.svg.includes('data-section-mark'));
  if(!await ev('document.querySelector("#styles-sun").checked'))await click('styles-sun');
  await change('styles-sun-direction','manual');await until('document.querySelector("#styles-sun-azimuth")&&document.querySelector("#sheet [data-manual-sun]")');
  await change('northdeg',0);const angles=[];for(const a of [0,90,180,270]){await change('styles-sun-azimuth',a);angles.push(await state())}
  const i=angles.findIndex(x=>x.count>0),j=angles.findIndex(x=>x.count===0);assert.ok(i>=0&&j>=0,'physical cardinal directions select different apertures');assert.ok(!angles[j].hasSun,'no light on non-facing aperture');assert.deepEqual(angles[i].box,original.box);assert.ok(angles[i].svg.includes('15.00 m²'));
  await change('styles-sun-azimuth',i*90);await change('northdeg',(j-i+4)%4*90);const rotated=await state();assert.equal(rotated.count,0);assert.equal(Number(rotated.angle),j*90);assert.equal(rotated.az,String(i*90));assert.notEqual(rotated.north,original.north);assert.deepEqual(rotated.box,original.box);
  await change('northdeg',0);await change('styles-sun-azimuth',i*90);await click('styles-level-marks');await click('styles-slabs');const lit=await state();assert.ok(lit.svg.includes('data-section-level-marks'));assert.ok(lit.svg.includes('data-section-slab-note'));
  await change('styles-sun-strength',0);assert.equal((await state()).hasSun,false);await change('styles-sun-strength',65);
  await click('styles-north-visible');assert.equal((await state()).north,undefined);await click('styles-north-visible');
  await view('Plan + perspective section');await until('document.querySelector("#sheet [data-manual-sun]")');assert.equal((await state()).count,angles[i].count);assert.deepEqual((await state()).box,original.box);
  // SVG and printable PDF use actual angle and north mark, not just controls.
  const folder=path.join(temp,'downloads');fs.mkdirSync(folder);await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:folder});await click('svg');let filename;for(let j=0;j<100;j++){filename=fs.readdirSync(folder).find(n=>n.endsWith('.svg'));if(filename)break;await sleep(60)}
  assert.ok(filename,'SVG download missing');const svg=fs.readFileSync(path.join(folder,filename),'utf8');assert.match(svg,/data-styles-north/);assert.match(svg,/data-manual-sun/);assert.match(svg,/data-section-level-marks/);assert.doesNotMatch(svg,/data-cut-hit|role="slider"/);
  const print=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');assert.match(print,/data-styles-north/);assert.match(print,/data-manual-sun/);const pdf=await call('Page.printToPDF',{printBackground:true,preferCSSPageSize:true});assert.equal(Buffer.from(pdf.data,'base64').subarray(0,5).toString(),'%PDF-');
  await view('Plan in perspective, from above');await until('document.querySelector("#sheet svg image")&&document.querySelector("#sheet [data-styles-north]")');assert.equal(await validImage(),true,'native sheet SVG decodes with North symbol');const native=await state();assert.ok(native.svg.includes('Azimuth'));assert.ok(native.svg.includes('data-north-angle-basis'));assert.deepEqual(native.box,original.box);assert.ok(native.svg.includes('15.00 m²')||native.svg.includes('data-room-areas'));
  assert.deepEqual(errors.filter(s=>/styles\/(app|interior|solar-orientation|solar-detail)\.mjs/.test(s)),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
