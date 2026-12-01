'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim.js');
const base={id:'entity:1',entityIds:[1],class:'Door',level:'PB',material:'Wood',widthM:.9,openingHeightM:2.1};
test('BIM audit flags missing opening dimensions without changing the model',()=>{
 const rows=[{...base,widthM:null},{...base,id:'entity:2',entityIds:[2],class:'Window',openingHeightM:null},{...base,id:'entity:3',entityIds:[3]}];
 const before=JSON.stringify(rows);
 assert.deepEqual(B.audit(rows).map(r=>r.issues),[['missing-opening-width'],['missing-opening-height']]);
 assert.equal(JSON.stringify(rows),before);
});
test('BIM audit rejects nonpositive, nonfinite and overflowed opening measurements',()=>{
 for(const widthM of [0,-1,Infinity,NaN]){
  assert.deepEqual(B.audit([{...base,widthM}])[0].issues,['missing-opening-width']);
 }
 assert.deepEqual(B.audit([{...base,widthM:1e308,openingHeightM:1e308}])[0].issues,['invalid-opening-area']);
});
test('column footprint is required even if the height and material are known',()=>{
 const tag={class:'Column',level:'PB',material:'Concrete',heightM:3};
 const s={entities:[{id:1,type:'line',a:{x:0,y:0},b:{x:1,y:0},bim:tag},{id:2,type:'rect',a:{x:0,y:0},b:{x:.4,y:.4},bim:tag}]};
 const before=JSON.stringify(s),rows=B.inventory(s,1000);
 assert.deepEqual(B.audit(rows).map(r=>r.issues),[['invalid-or-unsupported-footprint']]);
 assert.equal(JSON.stringify(s),before);
});
test('native opening audit agrees with measured schedules across m, cm and mm',()=>{
 for(const unit of [1000,10,1]){
  const s={blocks:{D:{parametric:{kind:'swing-door',defaults:{width:.9*1000/unit}}}},entities:[{id:1,type:'blockRef',blockName:'D',scale:1,bim:{class:'Door',level:'PB',material:'Wood',heightM:2.1}}]};
  const rows=B.inventory(s,unit);assert.equal(B.audit(rows).length,0);
  assert.ok(Math.abs(B.scheduleOpenings(rows)[0].openingAreaM2-1.89)<1e-9);
  delete s.entities[0].bim.heightM;const incomplete=B.inventory(s,unit);
  assert.deepEqual(B.audit(incomplete)[0].issues,['missing-opening-height']);
  assert.equal(B.scheduleOpenings(incomplete)[0].openingAreaM2,null);
 }
});
