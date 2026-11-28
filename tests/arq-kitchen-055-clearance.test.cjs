'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
for(const id of ['T-2D-055a','T-2D-055b'])test(id+' integrated kitchen has unobstructed entrance',()=>{
 const p=JSON.parse(fs.readFileSync('assets/arq-tipologias/v1/'+id+'.json','utf8'));
 const k=p.rooms.find(r=>r.id==='kitchen'),b=p.blocks.filter(x=>x.layer==='KITCHEN'),s=b.find(x=>x.catalogId==='kq-cocina');
 assert.deepEqual(b.map(x=>x.catalogId).sort(),['kq-bacha','kq-cocina','kq-heladera','kq-mesada'].sort());
 const end=s.point[1]+(s.rotation===90?.6:0);
 assert.ok(k.clearBounds[1]+k.clearBounds[3]-end>=.9);
 assert.equal(b.find(x=>x.catalogId==='kq-mesada').nominalSize[0],.6);
});