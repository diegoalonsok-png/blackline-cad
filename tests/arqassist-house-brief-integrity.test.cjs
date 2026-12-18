const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../architecture/blackline-engine.js');
test('unsupported bath and bedroom counts are never silently truncated',()=>{
 for(const q of ['casa de 150 m2 3 dormitorios 7 baños cocina living','casa de 150 m2 3 dormitorios ocho baños cocina living','casa de 300 m2 12 dormitorios 2 baños cocina living','casa de 300 m2 siete dormitorios 2 baños cocina living'])assert.throws(()=>A.run(q),/no se reducirá/,q);
});
test('unsupported additional rooms and deliverables are explicit',()=>{
 for(const extra of ['cortes y vistas','baños privados'])assert.throws(()=>A.run('casa de 150 m2 3 dormitorios 2 baños cocina living '+extra),/no se omitirán/,extra);
 // Se dibuja la vivienda y el aviso nombra lo que no se dibujó.
 for(const [extra,label] of [['cochera doble','garage'],['escalera en L','escalera'],['patio central','patio']]){const p=A.run('casa de 150 m2 3 dormitorios 2 baños cocina living '+extra);assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,2,extra);assert.match(p.warning,new RegExp('No incluido en este dibujo: [^.]*'+label),extra);}
});
test('supported program still produces the requested room counts',()=>{
 const p=A.run('casa de 120 m2 3 dormitorios 2 baños cocina living');
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,3);
 assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,2);
});
test('out-of-range target is not silently ignored',()=>{
 assert.throws(()=>A.run('casa de 900 m2 3 dormitorios 2 baños cocina living'),/Superficie objetivo/);
});
