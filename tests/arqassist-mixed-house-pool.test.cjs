'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../architecture/blackline-engine.js');
const q='casa 3 ambientes con 3 baños y 1 en suite living con ventanales a una pileta hipotética, dormitorio de 4x4 y living de 8 x 4';
test('mixed Argentine residential brief preserves room dimensions, bathroom count, suite access and pool facing living',()=>{
 const p=A.run(q),rooms=p.rooms;
 assert.equal(rooms.filter(r=>r.kind==='bedroom').length,2);
 assert(rooms.filter(r=>r.kind==='bedroom').every(r=>r.clearBounds.slice(2).join(',')==='4,4'));
 assert.deepEqual(rooms.find(r=>r.kind==='living').clearBounds.slice(2),[8,4]);
 assert.equal(rooms.filter(r=>r.kind==='bathroom').length,3);
 const suite=p.connections.filter(c=>c.private);assert.equal(suite.length,1);assert(suite[0].from.endsWith('bed0'));assert(p.openings.some(o=>o.host===suite[0].via&&o.kind==='swing-door'));
 for(const role of ['toilet','bidet','basin','shower'])assert.equal(p.blocks.filter(b=>b.role===role).length,3);
 const win=p.openings.find(o=>o.kind==='framed-window'&&o.width===5),wall=p.walls.find(w=>w.id===win.host);assert.equal(wall.a[1],wall.b[1]);assert(p.pools[0].waterBounds[1]+p.pools[0].waterBounds[3]<wall.a[1]);
 assert.equal(p.siteEntities.length,2);
 const src=fs.readFileSync('cad-arq-pro.js','utf8');const audit=new Function(src.slice(src.indexOf('function arqAuditHouseTopology('),src.indexOf('function arqRequireHouseTopology('))+';return arqAuditHouseTopology')();
 assert.deepEqual(audit(p),[]);
 const html=fs.readFileSync('index.html','utf8');assert(html.includes('pts:e.pts.map(q=>point(...q))'));assert(html.includes("['POOL-WATER','POOL-DECK']"));
});
