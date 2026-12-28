'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../convert/plan-calibration.js');
const ref=(kind,metres,pixels=100)=>({kind,metres,points:[[10,20],[10+pixels,20]]});
test('printed or measured reference uses one uniform metric scale even with a checking dimension',()=>{
 const a=ref('dimension',5,500),b=ref('known',2.05,200),r=C.resolve(a,b);
 assert.ok(r.ok);assert.equal(r.estimated,false);assert.equal(r.reference,'primary');assert.equal(r.k,.01);assert.ok(Math.abs(r.discrepancy-.025)<1e-10);
 const p=ref('door-estimate',.75,75),selected=C.resolve(p,a);
 assert.ok(selected.ok);assert.equal(selected.estimated,false);assert.equal(selected.reference,'secondary');assert.equal(selected.k,.01);
});
test('incompatible references block irrespective of acknowledgement and never stretch the drawing',()=>{
 const a=ref('dimension',5,500),b=ref('known',3,200);
 const r=C.resolve(a,b,true);assert.equal(r.ok,false);assert.equal(r.error,'mismatch');assert.equal(r.k,.01);assert.ok(Math.abs(r.discrepancy-.5)<1e-10);
});
test('estimated object reference requires explicit confirmation, reports provenance and accepts editable dimensions',()=>{
 for(const kind of ['door-estimate','wc-estimate']){
  const a=ref(kind,.76,76),r=C.resolve(a);assert.equal(r.error,'confirm');assert.equal(r.estimated,true);
  const yes=C.resolve(a,null,true);assert.ok(yes.ok);assert.equal(yes.k,.01);assert.equal(yes.primary.kind,kind);assert.equal(yes.primary.metres,.76);assert.equal(yes.confirmedEstimate,true);
 }
 assert.equal(C.resolve(ref('door-estimate',.9,90),ref('wc-estimate',.4,40),true).estimated,true);
});
test('incomplete, coincident, nonnumeric or malformed reference never enables export',()=>{
 for(const a of [{kind:'dimension',metres:5,points:[]},{kind:'dimension',metres:5,points:[[1,1],[1,1]]},ref('dimension',Infinity),ref('unknown',2),ref('dimension',0)])assert.equal(C.resolve(a).error,'primary');
 assert.equal(C.resolve(ref('dimension',5),ref('known',0)).error,'secondary');
 assert.ok(C.resolve(ref('dimension',5),null).ok);
});
