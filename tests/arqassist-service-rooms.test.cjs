'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../architecture/blackline-engine.js');
const src=fs.readFileSync('cad-arq-pro.js','utf8');
const audit=new Function(src.slice(src.indexOf('function arqAuditHouseTopology('),src.indexOf('function arqRequireHouseTopology('))+';return arqAuditHouseTopology')();
test('144 residential service-room programs preserve dimensions, counts, fixtures and connections',()=>{
 let fits=0;
 for(const n of [2,3,4,6])for(const b of [1,2,4])for(const a of [100,150,220,350])for(const [extra,l,o] of [['lavadero',1,0],['2 oficinas',0,2],['lavadero y oficina',1,1]]){
 const q='casa de '+a+' m2 '+n+' dormitorios '+b+' baños cocina living '+extra,p=A.run(q);
 for(const [kind,count] of [['bedroom',n],['bathroom',b],['laundry',l],['office',o]])assert.equal(p.rooms.filter(r=>r.kind===kind).length,count,q);
 assert.equal(p.blocks.filter(r=>r.role==='washer').length,l,q);
 assert.equal(p.blocks.filter(r=>r.role==='laundrySink').length,l,q);
 assert.equal(p.blocks.filter(r=>r.role==='desk').length,o,q);
 assert.equal(p.blocks.filter(r=>r.role==='bookshelf').length,o,q);
 assert(p.connections.every(c=>p.openings.some(x=>x.host===c.via&&x.kind==='swing-door')),q);
 assert.deepEqual(audit(p),[],q);
 if(p.areaFit.withinTolerance)fits++;else assert.match(p.warning,/NO AJUSTA/);
 }assert(fits>=128,'area fits: '+fits);
});
test('English service room requests are recognized',()=>{
 const p=A.run('house of 150 m2 3 bedrooms 2 bathrooms kitchen living room laundry room and 2 offices');
 assert.equal(p.rooms.filter(r=>r.kind==='laundry').length,1);
 assert.equal(p.rooms.filter(r=>r.kind==='office').length,2);
});
test('negated and unsupported quantities are not silently changed',()=>{
 for(const q of ['sin lavadero','siete oficinas','4 lavaderos','2 oficinas y oficina'])assert.throws(()=>A.run('casa de 150 m2 3 dormitorios 2 baños cocina living '+q),/no se omitirán/);
});
