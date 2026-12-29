/* Actual Blackline stock raster sheets, calibrated by visible printed outer
   dimensions; independent truth comes from paired original stock DXF layers.
   Distinct plan IDs frozen before evaluation. PNG variant is a lossless
   re-encoding of one stock JPEG, not a second independent geometry sample. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),zlib=require('node:zlib'),{chromium}=require('playwright');
require('../cad-dxf-parser.js');
const root=path.resolve(__dirname,'..'),url=process.env.CONVERT_URL||'http://127.0.0.1:8765/convert/plan-vectorize.html';
const cases=[
 {id:'T-M-025a',split:'development',anchor:[139,307],right:893,metres:5,truth:4},
 {id:'T-1D-042a',split:'development',anchor:[126,272],right:928,metres:6.10,truth:5},
 {id:'T-2D-055b',split:'holdout',anchor:[114,238],right:962,metres:7.55,truth:6},
 {id:'T-3D-100a',split:'holdout',anchor:[90,175],right:1024,metres:12.15,truth:8},
 {id:'T-2D-L-075b',split:'holdout',anchor:[104,213],right:986,metres:9.00,truth:9}
];
function truthWindows(model){const groups=new Map();for(const e of model.entities){if(e.type!=='line'||!/^VENTANAS$/i.test(e.layer))continue;const dx=e.b.x-e.a.x,dy=e.b.y-e.a.y,axis=Math.abs(dx)>Math.abs(dy)?0:1;if(Math.min(Math.abs(dx),Math.abs(dy))>.015)continue;const u=axis?'y':'x',v=axis?'x':'y',a=Math.min(e.a[u],e.b[u]),b=Math.max(e.a[u],e.b[u]);if(b-a<.34)continue;const cross=(e.a[v]+e.b[v])/2,key=axis+':'+Math.round(a*100)+':'+Math.round(b*100);if(!groups.has(key))groups.set(key,{axis,a,b,rails:[]});groups.get(key).rails.push(cross)}
 const out=[];for(const g of groups.values()){g.rails.sort((a,b)=>a-b);const c=[];for(const v of g.rails){const q=c.at(-1);if(q&&v-q.at(-1)<.44){if(v-q.at(-1)>.002)q.push(v)}else c.push([v])}for(const r of c)if(r.length>=3&&r.at(-1)-r[0]>=.075&&r.at(-1)-r[0]<=.43){const along=(g.a+g.b)/2,pair=r.slice(1).map((v,i)=>({d:v-r[i],v:(v+r[i])/2})).sort((a,b)=>a.d-b.d)[0],cross=pair&&pair.d<.12?pair.v:(r[0]+r.at(-1))/2;out.push({axis:g.axis,center:g.axis?[cross,along]:[along,cross],width:g.b-g.a,rails:r.length})}}return out}

function markerMatch(candidates,truth,cal){
 const world=p=>[cal.x0+(p[0]-cal.anchor[0])*cal.k,cal.y1-(p[1]-cal.anchor[1])*cal.k],possible=[];
 for(const [i,q] of candidates.entries())for(const [j,b] of truth.entries()){
  if(q.axis!==b.axis)continue;const c=world(q.center),d=Math.hypot(c[0]-b.center[0],c[1]-b.center[1]),err=Math.abs(q.width*cal.k-b.width);
  if(d<=.13&&err<=.15)possible.push({i,j,d,err,cost:d+err});
 }
 const I=new Set(),J=new Set(),matches=[];for(const p of possible.sort((a,b)=>a.cost-b.cost)){if(I.has(p.i)||J.has(p.j))continue;I.add(p.i);J.add(p.j);matches.push(p)}
 return {tp:I.size,fp:candidates.length-I.size,fn:truth.length-J.size,precision:candidates.length?I.size/candidates.length:null,recall:truth.length?I.size/truth.length:null,centreError:matches.map(x=>x.d),widthError:matches.map(x=>x.err),unmatched:candidates.map((q,i)=>I.has(i)?null:{centre:world(q.center),width:q.width*cal.k,axis:q.axis}).filter(Boolean)};
}
function truthWalls(model){return model.entities.filter(e=>e.layer==='MUROS'&&e.type==='polyline'&&e.closed&&e.pts?.length>=4).map(e=>[Math.min(...e.pts.map(p=>p.x)),Math.min(...e.pts.map(p=>p.y)),Math.max(...e.pts.map(p=>p.x)),Math.max(...e.pts.map(p=>p.y))])}
function wallIoU(pred,truth,cal,w,h){const a=new Uint8Array(w*h),b=new Uint8Array(w*h),px=x=>(x-cal.x0)/cal.k+cal.anchor[0],py=y=>(cal.y1-y)/cal.k+cal.anchor[1],fill=(m,r)=>{const x0=Math.max(0,Math.ceil(r[0]-.5)),y0=Math.max(0,Math.ceil(r[1]-.5)),x1=Math.min(w,Math.ceil(r[2]-.5)),y1=Math.min(h,Math.ceil(r[3]-.5));for(let y=y0;y<y1;y++)m.fill(1,y*w+x0,y*w+x1)};for(const r of pred)fill(a,r);for(const q of truth)fill(b,[px(q[0]),py(q[3]),px(q[2]),py(q[1])]);let both=0,union=0,t=0,p=0;for(let i=0;i<a.length;i++){both+=a[i]&&b[i];union+=a[i]||b[i];p+=a[i];t+=b[i]}return {iou:both/union,precision:both/p,recall:both/t}}
async function evaluate(page,item,bytes,png=false){return await page.evaluate(async ({b64,item,png})=>{
 const image=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src='data:image/jpeg;base64,'+b64});
 const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);
 if(png){const encoded=canvas.toDataURL('image/png'),i=await new Promise((ok,no)=>{const x=new Image();x.onload=()=>ok(x);x.onerror=no;x.src=encoded});g.clearRect(0,0,canvas.width,canvas.height);g.drawImage(i,0,0)}
 const w=canvas.width,h=canvas.height,rgba=g.getImageData(0,0,w,h).data,k=item.metres/(item.right-item.anchor[0]),A=BlacklinePlanArchitecture,T=BlacklinePlanTrace,F=BlacklinePlanLoop;
 const settings={k,threshold:160,normalizeLight:true,minArea:4,trace:T.trace,recognizeDoors:true},off=A.rebuild(rgba,w,h,{...settings,recognizeWindows:false}),on=A.rebuild(rgba,w,h,{...settings,recognizeWindows:true});
 const exportDXF=(q,blocks)=>T.dxf(q.paths,k,h,q.layers,{blocks,doors:q.doors,windows:q.windows});
 const dxf=exportDXF(on,true),alt=exportDXF(on,false),baseline=F.auditDXF(CAD2DDxfParser.parse(exportDXF(off,true),{explodeInserts:true,tagBlocks:true}),F.reference(rgba,w,h,k),off.audit).metrics,post=F.auditDXF(CAD2DDxfParser.parse(dxf,{explodeInserts:true,tagBlocks:true}),F.reference(rgba,w,h,k),on.audit).metrics;
 return {w,h,k,off:{wallRects:off.wallRects,doors:off.doors,windows:off.windows,audit:off.audit},on:{wallRects:on.wallRects,doors:on.doors,windows:on.windows,audit:on.audit},baseline,post,dxf,alt};
 },{b64:bytes.toString('base64'),item,png})}
async function roundtrip(page,dxf){return await page.evaluate(async text=>{
 const convert=(buf,direction)=>new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),timer=setTimeout(()=>{w.terminate();no(Error('worker timeout '+direction))},180000);w.onmessage=e=>{clearTimeout(timer);w.terminate();e.data.error?no(Error(e.data.error)):ok(e.data.output)};w.onerror=e=>{clearTimeout(timer);w.terminate();no(Error(e.message))};w.postMessage({bytes:buf,direction,allowPartial:false},[buf])});
 const dw=await convert(new TextEncoder().encode(text).buffer,'dxf-dwg'),header=new TextDecoder().decode(dw.slice(0,6)),dx=await convert(dw,'dwg-dxf');return {header,dxf:new TextDecoder().decode(dx)};
 },dxf)}
function compareRound(before,after){
 const layer='A-WINDOW-CANDIDATE',read=t=>({raw:CAD2DDxfParser.parse(t),flat:CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true})}),a=read(before),b=read(after);assert.equal(b.raw.unitCode,6);
 for(const l of ['A-WINDOW-CANDIDATE','A-WALL-CANDIDATE','A-DOOR-CANDIDATE'])assert.equal(b.raw.entities.filter(e=>e.layer===l&&e.type==='blockRef').length,a.raw.entities.filter(e=>e.layer===l&&e.type==='blockRef').length,l+' block count roundtrip');
 const lines=m=>m.flat.entities.filter(e=>e.layer===layer&&e.type==='line').map(e=>[[e.a.x,e.a.y],[e.b.x,e.b.y]].map(p=>p.map(v=>+v.toFixed(4)).join(',')).sort().join(';')).sort();assert.deepEqual(lines(b),lines(a),'window rail coordinates survive DWG roundtrip');return lines(b).length;
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const report=[],rounds=[];try{
  const page=await browser.newPage();await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>window.BlacklinePlanArchitecture&&window.BlacklinePlanLoop&&window.BlacklinePlanOpenings?.detectWindows);
  for(const item of cases){
   const dir=path.join(root,'assets/arq-tipologias/v1'),bytes=await fs.readFile(path.join(dir,item.id+'.jpg')),source=zlib.gunzipSync(await fs.readFile(path.join(dir,item.id+'.dxf.gz'))).toString('utf8'),m=CAD2DDxfParser.parse(source,{explodeInserts:true,tagBlocks:true});assert.equal(m.unitCode,6);
   const truth=truthWindows(m),walls=truthWalls(m);assert.equal(truth.length,item.truth,item.id+' paired source truth');const bounds=[Math.min(...walls.map(q=>q[0])),Math.min(...walls.map(q=>q[1])),Math.max(...walls.map(q=>q[2])),Math.max(...walls.map(q=>q[3]))];assert.ok(Math.abs(bounds[2]-bounds[0]-item.metres)<.01);
   const r=await evaluate(page,item,bytes),cal={anchor:item.anchor,k:r.k,x0:bounds[0],y1:bounds[3]};
   assert.deepEqual(r.off.wallRects,r.on.wallRects,item.id+' wall geometry unchanged');assert.deepEqual(r.off.doors,r.on.doors,item.id+' existing door recognition unchanged');assert.equal(r.off.windows.length,0);
   assert.equal(r.off.audit.residualInkPixels-r.on.audit.residualInkPixels,r.on.audit.windowInkPixels,item.id+' exactly claimed source ink');assert.equal(r.on.audit.unsupportedPixels,0);
   const match=markerMatch(r.on.windows,truth,cal),wi=wallIoU(r.on.wallRects,walls,cal,r.w,r.h),raw=CAD2DDxfParser.parse(r.dxf),flat=CAD2DDxfParser.parse(r.alt);
   assert.equal(raw.entities.filter(e=>e.layer==='A-WINDOW-CANDIDATE'&&e.type==='blockRef').length,r.on.windows.length);assert.equal(flat.entities.filter(e=>e.layer==='A-WINDOW-CANDIDATE'&&e.type==='line').length,r.on.windows.reduce((n,x)=>n+x.rails.length,0));
   const row={...item,raster:[r.w,r.h],calibrationMetresPerPixel:r.k,before:{windows:0,tp:0,fp:0,fn:truth.length,doors:r.off.doors.length,wallIoU:wi.iou,residualInk:r.off.audit.residualInkPixels,contrast:r.baseline},after:{...match,windows:r.on.windows.length,doors:r.on.doors.length,wallIoU:wi.iou,wallPrecision:wi.precision,wallRecall:wi.recall,residualInk:r.on.audit.residualInkPixels,contrast:r.post}};
   report.push(row);console.log('STOCK WINDOW '+JSON.stringify({id:item.id,split:item.split,truth:truth.length,detected:r.on.windows.length,tp:match.tp,fp:match.fp,fn:match.fn,wallIoU:wi.iou,doors:r.on.doors.length,residualBefore:r.off.audit.residualInkPixels,residualAfter:r.on.audit.residualInkPixels,windowPrecision:r.post.windowPrecision,unsupportedWindows:r.post.unsupportedWindows,unmatched:match.unmatched}));
   // Aggregate false positives are gated after all fixed geometries have run.
   if(match.tp>0&&match.fp===0&&(!rounds.some(x=>x.split===item.split)||item.id==='T-2D-L-075b')){
    const dw=await roundtrip(page,r.dxf);assert.match(dw.header,/^AC10\d{2}$/);const count=compareRound(r.dxf,dw.dxf);rounds.push({id:item.id,split:item.split,format:'stock JPG',windowLines:count});
   }
   if(item.id==='T-2D-L-075b'){
    const p=await evaluate(page,item,bytes,true);assert.deepEqual(p.on.windows,r.on.windows,'lossless PNG re-encoding preserves stock recognition');assert.deepEqual(p.on.wallRects,r.on.wallRects);assert.deepEqual(p.on.doors,r.on.doors);
    if(match.tp>0&&match.fp===0&&p.on.windows.length){const dw=await roundtrip(page,p.dxf);assert.match(dw.header,/^AC10\d{2}$/);rounds.push({id:item.id,split:item.split,format:'PNG re-encoded from same stock JPG',windowLines:compareRound(p.dxf,dw.dxf)})}
   }
  }
  const metrics=split=>{const a=report.filter(x=>x.split===split),truth=a.reduce((n,x)=>n+x.truth,0),tp=a.reduce((n,x)=>n+x.after.tp,0),fp=a.reduce((n,x)=>n+x.after.fp,0);return {plans:a.length,truth,tp,fp,fn:truth-tp,precision:tp+fp?tp/(tp+fp):null,recall:tp/truth,baselineRecall:0}};
  const summary={development:metrics('development'),holdout:metrics('holdout'),roundtrip:rounds,qualification:'Actual local stock JPEG drawings with paired DXF layer truth. Visible dimension anchors, approximate raster registration only. PNG is lossless re-encoding of existing JPEG, not another geometry. No generalization claim beyond this frozen bank; unknown ink and ambiguous symbols remain review.'};
  console.log('STOCK WINDOW SUMMARY '+JSON.stringify(summary));const artifact=process.env.CONVERT_ARTIFACT_DIR;if(artifact){await fs.mkdir(artifact,{recursive:true});await fs.writeFile(path.join(artifact,'stock-window-benchmark.json'),JSON.stringify({summary,report},null,2))}
  const tested=report.find(x=>x.split==='development'&&x.after.tp>0&&x.after.fp===0);
  if(tested){
   const name=tested.id+'.jpg',bytes=await fs.readFile(path.join(root,'assets/arq-tipologias/v1',name));await page.locator('#imageMethod').selectOption('architectural');await page.locator('#file').setInputFiles({name,mimeType:'image/jpeg',buffer:bytes});await page.waitForFunction(()=>!document.querySelector('#mark').disabled,{},{timeout:30000});
   assert.ok(await page.locator('#recognizeWindows').isChecked());await page.locator('#mark').click();const box=await page.locator('#preview').boundingBox();
   for(const x of [tested.anchor[0],tested.right])await page.locator('#preview').click({position:{x:box.width*x/tested.raster[0],y:box.height*tested.anchor[1]/tested.raster[1]}});
   await page.locator('#metres').fill(String(tested.metres));await page.locator('#review').click();await page.waitForFunction(()=>!document.querySelector('#dxf').disabled,{},{timeout:30000});const audit=await page.locator('#audit').textContent();assert.match(audit,/possible windows: [1-9]/i);assert.ok(await page.locator('#layerLegend .window').isVisible());
   const download=page.waitForEvent('download');await page.locator('#dxf').click();const d=await download,source=await fs.readFile(await d.path(),'utf8'),out=CAD2DDxfParser.parse(source);assert.ok(out.entities.some(e=>e.type==='blockRef'&&e.layer==='A-WINDOW-CANDIDATE'));console.log('PASS stock actual JPG upload, declared dimension, Foreman passes, window controls and editable DXF '+tested.id);
  }
  assert.equal(summary.development.fp,0,'development zero false windows');assert.ok(summary.development.tp>=2,'development must recover evidenced windows');assert.ok(summary.holdout.tp>=3&&summary.holdout.fp===0,'holdout must recover at least three windows, zero false positives');assert.ok(report.filter(x=>x.split==='holdout'&&x.after.tp>0).length>=2,'independent geometries');assert.ok(rounds.some(x=>x.split==='holdout')&&rounds.some(x=>x.split==='development'),'actual stock DWG roundtrip in both splits');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
