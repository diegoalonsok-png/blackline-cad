'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad-block-browser.js','utf8');
test('Rejected CALCOPY plans 17 and H never enter gallery searches',()=>{
 const m=src.match(/const rejectedUserCadIds=new Set\((\[[^\]]+\])\)/);
 assert.ok(m);const rejected=new Set(JSON.parse(m[1].replace(/'/g,'"')));
 assert.equal(rejected.has('calcopy-20261127-17'),true);
 assert.equal(rejected.has('calcopy-20261127-h'),true);
 assert.equal(rejected.has('calcopy-20261127-46'),false);
 assert.ok(src.includes("x.status==='ready'&&!rejectedUserCadIds.has(x.id)"));
});
