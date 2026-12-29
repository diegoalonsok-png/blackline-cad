const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const modules=Promise.all([import('../axo/linked-levels.mjs'),import('../axo/model.mjs'),import('../axo/plan.mjs'),import('../axo/revision.mjs'),import('../axo/cubierta.mjs'),import('../axo/room-use.mjs')]);
const raw=(extra,levels=[{n:'PB',z:0},{n:'PA',z:3.2}])=>({type:'blank',ground:'none',extra,levels});
test('Casa Gabriela 3.20 -> 3.00: no XY movement, same windows, one fewer rise, new hole, source labels move vertically',async()=>{
 const [{linkedLevelChange},{build},P,{revised},{roofFor},{labelsFromPlan}]=await modules;
 globalThis.window=globalThis;require('../cad-dxf-parser.js');
 const data=fs.readFileSync(require.resolve('../assets/ambientes/v1/amb-casa-2p-01.dxf'),'latin1'),p=P.planOf(CAD2DDxfParser.parse(data,{explodeInserts:true,tagBlocks:true})),R=revised(p),E=P.piecesOf(R,2.7,{roof:true}),F=[...E,...roofFor(build(raw(E)).parts)];
 const initial=build({...raw(F,R.levels.map(v=>({n:v.name,z:v.z}))),roomLabels:labelsFromPlan(p)}),before=JSON.stringify(initial.spec);
 const change=linkedLevelChange(initial.spec,initial.spec.levels,1,3.0);assert.ok(change.ok,change.es);assert.equal(change.stairs,1);const m=build(change.spec);assert.equal(m.spec.levels[1].z,3);assert.equal(m.stairOpenings.length,1);assert.equal(m.stairOpenings[0].target,3);
 assert.equal(JSON.stringify(initial.spec),before,'undo original preserved');assert.equal(JSON.stringify(m.spec.extra.map(e=>[e.x,e.y,e.r])),JSON.stringify(initial.spec.extra.map(e=>[e.x,e.y,e.r])));
 const stair=x=>x.spec.extra.find(q=>q.o==='ustair');const s=stair(m),old=stair(initial);assert.equal(s.p.h,3);assert.equal(Math.ceil(old.p.h/old.p.r-1e-6),18);assert.equal(Math.ceil(s.p.h/s.p.r-1e-6),17);
 const openings=x=>x.spec.extra.filter(q=>['door','window','glassdoor'].includes(q.o)).map(q=>q.p);assert.deepEqual(openings(m),openings(initial));assert.ok(m.spec.roomLabels.some(q=>q.s==='Lavadero'&&q.z===0));assert.ok(m.spec.roomLabels.some(q=>q.s==='Hall'&&q.z===3));
 assert.ok(m.parts.filter(q=>q.k==='roof').length>0);assert.ok(!m.parts.some(q=>q.k==='roof'&&q.autoStairCut));
});
test('higher storey moves vertically with attached components; refuse clipping a hosted window, and no changes to sheet snapshots',async()=>{
 const [{linkedLevelChange},{build}]=await modules;
 const floor=(z)=>[{o:'wall',z,p:{w:5,h:3,t:.2}},{o:'window',z,x:1,p:{w:1.2,h:1,sill:1.2}}],slab=z=>({o:'slab',z:z-.2,p:{w:8,d:8,h:.2}});
 const S=build(raw([...floor(0),...floor(3.2),...floor(6.4),slab(3.2),slab(6.4),{o:'stair-concrete',x:0,y:2,p:{h:3.2,n:18,w:5.04,d:1}},{o:'text',l:'Sheet DIN/ISO A1 1:50',z:0,txt:'old sheet',p:{h:.1}}],[{n:'PB',z:0},{n:'PA',z:3.2},{n:'P2',z:6.4}])).spec;
 const r=linkedLevelChange(S,S.levels,1,3);assert.ok(r.ok,r.es);assert.deepEqual(r.spec.levels.map(q=>q.z),[0,3,6.2]);assert.equal(r.sheets,1);assert.deepEqual(r.spec.extra.at(-1),S.extra.at(-1));assert.equal(r.spec.extra.find(e=>e.o==='stair-concrete').p.n,17);
 const too=linkedLevelChange(S,S.levels,1,2.2);assert.equal(too.ok,false);assert.match(too.es,/abertura|muro|escalera/i);assert.equal(S.levels[1].z,3.2);
});
