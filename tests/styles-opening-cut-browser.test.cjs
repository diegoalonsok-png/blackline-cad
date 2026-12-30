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
  await call('Page.navigate',{url:base+'/styles/?lang=es'});
  await until('STYLES_APP?.last&&document.querySelector("#sheet svg")');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const set=(id,value)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  const before=await ev('JSON.stringify({box:STYLES_APP.scene.box,rooms:STYLES_APP.scene.rooms,items:STYLES_APP.scene.items})');
  const box=await ev('STYLES_APP.scene.box');console.log('Default house bounds',box,'dimensions',box[2]-box[0],box[3]-box[1]);
  await ev('[...document.querySelectorAll("#views button")].find(b=>b.textContent==="Planta en perspectiva + corte perspectivado").click();true');
  await until('document.querySelector("#sheet [data-perspective-plan]")&&document.querySelector("#sheet [data-section]")');
  const clip=await ev('(()=>{const g=document.querySelector("#sheet [data-perspective-plan]"),v=[...g.querySelectorAll("[data-overhead-opening-kind]")],caps=[...g.querySelectorAll("[data-overhead-opening-cap]")];return {cap:+g.dataset.wallCutM,windows:v.filter(e=>e.dataset.overheadOpeningKind==="window").length,max:Math.max(...v.map(e=>+e.dataset.openingZMax)),caps:caps.length,capZ:caps.map(e=>+e.dataset.openingZMax),section:[...document.querySelectorAll("#sheet [data-section] [data-section-opening-kind=window]")].map(e=>+e.dataset.openingZMax)}})()');
  assert.equal(clip.cap,1.05);assert(clip.windows>0);assert(clip.max<=1.050001);assert(clip.caps>0&&clip.capZ.every(z=>z===1.05));assert(clip.section.some(z=>z>1.05));console.log('ACTUAL CLIP',JSON.stringify(clip));
  assert.equal(await ev('(()=>{const b=[...document.querySelectorAll("#styles button")].find(e=>e.textContent==="Sol intenso");if(!b)return false;b.click();return true})()'),true);
  await until('document.querySelector("#styles-sun-direction")');await set('styles-sun-direction','manual');
  if(!await ev('document.querySelector("#enhance-view").getAttribute("aria-pressed")==="true"'))await click('enhance-view');
  const sectionRaster=await ev(`(async()=>{
   const $=s=>document.querySelector(s),change=(el,v)=>{el.value=String(v);el.dispatchEvent(new Event('change',{bubbles:true}))},click=id=>document.getElementById(id).click();
   const altitude=()=>[...$('#axo3').querySelectorAll('label')].find(l=>l.textContent.includes('Altura solar'))?.querySelector('input[type=range]');
   const side=()=>[...$('#axo3').querySelectorAll('label')].find(l=>l.textContent.includes('Mirar hacia el muro'))?.querySelector('select');
   const receiver=n=>[...document.querySelectorAll('#sheet [data-section] [data-solar-surface='+n+'] [data-solar-face-light]')];
   const objects=()=>receiver('object').filter(e=>/kitchen|cabinet|chair|table|sofa|fridge|dresser|wardrobe|island|desk|furniture/i.test(e.parentElement.dataset.solarOwner||''));
   const floor=()=>[...document.querySelectorAll('#sheet [data-section] [data-window-light] [data-sun-aperture]')];
   const shadows=()=>[...document.querySelectorAll('#sheet [data-section] [data-solar-shadow-face]')];
   function sectionBox(){const r=$('#sheet svg #secCrop rect');return [r.getAttribute('x'),r.getAttribute('y'),r.getAttribute('width'),r.getAttribute('height')].map(Number)}
   function space(){const box=sectionBox(),w=1000,h=Math.max(1,Math.round(w*box[3]/box[2]));return {box,w,h}}
   async function raster(sp){
    const svg=$('#sheet svg').cloneNode(true);svg.setAttribute('viewBox',sp.box.join(' '));svg.setAttribute('width',sp.w);svg.setAttribute('height',sp.h);svg.setAttribute('preserveAspectRatio','none');
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'})),im=new Image();
    try{im.src=url;await im.decode();const c=document.createElement('canvas');c.width=sp.w;c.height=sp.h;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return {pixels:ctx.getImageData(0,0,sp.w,sp.h).data,png:()=>c.toDataURL('image/png')}}finally{URL.revokeObjectURL(url)}
   }
   function mask(elements,sp){const c=document.createElement('canvas');c.width=sp.w;c.height=sp.h;const q=c.getContext('2d'),[x,y,w,h]=sp.box;q.setTransform(sp.w/w,0,0,sp.h/h,-x*sp.w/w,-y*sp.h/h);q.fillStyle='#fff';
    for(const e of elements){if(e.tagName.toLowerCase()==='polygon'){const a=e.getAttribute('points').trim().split(/\\s+/).map(p=>p.split(',').map(Number));if(a.length<3)continue;q.beginPath();q.moveTo(...a[0]);for(const p of a.slice(1))q.lineTo(...p);q.closePath();q.fill()}else if(e.tagName.toLowerCase()==='path')q.fill(new Path2D(e.getAttribute('d')))}
    return q.getImageData(0,0,sp.w,sp.h).data
   }
   const lum=(a,i)=>.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
   function metric(m,a,b,bright){let count=0,area=0,delta=0;for(let i=0;i<m.length;i+=4){if(m[i+3]<230)continue;area++;const av=lum(a,i),bv=lum(b,i),d=bright?av-bv:bv-av;if(d>(bright?26:30)&&(bright?av>195:av<170)){count++;delta+=d}}return {count,area,meanDelta:count?+(delta/count).toFixed(1):0}}
   const tried=[],initial=+side().value,angles=[0,30,60,90,120,150,180,210,240,270,300,330];let best=null;
   for(const si of [...new Set([1,initial,0,3,2])]){
    change(side(),si);for(const alt of [28,24,15,35]){change(altitude(),alt);for(const az of angles){
     change($('#styles-sun-azimuth'),az);const w=receiver('wall'),f=floor(),o=objects(),sh=shadows(),entry=$('#sheet [data-manual-sun]');if(!w.length||!f.length||!o.length||!sh.length||!entry||+entry.dataset.sunApertures===0)continue;
     const sp=space(),wm=mask(w,sp),fm=mask(f,sp),om=mask(o,sp),sm=mask(sh,sp),on=await raster(sp);
     click('styles-shadows');const noShadow=await raster(sp);click('styles-shadows');click('styles-sun');const off=await raster(sp);click('styles-sun');
     const a={si,alt,az,windows:+entry.dataset.sunApertures,wall:metric(wm,on.pixels,off.pixels,true),floor:metric(fm,on.pixels,off.pixels,true),furniture:metric(om,on.pixels,off.pixels,true),shadow:metric(sm,on.pixels,noShadow.pixels,false)};
     tried.push(a);best=a;
     if(a.wall.count>=100&&a.floor.count>=100&&a.furniture.count>=50&&a.shadow.count>=100&&a.wall.meanDelta>35&&a.floor.meanDelta>35&&a.furniture.meanDelta>35&&a.shadow.meanDelta>35)return {chosen:a,tried,png:on.png()};
     if(tried.length>=24)return {chosen:null,tried,best}
    }}
   }
   return {chosen:null,tried,best}
  })()`);
  assert.ok(sectionRaster.chosen,'no actual visible full-house section wall/floor/furniture contrast: '+JSON.stringify(sectionRaster.tried));console.log('FULL HOUSE GEOMETRIC SUN',JSON.stringify(sectionRaster.chosen));
  const q=process.env.STYLES_OPENING_CUT_EVIDENCE_DIR;if(q){fs.mkdirSync(q,{recursive:true});fs.writeFileSync(path.join(q,'house-section-crop.png'),Buffer.from(sectionRaster.png.split(',')[1],'base64'));fs.writeFileSync(path.join(q,'house-combined.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'))}
  assert.equal(await ev('JSON.stringify({box:STYLES_APP.scene.box,rooms:STYLES_APP.scene.rooms,items:STYLES_APP.scene.items})'),before);
  const paper=await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H})'),printed=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');assert(printed.includes('data-overhead-opening-cap')&&printed.includes('data-solar-face-light')&&printed.includes('data-solar-shadow-face'));
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);const pbox=pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(pbox&&Math.abs(+pbox[1]-paper.W*72/25.4)<3&&Math.abs(+pbox[2]-paper.H*72/25.4)<3);if(q)fs.writeFileSync(path.join(q,'house-combined.pdf'),pdf);assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/interior.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
