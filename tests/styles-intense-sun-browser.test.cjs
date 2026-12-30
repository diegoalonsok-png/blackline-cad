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
  await call('Page.navigate',{url:base+'/styles/?lang=es&interior=amb-cocina-09&look=warmstudy'});
  await until('document.querySelector("#sheet [data-section]")&&document.querySelector("#styles-dimensions")');
  const click=id=>ev('document.querySelector("#'+id+'").click();true');
  const set=(id,value)=>ev('(()=>{const x=document.querySelector("#'+id+'");x.value='+JSON.stringify(String(value))+';x.dispatchEvent(new Event("change"));return true})()');
  assert.equal(await ev('document.querySelector("#sheet [data-room-areas]").textContent.includes("15,00 m²")'),true);


  const pixelEvidence=await ev(`(async()=>{
    const {solarProjector,solarDetailSVG}=await import('/styles/solar-detail.mjs');
    const q={x:0,y:0,z:.2,h:2.2,w:2,u:[0,1],n:[1,0],room:{spans:[{x0:0,x1:3,y0:-1,y1:1}]}},a={c:1},b={c:1};
    const opt={local:p=>p,rot:(x,y)=>[x,y],faces:(p,f)=>{const z=p===a?1.65:2.02;f([[.05,-1,z],[.05,1,z],[.05,1,z+.08],[.05,-1,z+.08]],[-1,0,0])},slope:1,height:2.7},receiver=[[0,-1,0],[3,-1,0],[3,1,0],[0,1,0]];
    const render=async parts=>{
      const patches=solarProjector([q],parts,opt)(receiver,[0,0,1],null,true,0);
      const art=solarDetailSVG(patches,p=>p.slice(0,2),{lightInk:'#fff5dc',shadowInk:'#20272e',power:1,strength:1,clearGlass:true,hardContrast:true});
      const source='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 -1 3 2"><rect x="0" y="-1" width="3" height="2" fill="#777e85"/>'+art+'</svg>',url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'})),img=new Image();
      try{img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=600;canvas.height=400;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);const sample=x=>Array.from(ctx.getImageData(Math.round(x*200),200,1,1).data).slice(0,3);return {band1:sample(1.74),band2:sample(2.10),gap:sample(1.90),outside:sample(2.7)}}finally{URL.revokeObjectURL(url)}
    };
    return {modeled:await render([a,b]),plain:await render([])}
  })()`);
  const bright=a=>a.reduce((x,y)=>x+y,0)/3;
  assert(bright(pixelEvidence.modeled.gap)-bright(pixelEvidence.modeled.band1)>120);assert(bright(pixelEvidence.modeled.gap)-bright(pixelEvidence.modeled.band2)>120);
  assert.deepEqual(pixelEvidence.plain.band1,pixelEvidence.plain.gap);assert.deepEqual(pixelEvidence.plain.band2,pixelEvidence.plain.gap);assert.deepEqual(pixelEvidence.modeled.outside,pixelEvidence.plain.outside);
  console.log('REAL SVG PIXEL EVIDENCE',JSON.stringify(pixelEvidence));
  const before=await ev('JSON.stringify({box:STYLES_APP.scene.box,rooms:STYLES_APP.scene.rooms,items:STYLES_APP.scene.items})');
  const pickStyle=name=>ev('(()=>{const b=[...document.querySelectorAll("#styles button")].find(x=>x.textContent==='+JSON.stringify(name)+');if(!b)return false;b.click();return true})()');
  const active=()=>ev('document.querySelector("#styles [aria-checked=true]").textContent');
  assert.equal(await active(),'Croquis arquitectónico cálido');
  assert.equal(await ev('document.querySelector("#styles-sun").checked'),false);
  assert.equal(await pickStyle('Sol intenso'),true);await until('document.querySelector("#sheet [data-solar-receiver]")&&document.querySelector("#sheet [data-solar-occlusion]")');
  assert.deepEqual(await ev('[document.querySelector("#styles-sun").checked,document.querySelector("#styles-shadows").checked,document.querySelector("#styles-glass").checked,document.querySelector("#styles-sun-strength").value,document.querySelector("#styles-shadow-strength").value]'),[true,true,true,'100','100']);
  assert.ok(await ev('document.querySelector("#sheet [data-solar-receiver]").getAttribute("opacity")==="0.98"'));
  assert.ok(await ev('document.querySelector("#sheet [data-solar-occlusion]").getAttribute("opacity")==="0.86"'));
  assert.ok(await ev('document.querySelector("#sheet [data-plan-sunlight]").getAttribute("fill-opacity")==="0.94"'));
  const lightPoints=await ev('[...document.querySelectorAll("#sheet [data-solar-face-light]")].map(e=>e.getAttribute("points"))');assert(lightPoints.length>5);
  await set('styles-sun-strength',50);assert.equal(await ev('document.querySelector("#sheet [data-solar-receiver]").getAttribute("opacity")'),'0.49');
  assert.deepEqual(await ev('[...document.querySelectorAll("#sheet [data-solar-face-light]")].map(e=>e.getAttribute("points"))'),lightPoints);
  await set('styles-sun-color','#ffcc88');assert.ok(await ev('document.querySelector("#sheet [data-solar-face-light]").getAttribute("fill")==="#ffcc88"'));
  await set('styles-sun-strength',100);await set('styles-sun-color','#fff5dc');
  await click('styles-shadows');assert.ok(await ev('!document.querySelector("#sheet [data-solar-occlusion]")&&!!document.querySelector("#sheet [data-solar-receiver]")'));await click('styles-shadows');
  // A different existing look restores the earlier independent settings.
  assert.equal(await pickStyle('Croquis arquitectónico cálido'),true);assert.equal(await ev('document.querySelector("#styles-sun").checked'),false);
  assert.equal(await pickStyle('Sol intenso'),true);await until('document.querySelector("#sheet [data-solar-receiver]")');
  assert.equal(await ev('JSON.stringify({box:STYLES_APP.scene.box,rooms:STYLES_APP.scene.rooms,items:STYLES_APP.scene.items})'),before);
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Planta en perspectiva + corte perspectivado").click();true');
  await until('document.querySelector("#sheet [data-perspective-plan]")&&document.querySelector("#sheet [data-solar-occlusion]")');
  assert.equal(await active(),'Sol intenso');
  assert.ok(await ev('document.querySelector("#sheet [data-overhead-sunlight]").getAttribute("fill-opacity")==="0.94"'));
  // Inspect the actual rendered A–A section, not an isolated synthetic patch.
  // The chosen manual direction must reach an actual window and a visible wall,
  // floor and furniture receiver. A second render without cast shadows proves
  // that the dark pixels are geometry-derived occlusion.
  const kitchenBox=await ev('JSON.stringify(STYLES_APP.scene.box)');
  await set('styles-sun-color','#fffdf3');await set('styles-sun-direction','manual');
  // The single-window kitchen is the real negative control. Unlike an
  // apartment with windows on many orientations, it has an ineligible direction.
  const blocked=await ev(`(()=>{const change=v=>{const e=document.querySelector('#styles-sun-azimuth');e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};for(const az of [180,135,225,90,270,0]){change(az);const q=document.querySelector('#sheet [data-manual-sun]');if(q&&+q.dataset.sunApertures===0)return {az,receivers:document.querySelectorAll('#sheet [data-solar-receiver]').length,apertures:document.querySelectorAll('#sheet [data-sun-aperture]').length}}return null})()`);
  assert.ok(blocked&&blocked.receivers===0&&blocked.apertures===0,'no sun through an ineligible solid wall: '+JSON.stringify(blocked));
  // Open the large, furnished living room using the exact user library path.
  // This same stock model was visually inspected in the deployed preview.
  assert.equal(await ev('(()=>{const b=[...document.querySelectorAll("#rooms-strip button")].find(e=>e.textContent.trim()==="Living");if(!b)return false;b.click();return true})()'),true);
  await until('[...document.querySelectorAll("#rooms-strip button")].some(b=>(b.getAttribute("aria-label")||"").includes("Living con puertas plegables a la terraza"))');
  assert.equal(await ev('(()=>{const b=[...document.querySelectorAll("#rooms-strip button")].find(e=>(e.getAttribute("aria-label")||"").includes("Living con puertas plegables a la terraza"));if(!b)return false;b.click();return true})()'),true);
  await until('document.querySelector("#try").value==="catalog:amb-estar-03"&&STYLES_APP.last&&JSON.stringify(STYLES_APP.scene.box)!=='+JSON.stringify(kitchenBox)+'&&document.querySelector("#sheet [data-section]")');
  assert.equal(await active(),'Sol intenso');
  await ev('Array.from(document.querySelectorAll("#views button")).find(x=>x.textContent==="Planta en perspectiva + corte perspectivado").click();true');
  await until('document.querySelector("#sheet [data-perspective-plan]")&&document.querySelector("#sheet [data-section]")');
  await set('styles-sun-color','#fffdf3');await set('styles-sun-direction','manual');await set('styles-cut-percent',20);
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
   const tried=[],initial=+side().value,angles=[60,45,75,315,300,285,30,330,15,345];let best=null;
   for(const si of [...new Set([1,initial,0,3,2])]){
    change(side(),si);for(const alt of [28,24,15,35]){change(altitude(),alt);for(const az of angles){
     change($('#styles-sun-azimuth'),az);const w=receiver('wall'),f=floor(),o=objects(),sh=shadows(),entry=$('#sheet [data-manual-sun]');if(!w.length||!f.length||!o.length||!sh.length||!entry||+entry.dataset.sunApertures===0)continue;
     const sp=space(),wm=mask(w,sp),fm=mask(f,sp),om=mask(o,sp),sm=mask(sh,sp),on=await raster(sp);
     click('styles-shadows');const noShadow=await raster(sp);click('styles-shadows');click('styles-sun');const off=await raster(sp);click('styles-sun');
     const a={si,alt,az,windows:+entry.dataset.sunApertures,wall:metric(wm,on.pixels,off.pixels,true),floor:metric(fm,on.pixels,off.pixels,true),furniture:metric(om,on.pixels,off.pixels,true),shadow:metric(sm,on.pixels,noShadow.pixels,false)};
     tried.push(a);best=a;
     if(a.wall.count>=400&&a.floor.count>=400&&a.furniture.count>=100&&a.shadow.count>=100&&a.wall.meanDelta>35&&a.floor.meanDelta>35&&a.furniture.meanDelta>35&&a.shadow.meanDelta>35)return {chosen:a,tried,png:on.png()};
     if(tried.length>=16)return {chosen:null,tried,best}
    }}
   }
   return {chosen:null,tried,best}
  })()`);
  assert.ok(sectionRaster.chosen,'no actual visible section wall/floor/furniture contrast: '+JSON.stringify(sectionRaster.tried));
  console.log('ACTUAL SECTION RASTER',JSON.stringify(sectionRaster.chosen),'BLOCKED WINDOW CONTROL',JSON.stringify(blocked));
  const cropFile=process.env.INTENSE_SUN_EVIDENCE_DIR;if(cropFile){fs.mkdirSync(cropFile,{recursive:true});fs.writeFileSync(path.join(cropFile,'intense-sun-section-crop.png'),Buffer.from(sectionRaster.png.split(',')[1],'base64'));
   const viewportCrop=await ev('(()=>{const root=document.querySelector("#sheet svg"),r=root.querySelector("#secCrop rect"),m=root.getScreenCTM(),x=+r.getAttribute("x"),y=+r.getAttribute("y"),w=+r.getAttribute("width"),h=+r.getAttribute("height"),a=new DOMPoint(x,y).matrixTransform(m),b=new DOMPoint(x+w,y+h).matrixTransform(m);return {x:Math.max(0,a.x+scrollX),y:Math.max(0,a.y+scrollY),width:Math.max(1,b.x-a.x),height:Math.max(1,b.y-a.y),scale:2}})()');
   const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:viewportCrop});fs.writeFileSync(path.join(cropFile,'intense-sun-section-screen.png'),Buffer.from(shot.data,'base64'))
  }
  const paper=await ev('({W:STYLES_APP.last.W,H:STYLES_APP.last.H})'),info=await ev('({light:document.querySelectorAll("#sheet [data-solar-face-light]").length,shadow:document.querySelectorAll("#sheet [data-solar-shadow-face]").length,core:document.querySelectorAll("#sheet [data-sun-core]").length})');assert(info.light>5&&info.shadow>10&&info.core>0);
  const output=process.env.INTENSE_SUN_EVIDENCE_DIR;
  if(output){fs.mkdirSync(output,{recursive:true});const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(output,'intense-sun.png'),Buffer.from(shot.data,'base64'))}
  const print=await ev('(()=>{window.print=()=>{};document.querySelector("#pdf").click();return document.querySelector("#print svg").outerHTML})()');
  assert.ok(print.includes('data-perspective-plan="true"')&&print.includes('data-section="true"')&&print.includes('data-solar-shadow-face')&&print.includes('0.98'));
  const pdf=Buffer.from((await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');assert(pdf.length>10000);
  const box=pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);assert(box&&Math.abs(+box[1]-paper.W*72/25.4)<3&&Math.abs(+box[2]-paper.H*72/25.4)<3);
  if(output)fs.writeFileSync(path.join(output,'intense-sun.pdf'),pdf);
  console.log('INTENSE SUN EVIDENCE',JSON.stringify({...info,paper,pdfBytes:pdf.length}));
  assert.deepEqual(errors.filter(s=>s.includes('styles/app.mjs')||s.includes('styles/interior.mjs')),[]);
 }finally{ws?.close();browser.kill('SIGKILL');server.closeAllConnections();await new Promise(r=>server.close(r));try{fs.rmSync(temp,{recursive:true,force:true})}catch{}}
});
