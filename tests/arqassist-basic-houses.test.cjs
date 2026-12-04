'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../architecture/blackline-engine.js');
for(const [q,beds,baths,size] of [
 ['haceme una casa',2,1,[4,3]],['casa con 3 dormitorios',3,1,[4,3]],['hacer casa con 4 piezas y 2 baños',4,2,[4,3]],['dibujame una casa con 3 habitaciones de 4 x 3',3,1,[4,3]],['casa con baño de servicio',2,2,[4,3]],['crear departamento',2,1,[4,3]],['hacer casa con 2 dormitorios de 5 x 4 y 2 baños',2,2,[5,4]],['proyectar vivienda con tres cuartos y un baño',3,1,[4,3]]
]){
 test(q,()=>{const p=A.run(q);assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,beds);assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,baths);for(const r of p.rooms.filter(r=>r.kind==='bedroom'))assert.deepEqual(r.clearBounds.slice(2),size);assert.equal(p.rooms.filter(r=>r.kind==='kitchen').length,1);assert.equal(p.rooms.filter(r=>r.kind==='living').length,1);assert.ok(p.walls.length>0&&p.openings.length>0);assert.ok(p.assumptions.length>0);});
}
