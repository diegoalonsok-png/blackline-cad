'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('Only developed editable architectural typologies have toolbar buttons',()=>{
 const src=fs.readFileSync('cad-block-browser.js','utf8');
 assert.ok(src.includes("const DEVELOPED_ARQ_TYPOLOGIES=new Set(['casa-patio']);"));
 assert.ok(src.includes('ARQ_TYPOLOGIES.filter(([k])=>DEVELOPED_ARQ_TYPOLOGIES.has(k)).map'));
 const ix=JSON.parse(fs.readFileSync('assets/arq-tipologias/v1/index.json','utf8'));
 assert.ok(ix.some(x=>/patio/i.test(x.schemeName)));
 assert.ok(src.includes('data-web="area"'));assert.ok(src.includes('data-web="ref-type"'));
});
