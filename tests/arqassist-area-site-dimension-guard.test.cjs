const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../architecture/blackline-engine.js');
for(const extra of ['terreno trapezoidal','lote de 12 x 25 m','parcela irregular','en L','en T','en U','dormitorios de 4 x 5 m','cocina de 3,5 x 4 m','living de 5 por 8 metros','on a narrow plot','on a concave site','L-shaped','U-shaped','bedrooms 4 by 5 m','kitchen 3 x 4 m']){
 test('Explicit unsupported house constraint: '+extra,()=>assert.throws(()=>A.run('casa de 150 m2 3 dormitorios 2 baños cocina living '+extra),/no se omitirá|no se modificarán/));
}
for(const start of ['casa de','house of'])for(const area of [90,120,150])for(const n of [2,3,4]){
 test('Preserve supported house brief '+start+' '+area+' '+n,()=>{
  const p=A.run(start+' '+area+' m2 '+n+' dormitorios 2 baños cocina living');
  assert.equal(p.brief.request.target,area);
  assert.equal(p.rooms.filter(x=>x.kind==='bedroom').length,n);
  assert.equal(p.rooms.filter(x=>x.kind==='bathroom').length,2);
 });
}

for(const q of [
 'necesito una planta de casa sin limite de terreno de 75 mts 2 hab + 2 baños + cocina + living',
 'casa de 120 m2 3 dormitorios 2 baños cocina living sin restricciones del terreno',
 'house of 120 m2 with 3 bedrooms 2 bathrooms kitchen living room without site constraints',
 'casa de 120 m2 3 dormitorios 2 baños cocina living sin limites de parcela'
]){
 test('Unconstrained site remains supported: '+q,()=>{
  const p=A.run(q);
  assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,2);
  assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,q.includes('75 mts')?2:3);
 });
}
for(const extra of ['sin limite de terreno en L','sin restricciones del terreno dormitorios de 4 x 5 m']){
 test('Negating site limits does not negate independent constraints: '+extra,()=>assert.throws(()=>A.run('casa de 150 m2 3 dormitorios 2 baños cocina living '+extra),/no se omitirá|no se modificarán/));
}
