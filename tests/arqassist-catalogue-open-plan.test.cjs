'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../architecture/blackline-engine.js'),P=require('../architecture/plan-auditor.js');
const src=fs.readFileSync('cad-arq-pro.js','utf8');
const topology=new Function(src.slice(src.indexOf('function arqAuditHouseTopology('),src.indexOf('function arqRequireHouseTopology('))+';return arqAuditHouseTopology')();
const roles=p=>p.blocks.map(x=>x.role),bedCount=p=>roles(p).filter(x=>['bed','singlebed','doublebed','kingbed'].includes(x)).length;
function check(p,n){
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,n);
 assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,1);
 assert.equal(p.rooms.filter(r=>r.kind==='kitchen').length,0);
 const living=p.rooms.find(r=>r.kind==='living');assert(living);
 for(const role of ['sink','range','fridge']){const b=p.blocks.find(b=>b.role===role),[x,y,w,d]=living.clearBounds;assert(b,role);const [X,Y,W,D]=b.envelope;assert(X>=x-1e-6&&Y>=y-1e-6&&X+W<=x+w+1e-6&&Y+D<=y+d+1e-6);}
 assert.equal(bedCount(p),Math.max(1,n));assert.deepEqual(topology(p),[]);
 assert.deepEqual(P.audit(p).issues.filter(i=>i.severity==='error'||i.code==='block-overlap'),[]);
 if(!p.areaFit.withinTolerance)assert.match(p.warning,/NO AJUSTA/);
}
test('24 open-plan houses preserve equipment and geometry',()=>{
 let fits=0;
 for(const n of [0,1,2,3])for(const area of [30,45,60,75,100,120]){
 const p=A.run('casa de '+area+' m2 '+(n===0?'monoambiente':n+' dormitorios')+' 1 baño cocina living con cocina integrada');check(p,n);if(p.areaFit.withinTolerance)fits++;
 }assert(fits>=19,'area fits: '+fits);
});
test('catalogue references are read-only learning examples, not returned copies',()=>{
 const root=path.join(__dirname,'../assets/arq-catalogue/v1'),index=JSON.parse(fs.readFileSync(path.join(root,'index.json'),'utf8'));
 for(const id of ['plan-065','plan-066','plan-070','plan-074','plan-075','plan-078','plan-096']){
 const source=JSON.parse(fs.readFileSync(path.join(root,id+'.json'),'utf8')),meta=index.find(x=>x.id===id),n=source.rooms.filter(r=>r.kind==='bedroom').length;
 assert.equal(source.rooms.filter(r=>r.kind==='kitchen').length,0,id);
 assert(roles(source).some(x=>['sink','range','fridge'].includes(x)),id);
 const p=A.run('casa de '+meta.area+' m2 '+(n===0?'monoambiente':n+' dormitorios')+' 1 baño cocina living con cocina integrada');check(p,n);assert.notDeepEqual(p.walls,source.walls,id);
 if(id!=='plan-075')assert(p.areaFit.withinTolerance,id);
 }
});
test('separate kitchen remains supported',()=>{const p=A.run('casa de 120 m2 3 dormitorios 2 baños cocina living');assert.equal(p.rooms.filter(r=>r.kind==='kitchen').length,1);});
test('studio with contradictory room count is rejected',()=>assert.throws(()=>A.run('casa de 45 m2 monoambiente 2 dormitorios 1 baño cocina integrada'),/contradictorio/));
