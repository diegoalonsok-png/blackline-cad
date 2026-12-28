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
   assert.ok((await page.locator('#loopLog li').count())>=3&&await page.locator('#loopLog li').count()<=6);assert.match(await page.locator('#loopMetrics').textContent(),/structural ink coverage/);
   const dl=page.waitForEvent('download');await page.locator('#dxf').click();const d=await dl,txt=await fs.readFile(await d.path(),'utf8'),refs=CAD2DDxfParser.parse(txt),cad=CAD2DDxfParser.parse(txt,{explodeInserts:true,tagBlocks:true}),walls=cad.entities.filter(e=>e.layer==='A-WALL-CANDIDATE');
   assert.equal(cad.unitCode,6);assert.equal(refs.entities.filter(e=>e.layer==='A-WALL-CANDIDATE'&&e.type==='blockRef').length,walls.length);assert.ok(walls.length>=5,key+' wall rectangles');assert.ok(walls.every(e=>e.type==='polyline'&&e.closed&&e.pts.length===4));assert.ok(cad.entities.some(e=>e.layer==='A-REVIEW'));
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
    const chosen=await page.locator('#loopChoice').inputValue();await page.locator('#loopChoice').selectOption(chosen==='1'?'2':'1');assert.ok(await page.locator('#dxf').isEnabled());await page.locator('#loopChoice').selectOption(chosen);await page.locator('#showDiff').check();assert.ok(await page.locator('#diffLegend').isVisible());await page.locator('#showDiff').uncheck();
    await page.locator('#showSource').uncheck();assert.equal(await page.locator('#dxf').isEnabled(),true);await page.locator('#showSource').check();
    const dw=page.waitForEvent('download',{timeout:190000});await page.locator('#dwg').click();const f=await dw,buf=await fs.readFile(await f.path());assert.match(buf.subarray(0,6).toString(),/^AC10\d{2}$/);
    const round=await page.evaluate(arr=>new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),bytes=new Uint8Array(arr).buffer;w.onmessage=e=>{w.terminate();if(e.data.error)no(Error(e.data.error));else ok(new TextDecoder().decode(e.data.output))};w.onerror=no;w.postMessage({bytes,direction:'dwg-dxf'},[bytes])}),Array.from(buf));
    const recRefs=CAD2DDxfParser.parse(round),recovered=CAD2DDxfParser.parse(round,{explodeInserts:true,tagBlocks:true}),recWalls=recovered.entities.filter(e=>e.layer==='A-WALL-CANDIDATE');assert.equal(recovered.unitCode,6);assert.equal(recRefs.entities.filter(e=>e.type==='blockRef'&&e.layer==='A-WALL-CANDIDATE').length,walls.length);assert.equal(recWalls.length,walls.length);assert.ok(recovered.entities.some(e=>e.layer==='A-REVIEW'));
    const recoveredX=recWalls.flatMap(e=>e.pts?.map(p=>p.x)||[]);assert.ok(Math.abs(Math.max(...recoveredX)-Math.min(...recoveredX)-span)<.03);
    const recoveredBoxes=recWalls.map(e=>[Math.min(...e.pts.map(p=>p.x)),Math.min(...e.pts.map(p=>p.y)),Math.max(...e.pts.map(p=>p.x)),Math.max(...e.pts.map(p=>p.y))]);
    const recHit=(x,y)=>recoveredBoxes.some(([a,b,c,d])=>a<x&&x<c&&b<y&&y<d);
    assert.ok(!recHit(5.25,1.6)&&!recHit(4.9,3.45),'DWG roundtrip preserves both gaps');assert.ok(recHit(2,6.9)&&recHit(4.9,5.5),'DWG roundtrip retains wall interiors');
    console.log('PASS layered architectural PNG → DWG → DXF, wall/review layers and scale preserved');
   }
  }
  // Three distinct floorplans; actual JPG encoder and upload/calibrate/download/worker path.
  const artifactDir=process.env.CONVERT_ARTIFACT_DIR;if(artifactDir)await fs.mkdir(artifactDir,{recursive:true});
  const rooms=await page.evaluate(()=>{
   const layouts=[
    {name:'studio',walls:[[100,100,750,120],[100,120,120,650],[730,120,750,650],[120,630,430,650],[520,630,730,650]],door:[430,630,90]},
    {name:'two-bedroom',walls:[[100,100,900,120],[100,120,120,700],[880,120,900,700],[120,680,480,700],[570,680,880,700],[120,350,430,370],[520,350,880,370],[380,120,400,350]],door:[480,680,90]},
    {name:'L-courtyard',walls:[[100,100,900,120],[100,120,120,700],[880,120,900,430],[600,410,880,430],[580,430,600,700],[120,680,350,700],[440,680,580,700]],door:[350,680,90]},
    {name:'framed-center',walls:[[100,100,750,120],[100,120,120,650],[730,120,750,650],[120,630,430,650],[520,630,730,650]],door:[433.5,640,83]}
   ];
   return layouts.map(({name,walls,door:[x,y,r]})=>{
    const c=document.createElement('canvas');c.width=1000;c.height=800;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,1000,800);g.fillStyle='black';
    for(const [a,b,d,e] of walls)g.fillRect(a,b,d-a,e-b);
    g.lineWidth=1.5;g.strokeStyle='black';g.beginPath();g.moveTo(x,y);g.lineTo(x,y-r);g.moveTo(x,y-r);g.arc(x,y,r,-Math.PI/2,0);g.stroke();
    g.strokeRect(160,170,180,80);g.strokeRect(170,180,60,60);g.strokeRect(240,180,90,60);
    return {name,door:[x,y,r],jpg:Array.from(Uint8Array.from(atob(c.toDataURL('image/jpeg',.95).split(',')[1]),v=>v.charCodeAt(0)))};
   })
  });
  for(const item of rooms){
   await page.locator('#file').setInputFiles({name:item.name+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from(item.jpg)});
   await page.waitForFunction(()=>!document.querySelector('#mark').disabled,{},{timeout:30000});
   await page.locator('#mark').click();const box=await page.locator('#preview').boundingBox();for(const x of [.1,.9])await page.locator('#preview').click({position:{x:box.width*x,y:box.height*.125}});
   await page.locator('#metres').fill('8');await page.locator('#review').click();await page.waitForFunction(()=>!document.querySelector('#dxf').disabled,{},{timeout:30000});
   assert.ok((await page.locator('#loopLog li').count())>=3&&await page.locator('#loopLog li').count()<=6,item.name+' Foreman passes');assert.match(await page.locator('#loopMetrics').textContent(),/structural ink coverage/);
   const evt=page.waitForEvent('download');await page.locator('#dxf').click();const dx=await evt,txt=await fs.readFile(await dx.path(),'utf8');
   const read=t=>({cad:CAD2DDxfParser.parse(t),flat:CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true})});
   const first=read(txt),wall='A-WALL-CANDIDATE',door='A-DOOR-CANDIDATE',refs=(m,l)=>m.entities.filter(e=>e.type==='blockRef'&&e.layer===l),geom=(m,l)=>m.entities.filter(e=>e.layer===l);
   assert.equal(first.cad.unitCode,6);assert.ok(refs(first.cad,wall).length>=5);assert.equal(refs(first.cad,door).length,1,item.name+' evidenced door');
   assert.ok(geom(first.cad,'A-REVIEW').length);assert.ok(geom(first.flat,wall).every(e=>e.closed&&e.pts.length===4));
   const arc=geom(first.flat,door).find(e=>e.type==='arc'),[hx,hy,hr]=item.door;assert.ok(Math.abs(arc.r-hr*.01)<.03);assert.ok(Math.hypot(arc.c.x-hx*.01,arc.c.y-(800-hy)*.01)<.05,item.name+' measured hinge preserved');
   const dw=page.waitForEvent('download',{timeout:190000});await page.locator('#dwg').click();const dwg=await dw,buf=await fs.readFile(await dwg.path());assert.match(buf.subarray(0,6).toString(),/^AC10\d{2}$/);
   const round=await page.evaluate(arr=>new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),bytes=new Uint8Array(arr).buffer;w.onmessage=e=>{w.terminate();if(e.data.error)no(Error(e.data.error));else ok(new TextDecoder().decode(e.data.output))};w.onerror=no;w.postMessage({bytes,direction:'dwg-dxf'},[bytes])}),Array.from(buf));
   const rec=read(round);assert.equal(rec.cad.unitCode,6);assert.equal(refs(rec.cad,wall).length,refs(first.cad,wall).length);assert.equal(refs(rec.cad,door).length,1);
   const ra=geom(rec.flat,door).find(e=>e.type==='arc');assert.ok(Math.abs(ra.r-arc.r)<.001);assert.ok(Math.hypot(ra.c.x-arc.c.x,ra.c.y-arc.c.y)<.001);
   const bounds=m=>geom(m,wall).map(e=>[Math.min(...e.pts.map(p=>p.x)),Math.min(...e.pts.map(p=>p.y)),Math.max(...e.pts.map(p=>p.x)),Math.max(...e.pts.map(p=>p.y))].map(v=>v.toFixed(4)).join(':')).sort();
   assert.deepEqual(bounds(rec.flat),bounds(first.flat));
   const P=await import('../axo/plan.mjs'),plan=P.planOf(rec.flat);assert.ok(plan.segs.filter(e=>e[4]===wall).length>=20);assert.ok(plan.arcs.some(a=>Math.abs(a[2]-hr*.01)<.03));
   if(artifactDir){
    const path=require('node:path'),f=name=>path.join(artifactDir,item.name+name);
    await fs.writeFile(f('.jpg'),Buffer.from(item.jpg));await fs.writeFile(f('.dxf'),txt);await fs.writeFile(f('.dwg'),buf);await fs.writeFile(f('-roundtrip.dxf'),round);
    await fs.writeFile(f('-report.json'),JSON.stringify({fixture:item.name,source:'synthetic browser-generated JPG',units:'metres',wallBlocks:refs(first.cad,wall).length,doorBlocks:refs(first.cad,door).length,reviewEntities:geom(first.cad,'A-REVIEW').length,wallLayer:wall,doorLayer:door,reviewLayer:'A-REVIEW',doorRadiusM:arc.r,wallBoundsM:bounds(first.flat),roundtrip:'equal block counts, metric wall bounds to 0.1 mm and door centre/radius to 1 mm; AXO plan parser accepted walls and arc',qualification:'Candidate geometry only; no semantic/BIM certification; unknown ink remains for review.'},null,2));
   }
   console.log('PASS '+item.name+' JPG → DXF → DWG → DXF: '+refs(first.cad,wall).length+' wall INSERTs, one door INSERT, review retained, AXO plan parser walls + arc');
   if(item.name==='studio'){
    await page.locator('#exportBlocks').uncheck();assert.ok(await page.locator('#dxf').isDisabled());await page.locator('#review').click();await page.waitForFunction(()=>!document.querySelector('#dxf').disabled);
    const next=page.waitForEvent('download');await page.locator('#dxf').click();const a=await next,variant=CAD2DDxfParser.parse(await fs.readFile(await a.path(),'utf8'));assert.ok(!variant.entities.some(e=>e.type==='blockRef'));assert.ok(variant.entities.some(e=>e.type==='arc'&&e.layer===door));await page.locator('#exportBlocks').check();
   }
  }
  // Assisted scale: confirmed printed dimension, independent cross-check and
  // estimated doorway. Actual UI controls and actual DXF/DWG roundtrip.
  const uncertain=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1000;c.height=800;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,1000,800);g.fillStyle='black';for(let i=0;i<40;i++)g.fillRect(120+i*16,160+(i%9)*35,8,10);return Array.from(Uint8Array.from(atob(c.toDataURL('image/jpeg',.6).split(',')[1]),v=>v.charCodeAt(0)))});
  await page.locator('#file').setInputFiles({name:'ambiguous.jpg',mimeType:'image/jpeg',buffer:Buffer.from(uncertain)});await page.waitForFunction(()=>!document.querySelector('#mark').disabled);
  await page.locator('#mark').click();const ab=await page.locator('#preview').boundingBox();for(const x of [.1,.9])await page.locator('#preview').click({position:{x:ab.width*x,y:ab.height*.125}});await page.locator('#metres').fill('8');await page.locator('#review').click();await page.waitForFunction(()=>!document.querySelector('#dxf').disabled,{},{timeout:30000});
  assert.match(await page.locator('#loopMetrics').textContent(),/Not approved/);assert.ok(await page.locator('#loopLog li').count()>=3);console.log('PASS ambiguous JPG stopped with review rather than approval');
  await page.locator('#file').setInputFiles({name:'calibration-studio.jpg',mimeType:'image/jpeg',buffer:Buffer.from(rooms[0].jpg)});
  await page.waitForFunction(()=>!document.querySelector('#mark').disabled);
  const markRef=async(id,x0,x1,y)=>{await page.locator(id).click();const box=await page.locator('#preview').boundingBox();for(const x of [x0,x1])await page.locator('#preview').click({position:{x:box.width*x,y:box.height*y}})};
  await markRef('#mark',.1,.9,.125);await page.locator('#metres').fill('8');
  await page.locator('#secondaryEnabled').check();assert.ok(await page.locator('#review').isDisabled());
  await markRef('#mark2',.2,.4,.125);await page.locator('#metres2').fill('300');await page.locator('#units2').selectOption('cm');
  assert.match(await page.locator('#calibration').textContent(),/differ by/);assert.ok(await page.locator('#review').isDisabled());assert.ok(await page.locator('#dxf').isDisabled());
  await page.locator('#metres2').fill('200');assert.ok(await page.locator('#review').isEnabled());
  await page.locator('#review').click();await page.waitForFunction(()=>!document.querySelector('#dxf').disabled);
  const download=async(id)=>{const dl=page.waitForEvent('download',{timeout:190000});await page.locator(id).click();const d=await dl;return {name:d.suggestedFilename(),bytes:await fs.readFile(await d.path())}};
  let rp=await download('#calibration-report'),report=JSON.parse(rp.bytes.toString());
  assert.equal(report.estimated,false);assert.equal(report.reference,'primary');assert.ok(report.discrepancy<.03);assert.ok(Math.abs(report.k-.01)<.001);
  const known=await download('#dxf');assert.match(known.name,/-calibrated\.dxf$/);
  // Choose the source reference explicitly. 75 cm is a suggestion only; the
  // fixture door is 90 cm. Set the actual assumed value in centimetres.
  await page.locator('#secondaryEnabled').uncheck();await page.locator('#referenceType').selectOption('door-estimate');
  assert.equal(await page.locator('#metres').inputValue(),'0.75');await markRef('#mark',.43,.52,.7875);
  await page.locator('#units').selectOption('cm');await page.locator('#metres').fill('90');
  assert.ok(await page.locator('#confirmEstimated').isVisible());assert.ok(await page.locator('#review').isDisabled());
  await page.locator('#confirmEstimated').check();assert.ok(await page.locator('#review').isEnabled());
  await page.locator('#review').click();await page.waitForFunction(()=>!document.querySelector('#dxf').disabled);
  const selectedPass=await page.locator('#loopChoice').inputValue();await page.locator('#loopChoice').selectOption(selectedPass==='1'?'2':'1');assert.ok(await page.locator('#dxf').isEnabled());const alternateReport=JSON.parse((await download('#calibration-report')).bytes.toString());assert.equal(alternateReport.estimated,true);assert.ok(Math.abs(alternateReport.k-.01)<.001);await page.locator('#loopChoice').selectOption(selectedPass);
  rp=await download('#calibration-report');report=JSON.parse(rp.bytes.toString());assert.equal(report.estimated,true);assert.equal(report.confirmedEstimate,true);assert.equal(report.primary.kind,'door-estimate');assert.equal(report.primary.metres,.9);assert.ok(Math.abs(report.k-.01)<.001);
  const dx=await download('#dxf'),dw=await download('#dwg');
  assert.match(dx.name,/-estimated\.dxf$/);assert.match(dw.name,/-estimated\.dwg$/);assert.match(dw.bytes.subarray(0,6).toString(),/^AC10\d{2}$/);
  const round=await page.evaluate(arr=>new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),bytes=new Uint8Array(arr).buffer;w.onmessage=e=>{w.terminate();if(e.data.error)no(Error(e.data.error));else ok(new TextDecoder().decode(e.data.output))};w.onerror=no;w.postMessage({bytes,direction:'dwg-dxf'},[bytes])}),Array.from(dw.bytes));
  const a=CAD2DDxfParser.parse(dx.bytes.toString()),r=CAD2DDxfParser.parse(round);
  assert.equal(a.unitCode,6);assert.equal(r.unitCode,6);assert.equal(r.entities.filter(e=>e.type==='blockRef').length,a.entities.filter(e=>e.type==='blockRef').length);
  const af=CAD2DDxfParser.parse(dx.bytes.toString(),{explodeInserts:true}),rf=CAD2DDxfParser.parse(round,{explodeInserts:true});
  const span=q=>{const xs=q.entities.filter(e=>e.layer==='A-WALL-CANDIDATE').flatMap(e=>e.pts.map(p=>p.x));return Math.max(...xs)-Math.min(...xs)};
  assert.ok(Math.abs(span(af)-span(rf))<.001);assert.ok(Math.abs(span(af)-6.5)<.2);
  // A real printed/known secondary cota takes precedence over a compatible estimate.
  await page.locator('#secondaryEnabled').check();await markRef('#mark2',.1,.75,.125);await page.locator('#metres2').fill('6.5');
  assert.equal(await page.locator('#confirmEstimated').isVisible(),false);assert.ok(await page.locator('#review').isEnabled());
  await page.locator('#review').click();await page.waitForFunction(()=>!document.querySelector('#dxf').disabled);
  rp=await download('#calibration-report');report=JSON.parse(rp.bytes.toString());assert.equal(report.estimated,false);assert.equal(report.reference,'secondary');assert.equal(report.confirmedEstimate,false);
  // Changing any calibration inputs invalidates the old drawing/export.
  await page.locator('#secondaryEnabled').uncheck();assert.ok(await page.locator('#dxf').isDisabled());assert.ok(await page.locator('#review').isDisabled());
  await page.locator('#referenceType').selectOption('wc-estimate');assert.equal(await page.locator('#metres').inputValue(),'');assert.ok(await page.locator('#review').isDisabled());
  console.log('PASS assisted scale: secondary cross-check, 5% discrepancy block, explicit estimate confirmation, known cota priority, JSON scale report and estimated DXF/DWG roundtrip');
  await page.locator('#language').click();assert.equal(await page.locator('h1').innerText(),'Vectorizar una planta');
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.goto(new URL('/mind/?lang=es',base).href);const opened=page.context().waitForEvent('page');await page.locator('#vectorizePlan').click();const next=await opened;await next.waitForURL(/\/plan-vectorize(?:\.html)?\?lang=es/);console.log('PASS Spanish Mind route and mobile viewport');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
