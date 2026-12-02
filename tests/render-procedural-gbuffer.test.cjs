'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixtures}=require('../ml/render/gbuffer_scenes.cjs');
test('procedural 3D G-buffer fixtures exercise actual studio paint with all four styles',()=>{
 const a=fixtures();assert.equal(a.length,32);
 for(const f of a){
  assert.equal(f.base.length,48*48);
  assert(f.mask.some(v=>v===1));assert(f.edge.some(v=>v===1));
  assert(f.protected.some(v=>v===0));assert(f.protected.some(v=>v===1));
  assert(f.base.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 }
 assert.notDeepEqual(a[0].base,a[1].base);
 assert.deepEqual(a,fixtures());
});
