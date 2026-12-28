'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),mod=import('../axo/bath-fixtures.mjs');
const walls=[{x:0,y:-2,r:0,w:6,t:.15},{x:0,y:2,r:0,w:6,t:.15},{x:-3,y:0,r:90,w:4,t:.15},{x:3,y:0,r:90,w:4,t:.15}];
function input(types,label='Baño'){
 const things=types.map((o,i)=>({o,x:-1+i*.8,y:.5,r:0,ids:[i+1],p:{w:.5,d:.65}}));
 return {R:{walls,things},p:{labels:[{x:0,y:0,s:label}],things:things.map(t=>({k:t.o,x:t.x,y:t.y,w:.5,d:.65,ids:t.ids,sure:true})),segs:[]}};
}
test('bidet without WC is localized warning only; toilet-only and matched bathroom valid',async()=>{
 const {reviewBathroomFixtures}=await mod;
 for(const kinds of [['wc'],['wc','bidet']]){
  const {p,R}=input(kinds),v=reviewBathroomFixtures(p,R);assert.equal(v.doubtful.some(q=>q.k==='bidetWithoutWc'),false);assert.deepEqual(v.R.things,R.things);
 }
 const {p,R}=input(['bidet']),before=JSON.stringify({p,R}),v=reviewBathroomFixtures(p,R);
 assert.deepEqual(v.doubtful,[{x:-1,y:.5,k:'bidetWithoutWc'}]);assert.deepEqual(v.R.things,R.things);assert.equal(v.corrected.length,0);assert.equal(JSON.stringify({p,R}),before);
 const again=reviewBathroomFixtures(p,v.R);assert.deepEqual(again.doubtful,v.doubtful);assert.deepEqual(again.R.things,v.R.things);
});
test('WC in separate bathroom never silences local missing-WC warning; mixed context not altered',async()=>{
 const {reviewBathroomFixtures}=await mod;
 const {p,R}=input(['bidet']);R.walls.push({x:6,y:-2,r:0,w:6,t:.15},{x:6,y:2,r:0,w:6,t:.15},{x:9,y:0,r:90,w:4,t:.15});R.things.push({o:'wc',x:6,y:.4,r:0,ids:[10],p:{w:.5,d:.65}});p.things.push({k:'wc',x:6,y:.4,w:.5,d:.65,ids:[10],sure:true});p.labels.push({x:6,y:0,s:'Toilette'});
 const v=reviewBathroomFixtures(p,R);assert.equal(v.doubtful.filter(q=>q.k==='bidetWithoutWc').length,1);assert.deepEqual(v.R.things,R.things);
 const mixed=input(['bidet'],'Cocina / baño');assert.equal(reviewBathroomFixtures(mixed.p,mixed.R).doubtful.some(q=>q.k==='bidetWithoutWc'),false);
});
test('explicit bath never invents a dining table from a vanity; uncertain source stays neutral',async()=>{
 const {reviewBathroomFixtures}=await mod;
 const {p,R}=input(['wc','bidet','table','dining','washer','box']);
 // Source-supported vanity candidate, independent tap on grifería layer.
 p.things[2].sure=false;p.things[2].fam='san';p.things[2].w=.9;p.things[2].d=.5;
 R.things[2].p={w:.9,d:.5};
 const v=R.things[2];p.segs.push([v.x-.15,v.y,v.x+.15,v.y,'GRIFERIA',99]);
 p.things[5].k='ledge';p.things[5].sure=true;
 const before=JSON.stringify({p,R}),out=reviewBathroomFixtures(p,R);
 assert.equal(JSON.stringify({p,R}),before);
 assert.equal(out.R.things.find(q=>q.ids[0]===3).o,'basin');
 assert.equal(out.R.things.find(q=>q.ids[0]===4).o,'box');assert.equal(out.R.things.find(q=>q.ids[0]===4).fixtureReview,true);
 assert.equal(out.R.things.find(q=>q.ids[0]===5).o,'washer');assert.equal(out.R.things.find(q=>q.ids[0]===6).o,'box');assert.equal(out.R.things.find(q=>q.ids[0]===6).fixtureReview,undefined);
 const dining=input(['table','dining'],'Comedor');assert.deepEqual(reviewBathroomFixtures(dining.p,dining.R).R.things,dining.R.things);
});
