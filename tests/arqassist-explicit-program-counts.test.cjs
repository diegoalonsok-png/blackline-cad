'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../architecture/blackline-engine.js');
const base='casa de 120 m2 con tres dormitorios dos baños cocina living';
for(const [phrase,n] of [['una variante',1],['dos variantes',2],['3 variantes',3],['4 variantes',4],['5 variantes',5],['variantes',3]]){
 test('area program respects '+phrase,()=>{
  const p=A.run(base+' '+phrase);
  assert.equal(p.brief.request.variants,n);
  assert.equal(p.variants.length,n);
  assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,3*n);
  assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,2*n);
  assert.equal(p.areaFit.variant,'v0');
 });
}
test('English alternative count remains explicit',()=>{
 const p=A.run('house of 120 square metres with three bedrooms two bathrooms kitchen living room two alternatives');
 assert.equal(p.variants.length,2);
});
for(const q of ['0 variantes','6 variantes','-1 variantes','2,5 variantes','dos o tres variantes','2 variantes 3 variantes']){
 test('invalid variant count '+q,()=>assert.throws(()=>A.run(base+' '+q),/variantes/));
}
for(const q of ['2,5 dormitorios dos baños','tres dormitorios 1,5 baños','tres dormitorios cuatro dormitorios dos baños','tres dormitorios dos baños tres baños','dos o tres dormitorios dos baños','tres dormitorios uno o dos baños','-2 dormitorios dos baños','tres dormitorios -1 baños']){
 test('invalid residential count '+q,()=>assert.throws(()=>A.run('casa de 120 m2 con '+q+' cocina living'),/dormitorios|baños/));
}

test('every variant has an independent covered-area estimate',()=>{
 const p=A.run(base+' cinco variantes');
 assert.equal(p.areaFits.length,5);
 assert.equal(p.areaFits[0].estimatedCoveredArea,p.areaFit.estimatedCoveredArea);
 for(let i=0;i<5;i++){
  const f=p.areaFits[i];assert.equal(f.variant,'v'+i);assert.equal(f.target,120);
  assert.ok(Number.isFinite(f.estimatedCoveredArea)&&f.estimatedCoveredArea>0);
  assert.equal(f.withinTolerance,Math.abs(f.relativeError)<=.05);
 }
 assert.ok(p.areaFits.every(f=>f.withinTolerance));
});
test('unachievable requested area is reported for all variants',()=>{
 const p=A.run('casa de 25 m2 con tres dormitorios dos baños cocina living dos variantes');
 assert.equal(p.areaFits.length,2);assert.ok(p.areaFits.every(f=>!f.withinTolerance));
 assert.match(p.warning,/Variantes fuera de tolerancia/);
});
