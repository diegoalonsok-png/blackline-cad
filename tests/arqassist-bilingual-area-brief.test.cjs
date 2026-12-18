const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../architecture/blackline-engine.js');
for(const [start,bed,bath,end] of [['casa de','dormitorios','baños','cocina living'],['house of','bedrooms','bathrooms','kitchen living room']]){
 for(const area of [90,120,150])for(const n of [2,3,4])for(const m of [1,2,3]){
  const q=start+' '+area+' m2 '+n+' '+bed+' '+m+' '+bath+' '+end;
  test(q,()=>{
   
   const p=A.run(q);
   assert.equal(p.brief.request.target,area);
   assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,n);
   assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,m);
  });
 }
}
for(const extra of ['swimming pool','courtyard','private bathrooms','sections']){
 test('English brief rejects unsupported '+extra,()=>assert.throws(()=>A.run('house of 120 m2 with three bedrooms two bathrooms kitchen living room '+extra),/no se omitirán/));
}
// Espacios que el generador no dibuja todavía: la casa se dibuja y el aviso los nombra.
for(const extra of ['garage','stairs','two storeys','second floor']){
 test('English brief draws the house and reports '+extra,()=>{const p=A.run('house of 120 m2 with three bedrooms two bathrooms kitchen living room '+extra);assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,3);assert.match(p.warning,/No incluido en este dibujo/);assert.ok(p.understood.omitted.length)});
}
test('English word counts retain two bathrooms',()=>{
 const p=A.run('house of 120 m2 with three bedrooms two bathrooms kitchen living room');
 assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,2);
});
