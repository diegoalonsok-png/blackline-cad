'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('Rejected simple T house remains archived but is not offered in ArqAssist',()=>{
 const src=fs.readFileSync('cad-block-browser.js','utf8');
 const m=src.match(/rows\.filter\(row=>!(\[[^\]]+\])\.includes\(row\.id\)\)/);
 assert.ok(m);
 const ids=JSON.parse(m[1].replace(/'/g,'"'));
 assert.ok(ids.includes('plan-904'));
 assert.ok(ids.includes('plan-901')&&ids.includes('plan-902'));
 assert.ok(!ids.includes('plan-903'));
 assert.ok(fs.existsSync('assets/arq-catalogue/v1/plan-904.json'));
});
