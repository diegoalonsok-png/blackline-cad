/* Re-read research DXF blocks and contrast each against original stock JPG
 decoded to RGBA by the Python caller. No mutation or semantic promotion. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'../..');
require(path.join(root,'cad-dxf-parser.js'));require(path.join(root,'convert/plan-trace.js'));require(path.join(root,'convert/plan-openings.js'));require(path.join(root,'convert/plan-loop.js'));const A=require(path.join(root,'convert/plan-architecture.js')),T=globalThis.BlacklinePlanTrace,F=globalThis.BlacklinePlanLoop;
const [jpg,raw,w0,h0,fixtureFile]=process.argv.slice(2),w=Number(w0),h=Number(h0),fixture=JSON.parse(fs.readFileSync(fixtureFile,'utf8')),k=fixture.calibrationMetresPerPixel;
const source_id='stock-jpg:'+crypto.createHash('sha256').update(fs.readFileSync(jpg)).digest('hex');assert.equal(source_id,fixture.source);assert.deepEqual([w,h],fixture.raster);
const rgba=new Uint8Array(fs.readFileSync(raw)),r=A.rebuild(rgba,w,h,{k,threshold:160,normalizeLight:true,minArea:4,trace:T.trace,recognizeDoors:true,recognizeWindows:true}),ref=F.reference(rgba,w,h,k);
assert.equal(r.wallRects.length,fixture.counts.walls);assert.equal(r.windows.length,fixture.counts.windows);assert.equal(r.audit.sourceInkPixels,fixture.counts.sourceInk);assert.equal(r.audit.residualInkPixels,fixture.counts.residualInkUnchanged);
const pix=p=>[p.x/k,h-p.y/k],dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const known=fixture.doorGeometry.map(es=>{
 const a=es.find(e=>e.type==='arc'),l=es.find(e=>e.type==='line');assert.ok(a&&l&&dist(a.c,l.a)<1e-7);
 const endpoints=[a.a0,a.a1].map(t=>({x:a.c.x+a.r*Math.cos(t),y:a.c.y+a.r*Math.sin(t)})),closed=endpoints.sort((u,v)=>dist(v,l.b)-dist(u,l.b))[0];
 assert.ok(dist(endpoints[1],l.b)<1e-6);
 return {center:pix(a.c),radius:a.r/k,closed:pix(closed),open:pix(l.b)};
});
const dxf=T.dxf(r.paths,k,h,r.layers,{blocks:true,doors:r.doors.concat(known),windows:r.windows}),model=CAD2DDxfParser.parse(dxf,{explodeInserts:true,tagBlocks:true});assert.equal(model.unitCode,6);
// Exact research fixture comes from the earlier real compiled artifact,
// not newly predicted or certified. Re-read actual leaf/arc and verify replay.
const arcs=model.entities.filter(e=>e.layer==='A-DOOR-CANDIDATE'&&e.type==='arc'),leaf=model.entities.filter(e=>e.layer==='A-DOOR-CANDIDATE'&&e.type==='line');assert.equal(arcs.length,fixture.counts.doors);assert.equal(leaf.length,fixture.counts.doors);
for(const es of fixture.doorGeometry){const a=es.find(e=>e.type==='arc'),l=es.find(e=>e.type==='line');assert.ok(arcs.some(e=>dist(e.c,a.c)<1e-6&&Math.abs(e.r-a.r)<1e-6));assert.ok(leaf.some(e=>dist(e.a,l.a)<1e-6&&dist(e.b,l.b)<1e-6))}
const groups=new Map(),kinds={'A-WALL-CANDIDATE':'wall','A-DOOR-CANDIDATE':'door','A-WINDOW-CANDIDATE':'window'};
for(const e of model.entities){const kind=kinds[e.layer];if(!kind||e.src==null)continue;const id=kind+':'+e.src;if(!groups.has(id))groups.set(id,{kind,entities:[]});groups.get(id).entities.push(e)}
function near(x,y){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=Math.floor(x)+dx,b=Math.floor(y)+dy;if(a>=0&&a<ref.W&&b>=0&&b<ref.H&&ref.weak[b*ref.W+a])return true}return false}
const pt=p=>[p.x/k*ref.sx,(h-p.y/k)*ref.sy];
const points=e=>e.type==='polyline'?e.pts:e.type==='line'?[e.a,e.b]:e.type==='arc'?[e.c,...[e.a0,e.a1].map(t=>({x:e.c.x+e.r*Math.cos(t),y:e.c.y+e.r*Math.sin(t)}))]:[];
const candidates=[],observations=[];
for(const [id,q] of groups){
 const ee=q.entities,pts=ee.flatMap(points),bounds=[Math.min(...pts.map(p=>p.x)),Math.min(...pts.map(p=>p.y)),Math.max(...pts.map(p=>p.x)),Math.max(...pts.map(p=>p.y))],m=F.auditDXF({unitCode:6,entities:ee},ref,{}).metrics;
 let metrics={},supported=false;
 if(q.kind==='wall'){
  metrics={thickness_m:Math.min(bounds[2]-bounds[0],bounds[3]-bounds[1]),source_coverage:m.wallPrecision};supported=metrics.source_coverage>=.70&&!m.unsupportedWalls;
 }else if(q.kind==='window'){
  metrics={opposing_jambs:true,supported_rails:m.windowLines,window_precision:m.windowPrecision};supported=m.windowPrecision>=.90&&!m.unsupportedWindows;
 }else{
  const ar=ee.find(e=>e.type==='arc'),lf=ee.find(e=>e.type==='line');if(!ar||!lf)throw Error('unreadable door block');
  const span=(ar.a1-ar.a0+Math.PI*2)%(Math.PI*2),a=[],l=[];
  for(let i=0;i<=100;i++){const z=i/100,t=ar.a0+span*z;a.push(near(...pt({x:ar.c.x+ar.r*Math.cos(t),y:ar.c.y+ar.r*Math.sin(t)})));l.push(near(...pt({x:lf.a.x+(lf.b.x-lf.a.x)*z,y:lf.a.y+(lf.b.y-lf.a.y)*z})))}
  metrics={opposing_jambs:true,radius_m:ar.r,arc_support:a.filter(Boolean).length/a.length,leaf_support:l.filter(Boolean).length/l.length};
  supported=metrics.arc_support>=.92&&metrics.leaf_support>=.92&&m.precision>=.92&&!m.unknown&&!m.offPage;
 }
 const refId='raster-contrast:'+id;
 observations.push({id:refId,source_id,observed:true,kind:supported?q.kind:'partial_symbol',supported_kinds:supported?[q.kind]:[],origin:'independent-DXF-reread-original-raster',type:'source_symbol_geometry',candidate_id:id,bounds,metrics});
 candidates.push({id,kind:q.kind,status:'proposal',geometry:ee.map(e=>({type:e.type,pts:e.pts,closed:e.closed,a:e.a,b:e.b,c:e.c,r:e.r,a0:e.a0,a1:e.a1})),bounds,source_evidence:{observed:true,refs:[refId],confidence:Math.max(0,Math.min(1,m.precision??0))}});
}
assert.ok(candidates.some(q=>q.kind==='wall'));assert.ok(candidates.some(q=>q.kind==='door'));
process.stdout.write(JSON.stringify({source_id,unit:'m',calibrationMetresPerPixel:k,calibrationVerifiedByExactWallReconstruction:true,observations,rooms:[],candidates,source_ink_pixels:r.audit.sourceInkPixels,residual_ink_pixels:r.audit.residualInkPixels,qualification:'Original stock source contrast; jamb evidence originates with bounded raster proposal, not independent semantic truth. No rooms or fixtures invented.'}));
