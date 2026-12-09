'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('Reality metric geometry and RGB import/export regressions',()=>require('../reality/reality-core.test.cjs'));
test('Reality photogrammetry regressions',()=>require('../reality/reality-photo.test.cjs'));
test('Reality renderer sources parse and both backends use source colors',()=>{
 for(const name of ['core','gpu','view'])assert.doesNotThrow(()=>new vm.Script(fs.readFileSync('reality/reality-'+name+'.js','utf8')));
 const gpu=fs.readFileSync('reality/reality-gpu.js','utf8'),view=fs.readFileSync('reality/reality-view.js','utf8');
 assert.match(gpu,/BlacklineRealityCore\.color\(q\)/);
 assert.match(gpu,/vRGB\.r>=0\./);
 assert.match(view,/const rgb=C\.color\(p\)/);
 assert.match(view,/Color por elevación/);
});
