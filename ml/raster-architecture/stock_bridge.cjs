/* Research only: export paired stock geometry for labels and run the unchanged
 Convert raster vectorizer independently from DXF. No production imports. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),dir=path.join(root,'assets/arq-tipologias/v1');
require(path.join(root,'cad-dxf-parser.js'));require(path.join(root,'convert/plan-trace.js'));require(path.join(root,'convert/plan-openings.js'));require(path.join(root,'convert/plan-loop.js'));const A=require(path.join(root,'convert/plan-architecture.js')),T=globalThis.BlacklinePlanTrace;
const idRE=/^T-[0-9A-Z-]+[a-z]$/;
function truth(id){
 const source=zlib.gunzipSync(fs.readFileSync(path.join(dir,id+'.dxf.gz'))).toString('utf8'),m=CAD2DDxfParser.parse(source,{explodeInserts:true,tagBlocks:true});
 if(m.unitCode!==6)throw Error(id+' not metres');
 const walls=m.entities.filter(e=>e.layer==='MUROS'&&e.type==='polyline'&&e.closed&&e.pts?.length>=4).map(e=>[Math.min(...e.pts.map(p=>p.x)),Math.min(...e.pts.map(p=>p.y)),Math.max(...e.pts.map(p=>p.x)),Math.max(...e.pts.map(p=>p.y))]).filter(q=>q[2]>q[0]&&q[3]>q[1]);
 if(!walls.length)throw Error(id+' no wall truth');
 const x0=Math.min(...walls.map(q=>q[0])),y0=Math.min(...walls.map(q=>q[1])),x1=Math.max(...walls.map(q=>q[2])),y1=Math.max(...walls.map(q=>q[3]));
 const doors=m.entities.filter(e=>e.layer==='PUERTAS'&&e.type==='arc'&&e.r>=.55&&e.r<=1.25&&Math.abs(((e.a1-e.a0+Math.PI*2)%(Math.PI*2))-Math.PI/2)<.10).map(e=>({center:[e.c.x,e.c.y],radius:e.r,ends:[e.a0,e.a1].map(t=>[e.c.x+e.r*Math.cos(t),e.c.y+e.r*Math.sin(t)])}));
 const norm=walls.map(q=>q.map((v,i)=>Math.round((v-(i%2?y0:x0))*1000))).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 // Fingerprint wall geometry, not image encoding. All variants in a named family
 // are also grouped by the Python split.
 return {id,wallFingerprint:crypto.createHash('sha256').update(JSON.stringify(norm)).digest('hex'),bounds:[x0,y0,x1,y1],walls,doors};
}
if(process.argv[2]==='truth'){
 const index=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8')),rows=[],fail=[];
 for(const e of index){if(!idRE.test(e.code))continue;try{const q=truth(e.code);rows.push({...q,style:e.style,program:e.program,area:e.area,family:e.code.replace(/[a-z]$/,'')})}catch(err){fail.push({id:e.code,error:String(err.message)})}}
 process.stdout.write(JSON.stringify({rows,fail}));
}else if(process.argv[2]==='raster'){
 const [raw,w0,h0,k0]=process.argv.slice(3),w=Number(w0),h=Number(h0),k=Number(k0),rgba=new Uint8Array(fs.readFileSync(raw));
 const r=A.rebuild(rgba,w,h,{k,threshold:160,normalizeLight:true,minArea:4,trace:T.trace,recognizeDoors:true,recognizeWindows:true});
 const norm=A.normalize(rgba,w,h,{k,threshold:160}).rgba;
 fs.writeFileSync(raw+'.norm',norm);process.stdout.write(JSON.stringify({walls:r.wallRects,doors:r.doors,windows:r.windows,audit:r.audit}));
}else if(process.argv[2]==='compile'){
 const assert=require('node:assert/strict');
 const [raw,w0,h0,k0,proposalFile,prefix]=process.argv.slice(3),w=Number(w0),h=Number(h0),k=Number(k0),rgba=new Uint8Array(fs.readFileSync(raw));
 const r=A.rebuild(rgba,w,h,{k,threshold:160,normalizeLight:true,minArea:4,trace:T.trace,recognizeDoors:true,recognizeWindows:true});
 const specs=JSON.parse(fs.readFileSync(proposalFile,'utf8')),F=globalThis.BlacklinePlanLoop,ref=F.reference(rgba,w,h,k);
 const parse=t=>CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true}),doors=specs.map(x=>x.door);
 const encode=ds=>T.dxf(r.paths,k,h,r.layers,{blocks:true,doors:ds,windows:r.windows});
 const baseline=encode(r.doors),base=parse(baseline),BM=F.auditDXF(base,ref,r.audit).metrics;
 const qmodel=d=>parse(T.dxf([[]],k,h,['A-REVIEW'],{blocks:true,doors:[d]}));
 const near=(x,y)=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=Math.floor(x)+dx,b=Math.floor(y)+dy;if(a>=0&&a<ref.W&&b>=0&&b<ref.H&&ref.weak[b*ref.W+a])return true}return false};
 const pt=p=>[p.x/k*ref.sx,(h-p.y/k)*ref.sy];
 function measure(model){
  const ar=model.entities.filter(e=>e.type==='arc'&&e.layer==='A-DOOR-CANDIDATE'),lf=model.entities.filter(e=>e.type==='line'&&e.layer==='A-DOOR-CANDIDATE');
  assert.equal(model.unitCode,6);assert.equal(ar.length,1);assert.equal(lf.length,1);
  const d=ar[0],l=lf[0],span=(d.a1-d.a0+Math.PI*2)%(Math.PI*2),arcHit=[],leafHit=[];
  for(let i=0;i<=100;i++){
   const z=i/100,t=d.a0+z*span;
   arcHit.push(near(...pt({x:d.c.x+d.r*Math.cos(t),y:d.c.y+d.r*Math.sin(t)})));
   leafHit.push(near(...pt({x:l.a.x+(l.b.x-l.a.x)*z,y:l.a.y+(l.b.y-l.a.y)*z})));
  }
  return {arcSupport:arcHit.filter(Boolean).length/arcHit.length,leafSupport:leafHit.filter(Boolean).length/leafHit.length,metres:d.r,center:[d.c.x,d.c.y],ends:[[d.c.x+d.r*Math.cos(d.a0),d.c.y+d.r*Math.sin(d.a0)],[d.c.x+d.r*Math.cos(d.a1),d.c.y+d.r*Math.sin(d.a1)]]};
 }
 const individual=doors.map((d,i)=>{const m=qmodel(d),a=F.auditDXF(m,ref,{}).metrics,proof=measure(m);return {i,...proof,precision:a.precision,offPage:a.offPage,unknown:a.unknown,sourceGate:proof.arcSupport>=.92&&proof.leafSupport>=.92&&a.precision>=.92&&!a.offPage&&!a.unknown}});
 const passed=doors.filter((d,i)=>individual[i].sourceGate),proposed=encode(r.doors.concat(doors)),supported=encode(r.doors.concat(passed));
 const compare=(text,extra)=>{const m=parse(text),raw=CAD2DDxfParser.parse(text),orig=CAD2DDxfParser.parse(baseline);
  assert.equal(m.unitCode,6);assert.equal(raw.unitCode,6);
  const signature=(m,layer)=>m.entities.filter(e=>e.layer===layer).map(e=>JSON.stringify({type:e.type,closed:e.closed,pts:e.pts,a:e.a,b:e.b,c:e.c,r:e.r,a0:e.a0,a1:e.a1})).sort();
  for(const layer of ['A-WALL-CANDIDATE','A-WINDOW-CANDIDATE','A-REVIEW']){
   assert.deepEqual(signature(m,layer),signature(base,layer),'existing geometry must not change '+layer);
   assert.equal(raw.entities.filter(e=>e.layer===layer&&e.type==='blockRef').length,orig.entities.filter(e=>e.layer===layer&&e.type==='blockRef').length);
  }
  assert.equal(raw.entities.filter(e=>e.layer==='A-DOOR-CANDIDATE'&&e.type==='blockRef').length,r.doors.length+extra);
  assert.equal(m.entities.filter(e=>e.layer==='A-DOOR-CANDIDATE'&&e.type==='arc').length,r.doors.length+extra);
  assert.equal(m.entities.filter(e=>e.layer==='A-DOOR-CANDIDATE'&&e.type==='line').length,r.doors.length+extra);
  return F.auditDXF(m,ref,r.audit).metrics;
 };
 const PM=compare(proposed,doors.length),SM=compare(supported,passed.length);
 if(prefix){fs.writeFileSync(prefix+'-baseline.dxf',baseline);fs.writeFileSync(prefix+'-proposal-NOT-APPROVED.dxf',proposed);fs.writeFileSync(prefix+'-source-gated-NOT-APPROVED.dxf',supported)}
 process.stdout.write(JSON.stringify({individual,originalDoors:r.doors.length,proposalDoors:doors.length,sourceGateDoors:passed.length,unchangedWallWindowReview:true,residualInkUnchanged:r.audit.residualInkPixels,baseline:BM,proposal:PM,sourceGated:SM,warning:'Research only; original review geometry retained and can overlap candidates. No semantic approval.'}));
}else throw Error('mode');
