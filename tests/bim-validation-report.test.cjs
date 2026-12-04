'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim.js');
test('validation report expands findings and preserves entity references',()=>{
 const rows=[{id:'wall:1',entityIds:[1,2],class:'Wall',name:'Wall A',level:'',material:'',heightM:null,quality:'incomplete-wall'},{id:'entity:3',entityIds:[3],class:'Window',level:'PB',material:'Aluminium',widthM:1.2,openingHeightM:null},{id:'entity:4',entityIds:[4],class:'Space',level:'PB',footprintM2:12}];
 const before=JSON.stringify(rows),r=B.validationReport(rows);
 assert.equal(r.elements,3);assert.equal(r.affected,2);assert.equal(r.observations,4);
 assert.equal(r.counts['missing-level'],1);assert.equal(r.counts['missing-opening-height'],1);
 assert.deepEqual(r.items.find(x=>x.issue==='unmeasured-wall').entityIds,[1,2]);
 assert.equal(JSON.stringify(rows),before);
});
test('empty inventory reports no observations',()=>{const r=B.validationReport([]);assert.equal(r.elements,0);assert.equal(r.affected,0);assert.equal(r.observations,0);assert.deepEqual(r.items,[]);});
