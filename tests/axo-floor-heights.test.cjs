const test=require('node:test'),assert=require('node:assert/strict');
const modules=Promise.all([import('../axo/level-heights.mjs'),import('../axo/linked-levels.mjs'),import('../axo/model.mjs')]);
const levels=[{n:'PB',z:0},{n:'PA',z:3.2},{n:'P2',z:6.4}];
const wall=z=>({o:'wall',z,p:{w:6,h:3,t:.2}}),slab=z=>({o:'slab',z:z-.2,p:{w:10,d:10,h:.2}}),stair=z=>({o:'stair-u',x:1,y:1,z,p:{h:3.2,n:18,w:5.04,d:1.1}});
test('relative height maps only prior existing level; no inferred floors or hidden datum change',async()=>{
 const [{floorHeightRows,elevationFromHeight}]=await modules;
 assert.deepEqual(floorHeightRows(levels).map(x=>[x.z,x.height]),[[0,null],[3.2,3.2],[6.4,3.2]]);
 assert.equal(elevationFromHeight(levels,1,3),3);assert.equal(elevationFromHeight(levels,2,3),6.2);
 assert.equal(elevationFromHeight(levels,0,3),null);assert.equal(elevationFromHeight(levels,3,3),null);assert.equal(elevationFromHeight(levels,1,null),null);assert.equal(elevationFromHeight(levels,1,-1),null);
 assert.equal(floorHeightRows([{n:'PB',z:0}]).filter(x=>x.height!==null).length,0);assert.equal(levels.length,3);
});
test('changing both first and second floor heights separately uses linked engine; geometry and stair holes follow vertically',async()=>{
 const [{floorHeightRows,elevationFromHeight},{linkedLevelChange},{build}]=await modules;
 const spec=build({type:'blank',ground:'none',levels,extra:[wall(0),wall(3.2),wall(6.4),slab(3.2),slab(6.4),stair(0),stair(3.2)]}).spec;
 const oldXY=JSON.stringify(spec.extra.map(e=>[e.x,e.y,e.r])),a=linkedLevelChange(spec,spec.levels,1,elevationFromHeight(spec.levels,1,3));assert.ok(a.ok,a.es);
 assert.deepEqual(a.spec.levels.map(q=>q.z),[0,3,6.2]);assert.deepEqual(floorHeightRows(a.spec.levels).map(q=>q.height),[null,3,3.2]);
 const b=linkedLevelChange(a.spec,a.spec.levels,2,elevationFromHeight(a.spec.levels,2,3));assert.ok(b.ok,b.es);assert.deepEqual(b.spec.levels.map(q=>q.z),[0,3,6]);assert.deepEqual(floorHeightRows(b.spec.levels).map(q=>q.height),[null,3,3]);
 const m=build(b.spec);assert.equal(JSON.stringify(m.spec.extra.map(e=>[e.x,e.y,e.r])),oldXY);assert.deepEqual(m.stairOpenings.map(q=>q.target),[3,6]);assert.deepEqual(m.spec.extra.filter(q=>q.o==='stair-u').map(q=>[q.z,q.p.h,q.p.n]),[[0,3,17],[3,3,17]]);assert.deepEqual(spec.levels.map(q=>q.z),[0,3.2,6.4]);
});
