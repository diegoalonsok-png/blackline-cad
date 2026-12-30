'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('browser: Intense sun selection, geometry-derived daylight controls and real PDF', {timeout:360000},async t=>{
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
  const call=(method,params={})=>new Promise((ok,no)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);no(Error('CDP '+method))},method==='Page.printToPDF'||method==='Runtime.evaluate'?120000:45000);pending.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);return r.result.value};
  const until=async expression=>{for(let until=Date.now()+45000;Date.now()<until;){if(await ev('Boolean('+expression+')').catch(()=>false))return;await sleep(125)}throw Error(expression+' '+errors.slice(-3).join(' '))};
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:base+'/styles/?lang=es'});await until('STYLES_APP?.last&&document.querySelector("#sheet svg")');
  await ev('[...document.querySelectorAll("#views button")].find(b=>b.textContent==="Planta en perspectiva + corte perspectivado").click();true');await until('document.querySelector("#sheet [data-section]")');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const set=(id,value)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  await click('styles-sun');await set('styles-sun-strength',43);
  const before=await ev('JSON.stringify({box:STYLES_APP.scene.box,rooms:STYLES_APP.scene.rooms,items:STYLES_APP.scene.items})');
  const E=await ev(`(async()=>{
   const $=s=>document.querySelector(s),click=id=>document.getElementById(id).click(),change=(el,v)=>{el.value=String(v);el.dispatchEvent(new Event('change',{bubbles:true}))};
   const side=()=>[...$('#axo3').querySelectorAll('label')].find(l=>l.textContent.includes('Mirar hacia el muro'))?.querySelector('select');
   async function raster(){const svg=$('#sheet svg').cloneNode(true),r=svg.querySelector('#secCrop rect'),b=['x','y','width','height'].map(k=>+r.getAttribute(k)),w=1000,h=Math.max(1,Math.round(w*b[3]/b[2]));svg.setAttribute('viewBox',b.join(' '));svg.setAttribute('width',w);svg.setAttribute('height',h);svg.setAttribute('preserveAspectRatio','none');const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'})),im=new Image();try{im.src=url;await im.decode();const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return {data:ctx.getImageData(0,0,w,h).data,png:c.toDataURL('image/png'),box:b,w,h}}finally{URL.revokeObjectURL(url)}}
   function count(on,off,groups){const c=document.createElement('canvas');c.width=on.w;c.height=on.h;const x=c.getContext('2d'),b=on.box;x.setTransform(on.w/b[2],0,0,on.h/b[3],-b[0]*on.w/b[2],-b[1]*on.h/b[3]);x.fillStyle='#fff';for(const g of groups){const a=g.getAttribute('points').trim().split(/\\s+/).map(p=>p.split(',').map(Number));x.beginPath();x.moveTo(...a[0]);for(const p of a.slice(1))x.lineTo(...p);x.closePath();x.fill()}const m=x.getImageData(0,0,on.w,on.h).data;let pixels=0,total=0;for(let i=0;i<m.length;i+=4){if(m[i+3]<230)continue;const d=.2126*(on.data[i]-off.data[i])+.7152*(on.data[i+1]-off.data[i+1])+.0722*(on.data[i+2]-off.data[i+2]);if(d>24){pixels++;total+=d}}return {pixels,mean:pixels?total/pixels:0}}
   const initial=side().value,tried=[];
   for(const s of [...new Set([initial,'0','1','2','3'])]){change(side(),s);const normal=$('#sheet svg').outerHTML;click('styles-wall-light');const angle=+$('#styles-wall-light-angle').value;if(angle!==45)throw Error('default 45');const g=[...document.querySelectorAll('#sheet [data-section] [data-window-wall-light-face]')],outside=document.querySelectorAll('#sheet [data-solar-face-light],#sheet [data-sun-aperture]').length;if(outside)throw Error('normal sunlight not suppressed');if(!g.length){click('styles-wall-light');continue}
    const points=g.map(e=>e.getAttribute('points'));const on=await raster();change($('#styles-wall-light-strength'),0);const off=await raster();change($('#styles-wall-light-strength'),85);const metric=count(on,off,g),masked=document.querySelectorAll('#sheet [data-window-wall-occluder]').length;tried.push({s,angle,groups:g.length,masked,...metric});
    if(metric.pixels>=100&&metric.mean>24){change($('#styles-wall-light-angle'),-45);const moved=[...document.querySelectorAll('#sheet [data-section] [data-window-wall-light-face]')].map(e=>e.getAttribute('points'));if(JSON.stringify(moved)===JSON.stringify(points))throw Error('angle no effect');change($('#styles-wall-light-angle'),45);click('styles-wall-light');if($('#sheet svg').outerHTML!==normal||!$('#styles-sun').checked||$('#styles-sun-strength').value!=='43')throw Error('ordinary sun state not restored');click('styles-wall-light');return {ok:true,s,angle,groups:g.length,masked,...metric,png:on.png,tried}}
    click('styles-wall-light');
   }return {ok:false,tried}
  })()`);
  assert(E.ok,'no visible wall-only light at default45: '+JSON.stringify(E.tried));console.log('ACTUAL WALL LIGHT',JSON.stringify({...E,png:undefined}));
  assert.equal(await ev('JSON.stringify({box:STYLES_APP.scene.box,rooms:STYLES_APP.scene.rooms,items:STYLES_APP.scene.items})'),before);
  const q=process.env.WINDOW_WALL_LIGHT_EVIDENCE_DIR;if(q){fs.mkdirSync(q,{recursive:true});fs.writeFileSync(path.join(q,'wall-only-section.png'),Buffer.from(E.png.split(',')[1],'base64'));fs.writeFileSync(path.join(q,'wall-only-house.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'))}
  const print=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');assert(print.includes('data-window-wall-light-face')&&!print.includes('data-sun-aperture'));
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);if(q)fs.writeFileSync(path.join(q,'wall-only-house.pdf'),pdf);
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/interior.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
