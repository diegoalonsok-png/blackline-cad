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
  await page.locator('#language').click();assert.equal(await page.locator('h1').innerText(),'Vectorizar una planta');
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.goto(new URL('/mind/?lang=es',base).href);const opened=page.context().waitForEvent('page');await page.locator('#vectorizePlan').click();const next=await opened;await next.waitForURL(/\/plan-vectorize(?:\.html)?\?lang=es/);console.log('PASS Spanish Mind route and mobile viewport');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
