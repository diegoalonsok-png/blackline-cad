'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../assets/cad3d-rgb-finish-core.js');
const rgb=new Uint8ClampedArray([40,40,40,255,40,40,40,123,210,210,210,255,210,210,210,0]);
const guide=new Uint8ClampedArray([40,40,40,255,210,210,210,255]);
const delta=new Float32Array([0,.18,0,.18,0,.18]);
test('RGB-guided interpolation reduces synthetic cross-color residual leakage',()=>{
 const plain=B.applyDelta(rgb,4,1,delta,2,1),guided=B.applyDelta(rgb,4,1,delta,2,1,.18,guide);
 assert.equal(plain[4],51);assert.equal(guided[4],40);
 assert.ok(guided[8]>=plain[8]);assert.deepEqual([guided[3],guided[7],guided[11],guided[15]],[255,123,255,0]);
 assert.equal(guided.length,rgb.length);
 assert.equal(rgb[4],40);
});
test('uniform RGB guide preserves bilinear interpolation',()=>{
 const source=new Uint8ClampedArray(4*4).fill(100),g=new Uint8ClampedArray(2*4).fill(100);
 assert.deepEqual(B.applyDelta(source,4,1,delta,2,1,.18,g),B.applyDelta(source,4,1,delta,2,1));
});
test('same-size guide preserves exact samples',()=>{
 assert.deepEqual(B.applyDelta(guide,2,1,delta,2,1,.18,guide),B.applyDelta(guide,2,1,delta,2,1));
});
test('invalid guide length or fractional dimensions are refused',()=>{
 assert.throws(()=>B.applyDelta(rgb,4,1,delta,2,1,.18,new Uint8ClampedArray(1)),/Guía RGB/);
 assert.throws(()=>B.applyDelta(rgb,4,1,delta,1.5,4/3,.18),/Guía RGB|Dimensiones/);
});
