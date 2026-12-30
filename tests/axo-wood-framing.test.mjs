import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const {woodAssembly,woodReferenceLines,schematicFraming,STUD_SIZES}=await import('../axo/wood-framing.mjs');
const {cleanPiece}=await import('../axo/pieces.mjs');
const {build}=await import('../axo/model.mjs');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
test('actual dressed dimensions and editable layer sums, no region automatic conversion',()=>{
 for(const [id,w] of [['2x4-interior',4.5],['2x6-plumbing',6.5],['2x6-exterior',7.1875]]){
  const a=woodAssembly({id});near(a.thickness,w);near(a.metres,w*.0254);
 }
 assert.equal(STUD_SIZES['2x4'].thickness,1.5);assert.equal(STUD_SIZES['2x6'].width,5.5);assert.equal(STUD_SIZES['2x12'].width,11.25);
 const raw={o:'wall',x:2,y:1,r:90,p:{w:4,t:.23,h:2.7}},unchanged=cleanPiece(raw);
 assert.equal(unchanged.p.t,.23);assert.equal(unchanged.wood,undefined);
 const next=cleanPiece({...raw,wood:{id:'2x6-exterior',cladding:.875,sheathing:.5,wrb:.03,datum:'sheathing',spacing:24}});
 near(next.p.t,(.5+5.5+.5+.03+.875)*.0254);assert.equal(next.x,2);assert.equal(next.y,1);assert.equal(next.r,90);
 const manual=cleanPiece({...next,wood:null});near(manual.p.t,next.p.t);assert.equal(manual.wood,undefined);\n const a=woodAssembly(next.wood);near(a.spacing,.6096);
 const lines=woodReferenceLines(next,'face-of-stud');assert.equal(lines.length,2);
 near(lines[1].offsetMetres-lines[0].offsetMetres,5.5*.0254);near(lines[0].a[1],-1);near(lines[0].b[1],3);
 const center=woodReferenceLines(next,'centerline')[0];near(center.offsetMetres,(lines[0].offsetMetres+lines[1].offsetMetres)/2);
 assert.equal(woodReferenceLines(next,'sheathing').length,1);assert.equal(woodReferenceLines(unchanged).length,0);
 assert.equal(woodReferenceLines({...next,m:1}).length,0);
});
test('explicit native hosted wall keeps openings while thickness changes; schematic omits openings',()=>{
 const wall={o:'wall',x:0,y:0,p:{w:8,t:.2,h:3}},door={o:'door',x:-2,y:0,p:{w:.9,h:2.1}},win={o:'window',x:2,y:0,p:{w:1.2,h:1.1,sill:.9}};
 const model0=build({type:'blank',ground:'none',extra:[wall,door,win]}),extra=model0.spec.extra;
 const model=build({...model0.spec,extra:[{...extra[0],wood:{id:'2x4-interior',spacing:16}},...extra.slice(1)]});
 const w=model.parts.find(p=>p.t==='wall'&&p.own===1),old=model0.parts.find(p=>p.t==='wall'&&p.own===1);
 near(w.th,.1143);assert.equal(old.th,.2);assert.deepEqual(w.openings.map(o=>[o.own,o.w,o.h,o.sill]),old.openings.map(o=>[o.own,o.w,o.h,o.sill]));
 const q=schematicFraming({...model.spec.extra[0],op:w.openings});assert.ok(q.studs.length>8);assert.equal(q.holes.length,2);
 for(const s of [...q.studs,...q.plates])for(const h of q.holes)assert.ok(!(s.x0<h.x1&&s.x1>h.x0&&s.z0<h.z1&&s.z1>h.z0),'no fictitious stud or plate across explicit opening');
 near(q.centres[1]-q.centres[0],16*.0254);assert.match(q.note,/NOT FOR CONSTRUCTION/);
 assert.equal(model0.spec.extra[0].wood,undefined);
});
