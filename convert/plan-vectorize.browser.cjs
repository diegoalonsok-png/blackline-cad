/* End-to-end calibrated floor-plan vectorization, real generated fixtures only. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
require('../cad-dxf-parser.js');
const base=process.env.CONVERT_URL||'http://127.0.0.1:8765/convert/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'?lang=en');await page.locator('[data-converter=plan-vectorize]').click();await page.waitForURL(/\/plan-vectorize(?:\.html)?\?lang=en/);
  const fixture=await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=400;c.height=300;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,400,300);g.strokeStyle='black';g.lineWidth=5;g.beginPath();g.moveTo(180,260);g.lineTo(40,260);g.lineTo(40,40);g.lineTo(360,40);g.lineTo(360,260);g.lineTo(245,260);g.moveTo(80,80);g.lineTo(160,160);g.stroke();
   const png=c.toDataURL('image/png'),jpg=c.toDataURL('image/jpeg',.92),bytes=s=>Array.from(Uint8Array.from(atob(s.split(',')[1]),x=>x.charCodeAt(0))),P=await BC.pdfLib();
   const vp=await P.PDFDocument.create(),v=vp.addPage([400,300]);v.drawLine({start:{x:40,y:260},end:{x:360,y:260},thickness:2});v.drawLine({start:{x:40,y:40},end:{x:180,y:40},thickness:2});v.drawLine({start:{x:245,y:40},end:{x:360,y:40},thickness:2});v.drawText('KITCHEN',{x:55,y:200,size:12});
   const sp=await P.PDFDocument.create(),s=sp.addPage([400,300]);s.drawImage(await sp.embedPng(new Uint8Array(bytes(png))),{x:0,y:0,width:400,height:300});const mixed=await P.PDFDocument.create(),m=mixed.addPage([400,300]);m.drawImage(await mixed.embedPng(new Uint8Array(bytes(png))),{x:0,y:0,width:400,height:300});m.drawText('SCAN',{x:50,y:200,size:12});
   return {png:bytes(png),jpg:bytes(jpg),vector:Array.from(await vp.save()),scan:Array.from(await sp.save()),mixed:Array.from(await mixed.save())};
  });
  await page.locator('#imageMethod').selectOption('raw');
  let pngGeometry;
  for(const [name,key,mime,method] of [['plan.png','png','image/png','raster'],['plan.jpg','jpg','image/jpeg','raster'],['vector.pdf','vector','application/pdf','vector'],['scan.pdf','scan','application/pdf','raster'],['mixed.pdf','mixed','application/pdf','raster']]){
   await page.locator('#file').setInputFiles({name,mimeType:mime,buffer:Buffer.from(fixture[key])});
   await page.waitForFunction(()=>!document.querySelector('#mark').disabled,{},{timeout:30000});
   assert.ok(await page.locator('#review').isDisabled(),'calibration mandatory');await page.locator('#mark').click();
   const box=await page.locator('#preview').boundingBox();
   for(const x of [.1,.9])await page.locator('#preview').click({position:{x:box.width*x,y:box.height*40/300}});
   await page.locator('#metres').fill('8');await page.locator('#review').click();
   await page.waitForFunction(()=>!document.querySelector('#dxf').disabled,{},{timeout:30000});
   const dl=page.waitForEvent('download');await page.locator('#dxf').click();const d=await dl,txt=await fs.readFile(await d.path(),'utf8'),cad=CAD2DDxfParser.parse(txt);
   assert.equal(cad.unitCode,6);assert.ok(cad.entities.length);
   if(method==='raster'){
    assert.ok(cad.entities.every(e=>e.type==='polyline'&&e.closed&&e.layer==='RASTER_TRACE'));const xs=cad.entities.flatMap(e=>e.pts.map(p=>p.x));assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-8)<.35);
    for(const e of cad.entities)for(let i=0;i<e.pts.length;i++){const p=e.pts[i],q=e.pts[(i+1)%e.pts.length];assert.ok(!(p.y<1.2&&q.y<1.2&&Math.min(p.x,q.x)<4.6&&Math.max(p.x,q.x)>6),'doorway not bridged')}
   }else{assert.match(txt,/KITCHEN/);assert.ok(cad.entities.some(e=>e.type==='line'&&Math.abs(Math.hypot(e.a.x-e.b.x,e.a.y-e.b.y)-8)<.15))}
   if(key==='png'){
    pngGeometry=cad.entities.length;const dw=page.waitForEvent('download',{timeout:190000});await page.locator('#dwg').click();const f=await dw,buf=await fs.readFile(await f.path());assert.match(buf.subarray(0,6).toString(),/^AC10\d{2}$/);
    const round=await page.evaluate(arr=>new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),bytes=new Uint8Array(arr).buffer;w.onmessage=e=>{w.terminate();if(e.data.error)no(Error(e.data.error));else ok(new TextDecoder().decode(e.data.output))};w.onerror=no;w.postMessage({bytes,direction:'dwg-dxf'},[bytes])}),Array.from(buf));
    const recovered=CAD2DDxfParser.parse(round);assert.ok(recovered.entities.length>=pngGeometry,'DWG retains editable geometry');console.log('PASS calibrated PNG → DWG → DXF');
   }
   console.log('PASS calibrated '+name+' → DXF ('+method+')');
  }
  // Real browser-encoded PNG/JPEG architectural fixtures. The calibrated reconstruction must
  // make editable rectangular wall candidates without filling the two 90 cm openings.
  const arch=await page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=1000;c.height=800;const g=c.getContext('2d');
   g.fillStyle='white';g.fillRect(0,0,1000,800);g.fillStyle='black';
   for(const [x0,y0,x1,y1] of [[100,100,900,120],[100,120,120,650],[880,120,900,650],[120,630,480,650],[570,630,880,650],[480,120,500,410],[480,500,500,630]])g.fillRect(x0,y0,x1-x0,y1-y0);
   g.strokeStyle='black';g.lineWidth=3;g.strokeRect(150,160,220,90);g.lineWidth=2;g.beginPath();g.arc(490,500,90,Math.PI,Math.PI*1.5);g.stroke();
   g.font='18px sans-serif';g.fillText('LIVING',260,360);g.fillText('BATH',700,360);
   const bytes=s=>Array.from(Uint8Array.from(atob(s.split(',')[1]),x=>x.charCodeAt(0)));
   const png=bytes(c.toDataURL('image/png')),jpg=bytes(c.toDataURL('image/jpeg',.25)),small=document.createElement('canvas');small.width=300;small.height=240;small.getContext('2d').drawImage(c,0,0,300,240);
   const low=bytes(small.toDataURL('image/jpeg',.4)),orig=g.getImageData(0,0,1000,800),noise=g.getImageData(0,0,1000,800),shade=g.getImageData(0,0,1000,800);
   let seed=41;for(let i=0;i<3200;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed%1000;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=seed%800;const j=(y*1000+x)*4;noise.data[j]=noise.data[j+1]=noise.data[j+2]=0}
   g.putImageData(noise,0,0);const noisy=bytes(c.toDataURL('image/png'));
   for(let y=0;y<800;y++)for(let x=0;x<1000;x++)for(let n=0;n<3;n++){const j=(y*1000+x)*4+n;shade.data[j]=Math.floor(orig.data[j]*(.48+.52*x/1000))}
   g.putImageData(shade,0,0);const shadow=bytes(c.toDataURL('image/jpeg',.4));
   return {png,jpg,low,noisy,shadow};
  });
  await page.locator('#imageMethod').selectOption('architectural');
  for(const [key,mime] of [['png','image/png'],['jpg','image/jpeg'],['low','image/jpeg'],['noisy','image/png'],['shadow','image/jpeg']]){
   await page.locator('#file').setInputFiles({name:'architecture-'+key+(mime==='image/png'?'.png':'.jpg'),mimeType:mime,buffer:Buffer.from(arch[key])});
   await page.waitForFunction(()=>!document.querySelector('#mark').disabled,{},{timeout:30000});
   await page.locator('#mark').click();const box=await page.locator('#preview').boundingBox();
   for(const x of [.1,.9])await page.locator('#preview').click({position:{x:box.width*x,y:box.height*.125}});
   await page.locator('#metres').fill('8');await page.locator('#review').click();
   await page.waitForFunction(()=>!document.querySelector('#dxf').disabled,{},{timeout:30000});
   assert.match(await page.locator('#audit').textContent(),/0 unsupported wall pixels/);
   const dl=page.waitForEvent('download');await page.locator('#dxf').click();const d=await dl,txt=await fs.readFile(await d.path(),'utf8'),cad=CAD2DDxfParser.parse(txt),walls=cad.entities.filter(e=>e.layer==='A-WALL-CANDIDATE');
   assert.equal(cad.unitCode,6);assert.ok(walls.length>=5,key+' wall rectangles');assert.ok(walls.every(e=>e.type==='polyline'&&e.closed&&e.pts.length===4));assert.ok(cad.entities.some(e=>e.layer==='A-REVIEW'));
   const boxes=walls.map(e=>[Math.min(...e.pts.map(p=>p.x)),Math.min(...e.pts.map(p=>p.y)),Math.max(...e.pts.map(p=>p.x)),Math.max(...e.pts.map(p=>p.y))]);
   const hit=(x,y)=>boxes.some(([a,b,c,d])=>a<x&&x<c&&b<y&&y<d);
   const span=Math.max(...boxes.map(p=>p[2]))-Math.min(...boxes.map(p=>p[0]));
   assert.ok(Math.abs(span-8)<.15,key+' accurate metric wall span');
   assert.ok(!hit(5.25,1.6)&&!hit(4.9,3.45),key+' preserves both gaps');
   assert.ok(hit(2,6.9)&&hit(4.9,5.5),key+' retains wall interiors');
   const wallArea=boxes.reduce((n,[a,b,c,d])=>n+(c-a)*(d-b),0);
   console.log('PASS architectural '+key+': '+walls.length+' wall rectangles, '+wallArea.toFixed(3)+' m², '+cad.entities.length+' CAD entities, span '+span.toFixed(3)+' m');
   assert.ok(wallArea>4&&wallArea<7.5,key+' plausible wall area');
   if(key==='png'){
    await page.locator('#showSource').uncheck();assert.equal(await page.locator('#dxf').isEnabled(),true);await page.locator('#showSource').check();
    const dw=page.waitForEvent('download',{timeout:190000});await page.locator('#dwg').click();const f=await dw,buf=await fs.readFile(await f.path());assert.match(buf.subarray(0,6).toString(),/^AC10\d{2}$/);
    const round=await page.evaluate(arr=>new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),bytes=new Uint8Array(arr).buffer;w.onmessage=e=>{w.terminate();if(e.data.error)no(Error(e.data.error));else ok(new TextDecoder().decode(e.data.output))};w.onerror=no;w.postMessage({bytes,direction:'dwg-dxf'},[bytes])}),Array.from(buf));
    const recovered=CAD2DDxfParser.parse(round),recWalls=recovered.entities.filter(e=>e.layer==='A-WALL-CANDIDATE');assert.equal(recovered.unitCode,6);assert.ok(recWalls.length>=walls.length);assert.ok(recovered.entities.some(e=>e.layer==='A-REVIEW'));
    const recoveredX=recWalls.flatMap(e=>e.pts?.map(p=>p.x)||[]);assert.ok(Math.abs(Math.max(...recoveredX)-Math.min(...recoveredX)-span)<.03);
    const recoveredBoxes=recWalls.map(e=>[Math.min(...e.pts.map(p=>p.x)),Math.min(...e.pts.map(p=>p.y)),Math.max(...e.pts.map(p=>p.x)),Math.max(...e.pts.map(p=>p.y))]);
    const recHit=(x,y)=>recoveredBoxes.some(([a,b,c,d])=>a<x&&x<c&&b<y&&y<d);
    assert.ok(!recHit(5.25,1.6)&&!recHit(4.9,3.45),'DWG roundtrip preserves both gaps');assert.ok(recHit(2,6.9)&&recHit(4.9,5.5),'DWG roundtrip retains wall interiors');
    console.log('PASS layered architectural PNG → DWG → DXF, wall/review layers and scale preserved');
   }
  }
  await page.locator('#language').click();assert.equal(await page.locator('h1').innerText(),'Vectorizar una planta');
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.goto(new URL('/mind/?lang=es',base).href);const opened=page.context().waitForEvent('page');await page.locator('#vectorizePlan').click();const next=await opened;await next.waitForURL(/\/plan-vectorize(?:\.html)?\?lang=es/);console.log('PASS Spanish Mind route and mobile viewport');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
