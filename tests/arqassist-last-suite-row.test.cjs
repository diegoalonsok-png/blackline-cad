'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),A=require('../architecture/blackline-engine.js');
const s=fs.readFileSync('cad-arq-pro.js','utf8');
const audit=new Function(s.slice(s.indexOf('function arqAuditHouseTopology('),s.indexOf('function arqRequireHouseTopology('))+';return arqAuditHouseTopology')();
const route=new Function(s.slice(s.indexOf('function arqRoomSetRequest('),s.indexOf('// Programa de vivienda',s.indexOf('function arqRoomSetRequest(')))+';return arqRoomSetRequest')();
for(const [q,n,size] of [['habitaciones en tamden o sea 4 habitaciones de 3x4 y la ultima con baño en suite',4,[3,4]],['5 dormitorios de 4x4 en tandem y el ultimo con baño en suite',5,[4,4]],['habitaciones x 3 de 3x4 y la última con baño de 2.4x2.6 en suite',3,[3,4]]]){
test(q,()=>{const p=A.run(q),beds=p.rooms.filter(r=>r.kind==='bedroom'),bath=p.rooms.filter(r=>r.kind==='bathroom');assert(route(q));assert.equal(beds.length,n);assert.equal(bath.length,1);for(const b of beds)assert.deepEqual(b.clearBounds.slice(2),size);assert.equal(p.connections.length,1);assert.equal(p.connections[0].from,beds.at(-1).id);assert.equal(p.connections[0].to,bath[0].id);assert(p.connections[0].private);assert(p.openings.some(o=>o.host===p.connections[0].via&&o.kind==='swing-door'));assert.equal(p.blocks.filter(b=>['bed','singlebed'].includes(b.role)).length,n);for(const role of ['toilet','bidet','basin','shower'])assert.equal(p.blocks.filter(b=>b.role===role).length,1);assert.deepEqual(audit(p),[]);});
}
