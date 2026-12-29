'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const get=()=>import('../axo/plan-elevations.mjs');
test('AXO plan NPT uses declared level or explicitly labelled geometry reference, never invents a height',async()=>{
 const M=await get(),levels=[{z:.2},{z:3.2}],spec={levels:[{n:'PB',z:.2},{n:'PA',z:3.2}]};
 assert.equal(M.levelText(0,'es'),'±0,00 m');assert.equal(M.levelText(.2,'es'),'+0,20 m');assert.equal(M.levelText(-.2,'en'),'−0.20 m');
 assert.equal(M.spotLabel(M.levelValue(.2,spec,levels),'es'),'NPT +0,20 m');
 assert.equal(M.spotLabel(M.levelValue(3.2,spec,levels),'en'),'FFL +3.20 m');
 assert.equal(M.spotLabel(M.levelValue(.2,{},levels),'es'),'NPT ref. +0,20 m');
 assert.equal(M.levelValue(NaN,spec,levels),null);
 const grade={accessGrade:{sidewalk:-.15,floor:.05},levels:[{z:.05},{z:3.05}]},actual=[{z:.05},{z:3.05}];
 assert.deepEqual(M.levelValue(.05,grade,actual),{z:.2,provenance:'declared-grade'});
 assert.equal(M.levelValue(3.05,grade,actual).z,3.1999999999999997);
 assert.equal(M.gradeDatum(grade,levels),0,'prospective grade unrelated to real level cannot move drawing datum');
});
test('AXO plan spot marker fits clear real room spans, is physical paper size and skips overlap',async()=>{
 const M=await get(),label='NPT +0,20 m',rooms=[{area:48,spans:[{x0:0,x1:8,y0:0,y1:6}]}],blocked=[[3,2,5,4]];
 for(const u of [10,20]){
  const p=M.spotPlacement(rooms,blocked,u,label);assert.ok(p);assert.ok(p.b[2]<=3||p.b[0]>=5||p.b[3]<=2||p.b[1]>=4);
  assert.ok(Math.abs((p.b[2]-p.b[0])*u-M.spotExtent(label).w)<1e-8);
 }
 assert.equal(M.spotPlacement(rooms,[[0,0,8,6]],20,label),null);
 assert.equal(M.spotPlacement([{area:100,x:0,y:0}],[],20,label),null);
 const svg=M.spotSVG(50,60,label,'declared-level');assert.match(svg,/data-plan-level="declared-level"/);assert.match(svg,/r="1.75"/);assert.match(svg,/font-size="2.4"/);assert.match(svg,/fill="#fff"/);assert.match(svg,/fill="#111"/);assert.match(svg,/\+0,20 m/);
});
test('AXO S mark needs actual distinct slab tops at an accessible modelled opening; lower side direction and reference retained',async()=>{
 const M=await get(),slab=(x,z)=>({t:'box',k:'slab',x,y:0,z:z-.2,h:.2,w:4,d:4}),lo=slab(-2,0),hi=slab(2,.2),door={door:true,x:0,y:0,r:90,w:.9,t:.2},L={z:.2,ops:[door]};
 const q=M.stepCandidates([lo,hi],L);assert.equal(q.length,1);assert.ok(Math.abs(q[0].low)<1e-8&&Math.abs(q[0].high-.2)<1e-8);assert.ok(q[0].n[0]<-.99,'ticks point toward the real low slab');
 assert.equal(M.stepCandidates([lo,hi],{...L,ops:[{...door,door:false}]}).length,0);
 assert.equal(M.stepCandidates([lo,slab(2,0)],L).length,0);
 assert.equal(M.stepCandidates([lo],L).length,0);
 assert.equal(M.stepCandidates([lo,hi,slab(-2,.12)],L).length,0,'ambiguous overlapping tops are not guessed');
 assert.equal(M.stepCandidates([lo,slab(2,.6)],L).length,0);
 assert.ok(M.stepPlacement(q[0],20,[]));assert.equal(M.stepPlacement(q[0],20,[[.4,-.5,2,.5]]).side,-1,'choose free opposite side of threshold');assert.equal(M.stepPlacement(q[0],20,[[0,-1,2,2]]),null);
 const svg=M.stepSVG(10,20,q[0].n,0,.2,'es');assert.match(svg,/data-plan-step="geometry-reference"/);assert.match(svg,/v1.05/);assert.match(svg,/Sup\. \+0,20 m/);assert.match(svg,/Inf\. ±0,00 m/);
});
