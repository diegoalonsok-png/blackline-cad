'use strict';const test=require('node:test'),assert=require('node:assert/strict');
test('CPU sheet central perspective converges parallel lines with depth, and has a real camera ray',async()=>{
 const {centralFrame}=await import('../axo/perspective-flat.mjs'),p=centralFrame({box:{min:[-5,-5,-2],max:[5,15,5]},target:[0,0,0],az:0,el:0,distance:30});
 const a=p.project([-2,0,0]),b=p.project([2,0,0]),c=p.project([-2,10,0]),d=p.project([2,10,0]);
 assert.ok(b[0]-a[0]>d[0]-c[0]);assert.ok(a[2]>c[2]);assert.ok(Math.abs(p.project([0,0,0])[0])<1e-9);
 const q=p.project([3,4,1]),ray=p.ray(q[0],q[1]),v=[3,4,1].map((x,i)=>x-ray.o[i]),n=Math.hypot(...v);assert.ok(ray.d.every((x,i)=>Math.abs(x-v[i]/n)<1e-8));
});
test('CPU orthographic screen coordinates retain their existing affine equation',async()=>{const {FlatStage}=await import('../axo/flat.js');const v={ox:120,oy:80,k:2,S:1,ca:1,sa:0,se:0,ce:1,central:null};assert.deepEqual(FlatStage.prototype.screen.call({v},3,7,4),[126,72])});
