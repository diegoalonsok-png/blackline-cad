'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const mod=import('../axo/bath-fixtures.mjs');
const walls=[{x:0,y:-2,r:0,w:6,t:.15},{x:0,y:2,r:0,w:6,t:.15},{x:-3,y:0,r:90,w:4,t:.15},{x:3,y:0,r:90,w:4,t:.15}];
function scene(label='Kitchen',{anchors=false,mixed=false}={}){
 const things=[{o:'wc',x:-1,y:.6,r:0,ids:[1],p:{w:.5,d:.65}},{o:'bidet',x:1,y:.6,r:0,ids:[2],p:{w:.6,d:.55}},{o:'kitchen',x:-1.5,y:-1.4,r:0,ids:[3],p:{w:1.5,d:.6,sink:0}},{o:'fridge',x:1.5,y:-1.4,r:0,ids:[4],p:{w:.6,d:.6}}];
 const source=things.map(t=>({k:t.o,x:t.x,y:t.y,w:t.p.w,d:t.p.d,r:t.r,ids:t.ids,sure:anchors&&t.ids[0]>=3}));
 // A tap and explicitly kitchen-sink layer on bidet-shaped symbol only.
 const segs=[[.9,.6,1.1,.6,'GRIFERIA',8],[.8,.4,1.2,.4,'COCINA_BACHAS',2]];
 const labels=label?[{s:label,x:0,y:0}]:[];if(mixed)labels.push({s:'Bathroom',x:.5,y:0});
 return {R:{walls,things},p:{things:source,segs,labels}};
}
test('explicit kitchen never renders WC/bidet; reconstruct only source-supported sink, preserve original geometry',async()=>{
 const {reviewBathroomFixtures}=await mod;
 const {p,R}=scene(),before=JSON.stringify({p,R}),out=reviewBathroomFixtures(p,R);
 assert.equal(JSON.stringify({p,R}),before);assert.equal(out.corrected.length,2);
 const unknown=out.R.things.find(t=>t.ids[0]===1),sink=out.R.things.find(t=>t.ids[0]===2);
 assert.equal(unknown.o,'box');assert.equal(unknown.fixtureReview,true);assert.equal(unknown.fixtureContext,'kitchen');
 assert.deepEqual(unknown.p,{w:.5,d:.65,h:.45});
 assert.equal(sink.o,'kitchen');assert.deepEqual(sink.p,{w:.6,d:.55,sink:0,hob:'none',upper:false});
 assert.deepEqual(out.doubtful,[{x:-1,y:.6,k:'kitchenFixture'}]);
 assert.equal(out.R.things.find(t=>t.ids[0]===3).o,'kitchen');assert.equal(out.R.things.find(t=>t.ids[0]===4).o,'fridge');
 const again=reviewBathroomFixtures(p,out.R);assert.deepEqual(again.R.things,out.R.things);assert.deepEqual(again.doubtful,out.doubtful);assert.equal(again.corrected.length,0);
});
test('explicit source-named kitchen + fridge anchors without label, no unsupported invention',async()=>{
 const {reviewBathroomFixtures}=await mod;
 const {p,R}=scene('',{anchors:true});const out=reviewBathroomFixtures(p,R);
 assert.ok(!out.R.things.some(t=>/^(wc|bidet)$/.test(t.o)));
 assert.ok(out.doubtful.some(q=>q.k==='kitchenFixture'));
});
test('mixed rooms are preserved; genuine sanitary fixtures do not reclassify from nearby kitchen',async()=>{
 const {reviewBathroomFixtures}=await mod;
 const mixed=scene('Kitchen',{mixed:true});assert.deepEqual(reviewBathroomFixtures(mixed.p,mixed.R).R.things,mixed.R.things);
 const open=scene('Kitchen / Dining');assert.deepEqual(reviewBathroomFixtures(open.p,open.R).R.things,open.R.things);
 const bathroom=scene('Bathroom',{anchors:true});const checked=reviewBathroomFixtures(bathroom.p,bathroom.R);
 assert.equal(checked.R.things.find(t=>t.ids[0]===1).o,'wc');assert.equal(checked.R.things.find(t=>t.ids[0]===2).o,'bidet');
 assert.ok(!checked.R.things.some(t=>/^(kitchen|fridge)$/.test(t.o)));
 // Explicit source-confirmed toilet in a mixed, unlabelled room cannot be quietly replaced.
 const ambiguous=scene('',{anchors:true});ambiguous.p.things[0].sure=true;
 assert.equal(reviewBathroomFixtures(ambiguous.p,ambiguous.R).R.things[0].o,'wc');
});
test('a second true bathroom in the same floor retains its WC and bidet',async()=>{
 const {reviewBathroomFixtures}=await mod;
 const {p,R}=scene('Cocina');R.walls.push({x:6,y:-2,r:0,w:6,t:.15},{x:6,y:2,r:0,w:6,t:.15},{x:9,y:0,r:90,w:4,t:.15});
 R.things.push({o:'wc',x:6,y:.4,r:0,ids:[10],p:{w:.5,d:.65}},{o:'bidet',x:7,y:.4,r:0,ids:[11],p:{w:.5,d:.65}});
 p.things.push({k:'wc',x:6,y:.4,w:.5,d:.65,ids:[10],sure:true},{k:'bidet',x:7,y:.4,w:.5,d:.65,ids:[11],sure:true});p.labels.push({x:6,y:0,s:'Baño'});
 const out=reviewBathroomFixtures(p,R);assert.equal(out.R.things.find(t=>t.ids[0]===1).o,'box');assert.equal(out.R.things.find(t=>t.ids[0]===10).o,'wc');assert.equal(out.R.things.find(t=>t.ids[0]===11).o,'bidet');
});
