const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../architecture/blackline-engine.js');
const src=fs.readFileSync(path.join(__dirname,'../cad-arq-pro.js'),'utf8');
const guard=new Function(src.slice(src.indexOf('function arqRequireFeasibleArea('),src.indexOf('async function solveArchitecture('))+';return arqRequireFeasibleArea;')();
const route=new Function(src.slice(src.indexOf('function arqHouseDesignRequest('),src.indexOf('function arqLinkedRoomRequest('))+';return arqHouseDesignRequest;')();
test('Four bedrooms and living at 45 m² must not insert an oversized plan',()=>{
 const q='casa de 45 m2 4 dormitorios + living',p=A.run(q);
 assert.equal(route(q),true);
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,4);
 assert.equal(p.feasibility.canInsert,false);
 assert.ok(p.areaFit.estimatedCoveredArea>45*1.05);
 assert.throws(()=>guard(p),/45 m².*4 dormitorio.*No se insertará/);
});
test('Feasible residential requests remain insertable',()=>{
 for(const area of [45,60,75,90]){const p=A.run('casa '+area+' mts2');assert.equal(p.feasibility.canInsert,true);assert.equal(guard(p),p);}
});
test('Every out-of-tolerance area is blocked in both directions',()=>{
 for(const area of [30,45,60,75,90,100,120,150,180,200,250])for(const b of [1,2,3,4,5,6])for(const n of [1,2,3])for(const integrated of [false,true]){
  const p=A.run('casa de '+area+' m2 '+b+' dormitorios '+n+' baños cocina '+(integrated?'integrada':'independiente')+' living');
  assert.equal(p.feasibility.canInsert,p.areaFit.withinTolerance);
  if(p.areaFit.withinTolerance)assert.equal(guard(p),p);else assert.throws(()=>guard(p),/No se insertará/);
 }
 assert.throws(()=>guard({areaFit:{withinTolerance:false}}),/no ajusta/);
 assert.match(src,/return arqRequireFeasibleArea\(await solveGeometry/);
 assert.match(src,/function applyArchitecture\(plan,origin,replaceBatch=null\)\{\s*arqRequireFeasibleArea\(plan\)/);
});
