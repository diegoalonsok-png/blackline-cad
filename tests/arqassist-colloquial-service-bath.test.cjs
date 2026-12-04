'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../architecture/blackline-engine.js');
for(const prompt of ['realizar casa con3 habitacionen d 4 x 3 + 2baños y un comedor living y baño de servicio','haceme una casa con 3 habitaciones de 4 x 3 + 2 baños y un living comedor y un baño de servicio','dibujame casa con 2 dormitorios de 4,5 por 3 y 1 baños y living y baño de servicio']){
 test(prompt,()=>{
 const p=A.run(prompt),beds=p.rooms.filter(r=>r.kind==='bedroom'),baths=p.rooms.filter(r=>r.kind==='bathroom'),third=prompt.startsWith('dibujame');
 assert.equal(beds.length,third?2:3);assert.equal(baths.length,third?2:3);
 for(const r of beds)assert.deepEqual(r.clearBounds.slice(2),[third?4.5:4,3]);
 assert.deepEqual(baths.find(r=>r.id.endsWith('-service')).clearBounds.slice(2),[1.5,2]);
 assert.equal(p.rooms.filter(r=>r.kind==='living').length,1);
 assert.equal(p.rooms.filter(r=>r.kind==='kitchen').length,1);
 assert.ok(p.walls.length>0&&p.openings.length>0);
 assert.ok(p.connections.some(c=>c.to.endsWith('-service')));
 });
}
