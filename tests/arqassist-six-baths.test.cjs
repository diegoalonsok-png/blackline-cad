'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../architecture/blackline-engine.js');
const src=fs.readFileSync('cad-arq-pro.js','utf8');
const audit=new Function(src.slice(src.indexOf('function arqAuditHouseTopology('),src.indexOf('function arqRequireHouseTopology('))+';return arqAuditHouseTopology')();
test('120 extended residential briefs retain full bathroom program, doors and wall topology',()=>{
 let fits=0;
 for(let n=1;n<=6;n++)for(let b=3;b<=6;b++)for(let a of [100,150,200,300,450]){
 const q='casa de '+a+' m2 '+n+' dormitorios '+b+' baños cocina living',p=A.run(q);
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,n,q);
 assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,b,q);
 for(const role of ['toilet','bidet','basin','shower'])assert.equal(p.blocks.filter(x=>x.role===role).length,b,q+' '+role);
 assert(p.connections.every(c=>p.openings.some(o=>o.host===c.via&&o.kind==='swing-door')),q);
 assert.deepEqual(audit(p),[],q);
 if(p.areaFit.withinTolerance)fits++;else assert.match(p.warning,/NO AJUSTA/);
 }assert(fits>=110,'area fits: '+fits);
});
test('unsupported bathroom counts remain explicit',()=>assert.throws(()=>A.run('casa de 200 m2 3 dormitorios 7 baños cocina living'),/no se reducirá/));
