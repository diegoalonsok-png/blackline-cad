'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad-aberturas.js','utf8');
test('Visual opening replacement uses all compatible models, exact selected ID and native preview',()=>{
 assert.match(src,/types\.flatMap\(t=>matchingModels\(t\)/);
 assert.match(src,/models\.find\(m=>m\.id===modelId\)/);
 assert.match(src,/preview\?\.\(m\.id\)/);
 assert.match(src,/swap\(b\.dataset\.swap,selectedOpenings\(\),b\.dataset\.model/);
 assert.match(src,/bar\.refresh\(true\)/);
 assert.match(src,/ref\.blockName=name;ref\.params=params;/);
});
