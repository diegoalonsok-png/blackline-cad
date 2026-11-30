'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../architecture/blackline-engine.js'),P=require('../architecture/plan-auditor.js');
const cad=fs.readFileSync('cad-arq-pro.js','utf8'),top=new Function(cad.slice(cad.indexOf('function arqAuditHouseTopology('),cad.indexOf('function arqRequireHouseTopology('))+';return arqAuditHouseTopology')();
function split(p,id){
 const rooms=p.rooms.filter(r=>r.id.startsWith(id+'-')),walls=p.walls.filter(r=>r.id.startsWith(id+'-')),ids=new Set(walls.map(w=>w.id));
 return {...p,rooms,walls,openings:p.openings.filter(o=>ids.has(o.host)),connections:p.connections.filter(c=>c.from.startsWith(id+'-')),blocks:p.blocks.filter(b=>rooms.some(r=>{let [x,y,w,d]=r.clearBounds;return b.envelope[0]>=x-1e-6&&b.envelope[0]+b.envelope[2]<=x+w+1e-6&&b.envelope[1]>=y-1e-6&&b.envelope[1]+b.envelope[3]<=y+d+1e-6})),variants:[{id}]};
}
function signature(p){
 const r=p.rooms.filter(x=>x.kind!=='circulation');
 const rows=[r.filter(x=>x.clearBounds[1]>0),r.filter(x=>x.clearBounds[1]<0)].map(a=>a.sort((a,b)=>a.clearBounds[0]-b.clearBounds[0]).map(x=>x.kind));
 return [rows.map(x=>x.join(',')).join('|'),rows.map(x=>x.slice().reverse().join(',')).join('|')].sort()[0];
}
test('60 multi-bath briefs yield three distinct functional sequences, excluding mirrored repeats',()=>{
 for(const n of [2,3,4,5,6])for(const b of [3,4,5,6])for(const a of [150,220,350]){
 const q='casa de '+a+' m2 '+n+' dormitorios '+b+' baños cocina living 3 variantes',p=A.run(q),parts=p.variants.map(v=>split(p,v.id));
 assert.equal(parts.length,3,q);assert.equal(new Set(parts.map(signature)).size,3,q);
 for(const x of parts){assert.equal(x.rooms.filter(r=>r.kind==='bedroom').length,n,q);assert.equal(x.rooms.filter(r=>r.kind==='bathroom').length,b,q);assert.deepEqual(top(x),[],q);assert.deepEqual(P.audit(x).issues.filter(i=>i.severity==='error'||i.code==='block-overlap'),[],q);}
 }
});
