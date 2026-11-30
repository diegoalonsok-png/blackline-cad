const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../cad-comandos-plus.js'),'utf8');
// Isolate the pure diagnostic from browser registration, but syntax-check the complete module.
new vm.Script(source);
const start=source.indexOf('function precisionReport(');
const end=source.indexOf("reg(['PRECISIONCHECK'",start);
assert.ok(start>=0&&end>start);
const report=vm.runInNewContext(source.slice(start,end)+'\nprecisionReport;');
const line=(id,a,b,layer='0')=>({type:'line',id,layer,a:{x:a,y:0},b:{x:b,y:0}});
const state=()=>({layers:[{name:'Walls'},{name:' walls '},{name:'Other'}],entities:[line(1,0,1),line(2,1,2),line(3,2.0005,3),line(4,3,4,'other')]});
test('exact joins, submillimeter gaps, layer separation and duplicate layer names',()=>{
 const s=state(),r=report(s,1000,1,[1]);
 assert.equal(r.exact,1);assert.equal(r.near,1);assert.ok(Math.abs(r.samples[0].gapMm-.5)<1e-8);
 assert.equal(r.duplicateLayers.length,1);assert.equal(r.selectedLengthMm,1000);assert.equal(r.complete,true);
});
test('physical tolerance is unit independent and works across negative coordinates',()=>{
 assert.equal(report({layers:[],entities:[line(1,0,1000),line(2,1000.5,2000)]},1).near,1);
 assert.equal(report({layers:[],entities:[line(1,-2,-1),line(2,-.9995,0)]},1000).near,1);
});
test('read only, bounded scans and ambiguous length selection',()=>{
 const s=state(),before=JSON.stringify(s);
 assert.equal(report(s,1000,1,[1,2]).selectedLengthMm,null);
 assert.equal(report(s,1000,1,[],{maxEndpoints:2}).complete,false);
 assert.equal(report(s,1000,1,[],{maxComparisons:0}).complete,false);
 assert.equal(JSON.stringify(s),before);
 assert.throws(()=>report(s,0),/Invalid units/);
});
