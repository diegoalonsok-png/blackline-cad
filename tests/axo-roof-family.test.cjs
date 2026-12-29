const test=require('node:test'),assert=require('node:assert/strict');
test('dimensioned roof family: rotated rectangle, slope direction, true surface and volume',async()=>{
 const F=await import('../axo/roof-family.mjs'),G=await import('../axo/roof-geometry.mjs');
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} versus ${b}`),p=F.roofRectPoints({w:8,d:5,angle:30,center:[20,10]}),f=F.roofRectFrame(p);near(f.w,8);near(f.d,5);near(f.angle,30);near(f.center[0],20);near(f.center[1],10);near(F.acrossRoof(f),120);assert.equal(F.roofRectFrame([[0,0],[6,0],[4,4],[0,4]]),null);assert.equal(F.roofRectPoints({w:.02,d:5}),null);
 for(const mode of ['shed','gable']){const r=G.roofSkin(p,{mode,pitch:40,direction:120,eave:.2,thick:.15}),q=F.roofQuantities(r,.15);assert.equal(r.cells.length,mode==='shed'?1:2);near(q.projection,8.4*5.4);near(q.surface,q.projection*Math.hypot(1,.4));near(q.volume,q.projection*.15);near(q.rise,(mode==='shed'?5.4:2.7)*.4)}
});