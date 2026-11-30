const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../architecture/blackline-engine.js');
for(const [area,bed,bath,integrated] of [[45,1,1,true],[60,2,1,true],[75,2,1,false],[90,3,2,false]]){
 for(const q of [ 'casa de '+area+' m²','dibujar una casa de '+area+' mts 2','vivienda '+area+' metros cuadrados','house of '+area+' m2','create a house of '+area+' m2','planta de una casa de '+area+' m2 cubiertos']){
  test('Compact dwelling: '+q,()=>{
   const p=A.run(q);
   assert.equal(p.brief.request.target,area);
   assert.equal(p.brief.request.assumedProgram,true);
   assert.equal(p.brief.request.integrated,integrated);
   assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,bed);
   assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,bath);
   assert.equal(p.rooms.filter(r=>r.kind==='living').length,1);
   assert.equal(p.rooms.filter(r=>r.kind==='kitchen').length,integrated?0:1);
   assert.equal(p.areaFit.withinTolerance,true);
   assert.ok(p.walls.length&&p.openings.length&&p.blocks.length);
   const ids=new Set(p.walls.map(w=>w.id));
   assert.ok(p.openings.every(o=>ids.has(o.host)));
  });
 }
 for(const q of ['casa de '+area+' m2 2 dormitorios 1 baños cocina living','casa de '+area+' m2 1 dormitorio 1 baño cocina integrada living']){
  test('Explicit brief: '+q,()=>{const p=A.run(q);assert.equal(p.brief.request.assumedProgram,undefined);assert.equal(p.brief.request.bedrooms,q.includes('2 dormitorios')?2:1);assert.equal(p.brief.request.baths,1);});
 }
 test('Do not erase explicit site restriction '+area,()=>assert.throws(()=>A.run('casa de '+area+' m2 2 dormitorios 1 baño cocina living en L'),/no se omitirá/));
}
