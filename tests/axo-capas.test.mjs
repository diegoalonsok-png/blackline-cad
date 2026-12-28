import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const {interpret,boards,bathSills}=await import('../axo/lectura.mjs');
const {build,shown}=await import('../axo/model.mjs');
const {framesOf,fitFrames,placedOpenings}=await import('../axo/ventanas.mjs');
const {piecesOf,planOf,raiseOf}=await import('../axo/plan.mjs');
const {layerOf}=await import('../axo/colors.mjs');
const {layerFor}=await import('../axo/obra.mjs');
const {read}=await import('../axo/vanos.mjs');
const line=(x,y,X,Y,layer='MUROS')=>({type:'line',a:{x,y},b:{x:X,y:Y},layer});
const rect=(x,y,w,h,layer='MUROS')=>({type:'polyline',closed:true,pts:[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}],layer});

test('Separate elevation and stepping boards on a misleading layer stay out of walls',()=>{
 const entities=Array.from({length:30},(_,i)=>line(0,15+i*.05,8,15+i*.05));
 for(let i=0;i<8;i++)entities.push(rect(i,0,.18,7),rect(0,i,7,.18));
 entities.push(...Array.from({length:7},(_,i)=>rect(i*.7,-2,.28,1.3,'marco de puerta')));
 const d={unitCode:6,entities};assert.equal(boards(d,1).length,7);
 const p=planOf(d);assert.ok(p.elevation);assert.equal(p.steps.length,7);
 assert.equal(p.d,7.18);assert.equal(entities.length,53);
 const planks=piecesOf({steps:p.steps,walls:[],openings:[],glass:[],cols:[]});
 assert.ok(planks.every(q=>q.o==='slab'&&q.l==='paving'&&q.p.h<.05));
});
test('Multi-leaf frames stay distinct. Glass without joinery is not converted',()=>{
 const segs=[];
 for(const x of [0,4.65]){
  for(const y of [0,.14])segs.push([x,y,x+4.5,y,'Marco carp aluminio',-1]);
  for(let i=0;i<5;i++)for(const y of [.05,.055])segs.push([x+i*.9,y,x+i*.9+.84,y,'vidrio',-1]);
 }
 const frames=framesOf({segs});assert.deepEqual(frames.map(q=>q.leaves),[5,5]);
 assert.equal(framesOf({segs:segs.map(s=>[...s.slice(0,4),'muro cortina',-1])}).length,0);
 const walls=[],openings=[];fitFrames(frames,walls,openings);
 const extra=piecesOf({walls,openings,glass:[],cols:[]}),m=build({type:'blank',extra});
 assert.equal(placedOpenings(m).length,2);
 assert.deepEqual(m.parts.flatMap(w=>w.openings||[]).map(o=>o.leaves),[5,5]);
 assert.equal(m.spec.extra.filter(q=>q.o==='curtain').length,0);
});
test('A bathroom gets a sill unless an explicit sill is provided',()=>{
 const bath={},rooms={at:(x,y)=>x<3?bath:null},a=[{o:'window',x:1,y:0,r:0,w:3},{o:'window',x:2,y:0,r:0,w:3,sill:0},{o:'window',x:7,y:0,r:0,w:3}];
 bathSills(a,rooms,[{o:'wc',x:1,y:1}]);
 assert.deepEqual(a.map(q=>q.sill),[1.2,0,undefined]);
});
test('Dedicated layers for sliding doors, windows and appliances retain the cut when hidden',()=>{
 const L=['CARPINTERIA','PUERTAS_CORREDIZAS','PUERTAS','VENTANAS'];
 assert.deepEqual(['sliding','door','window'].map(k=>layerFor(L,k)),L.slice(1));
 const R=read({segs:[[-1,0,0,0,'PUERTAS_CORREDIZAS']]},{walls:[{x:0,y:0,w:8,r:0,t:.15}],glass:[],things:[],openings:[{o:'window',x:0,y:0,w:2,r:0}],cols:[]});
 assert.equal(R.openings[0].st,'sliding');
 const m=build({type:'blank',hide:['windows'],extra:[...piecesOf(R),{o:'window',x:2.6},{o:'wc'},{o:'bidet'},{o:'kitchen',p:{w:.65,sink:0,hob:'none'}}]});
 assert.equal(m.spec.extra.at(-1).p.hob,'none');
 const w=shown(m).parts.find(q=>q.t==='wall');assert.deepEqual(w.openings.map(q=>!!q.void),[false,true]);
 assert.deepEqual([4,5,6].map(i=>layerOf(m.parts.find(q=>q.own===i))),['bath','bath','kitchen']);
});
test('Insert identity overrides irrelevant internal layers without editing the drawing',()=>{
 const d={entities:[{...rect(1,2,.48,.48,'mobiliario'),src:0},{...rect(3,4,2,1.5,'Artefactos de baño'),src:1}],inserts:[{name:'bacha de cocina',layer:'0',rot:0,parent:-1},{name:'Cama',layer:'0',rot:0,parent:-1}],unitCode:6};
 const p=planOf(d);assert.deepEqual(p.things.map(q=>q.k),['kitchen','bed']);
 assert.equal(d.entities[0].layer,'mobiliario');assert.equal(interpret(d,1).entities[1].layer,'MOBILIARIO');
});
