import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenOf,fitKitchen} from '../axo/cocina.mjs';
import {build,solids,shown} from '../axo/model.mjs';
import {openingLayer,layerOf} from '../axo/colors.mjs';
import {piecesOf} from '../axo/plan.mjs';
import {read} from '../axo/vanos.mjs';
const shape=(V,layer='MESADAS',closed=true)=>({type:'polyline',closed,layer,pts:V.map(([x,y])=>({x,y}))});
const units=(entities,things=[])=>kitchenOf({entities},{at:{c:[0,0],k:1},things});
test('Straight, L and U counters preserve area, concavities and orientation',()=>{
 for(const [pts,area,n] of [
  [[[0,0],[10,0],[10,.6],[0,.6]],6,1],
  [[[0,0],[4,0],[4,.6],[.6,.6],[.6,3],[0,3]],3.84,2],
  [[[0,0],[4,0],[4,3],[3.4,3],[3.4,.6],[.6,.6],[.6,3],[0,3]],5.28,3]
 ])for(const r of [0,.72]){
  const c=Math.cos(r),s=Math.sin(r),U=units([shape(pts.map(([x,y])=>[x*c-y*s,x*s+y*c]))]);
  assert.equal(U.length,n);
  assert.ok(Math.abs(U.reduce((m,q)=>m+q.p.w*q.p.d,0)-area)<1e-6);
  assert.ok(U.every(q=>q.p.upper===false&&q.p.sink==='none'&&q.p.hob==='none'));
 }
});
test('An open furniture front requires a parallel wall and kitchen evidence. A sink stays in its segment',()=>{
 const F=shape([[3,.6],[.6,.6],[.6,3],[0,3]],'MOBILIARIO',false);
 const E=[F,shape([[3,0],[0,0],[0,3]],'MUROS',false)],sink={k:'kitchen',sub:'sink',x:.3,y:1.8};
 assert.equal(units(E).length,0);assert.equal(units([F],[sink]).length,0);
 const u=units(E,[sink]);assert.equal(u.length,2);
 const m=fitKitchen(u,[{o:'kitchen',...sink,r:0,p:{w:.6,hob:'none',sink:0},ids:[8]}]);
 assert.equal(m.length,2);assert.equal(m.filter(t=>Number.isFinite(t.p.sink)).length,1);
 assert.equal(build({type:'blank',extra:m}).spec.extra[0].p.upper,false);
});
test('No ledge or sanitary object becomes an appliance and the washer gets its own layer',()=>{
 const Q=[[0,0],[.6,0],[.6,.6],[0,.6]];
 for(const l of ['MESADAS BANQUINA','Artefactos de baño','MOBILIARIO','BAÑO'])assert.equal(units([shape(Q,l)]).length,0);
 for(const [l,o] of [['HELADERA','fridge'],['LAVARROPAS','washer'],['ANAFE','kitchen']]){
  const u=units([shape(Q,l)]);assert.equal(u[0].o,o);
  assert.equal(layerOf(build({type:'blank',extra:u}).parts.find(q=>q.own===1)),o==='washer'?'laundry':'kitchen');
 }
});
test('Pocket doors stay inside the partition and hide independently with the cut intact',()=>{
 const R=read({segs:[[-.4,0,.4,0,'PUERTAS_CORREDIZAS_EMBUTIDAS']]},{walls:[{x:0,y:0,w:5,r:0,t:.12}],glass:[],things:[],openings:[{o:'window',x:0,y:0,w:.9,r:0}],cols:[]});
 const m=build({type:'blank',extra:piecesOf(R),hide:['slidingDoors']});
 const w=m.parts.find(p=>p.t==='wall'),o=w.openings[0];
 assert.equal(o.st,'pocket');assert.equal(openingLayer(o),'slidingDoors');
 const leaf=solids([w]).filter(q=>q.k==='door');assert.ok(leaf.length>3&&leaf.every(q=>Math.abs(q.y)+q.d/2<=.06));
 assert.equal(shown(m).parts.find(q=>q.t==='wall').openings[0].void,true);
});
import {stairData} from '../axo/tramos.mjs';
test('Single-floor flights become stairs. Hatches at entrances cannot add stairs or walls',()=>{
 const entities=Array.from({length:10},(_,i)=>({type:'line',a:{x:0,y:i*28},b:{x:100,y:i*28},layer:'ESCALERAS'}));
 const p={at:{k:.01,c:[0,0]}},q=stairData({entities},p);
 assert.equal(q.length,1);assert.ok(Math.abs(q[0].p.d-.28)<.001);
 const m=build({type:'blank',extra:piecesOf({walls:[],openings:[],glass:[],cols:[],flights:q})});
 assert.equal(m.parts.filter(p=>p.k==='stair').length,9);
 const hatch={...shape([[0,0],[120,0],[120,90],[0,90]],'marco de puerta'),type:'hatch',hatchStyle:'single',hatchAngle:0,hatchSpacing:30};
 for(const layer of ['marco de puerta','DECK','ESCALERAS'])assert.deepEqual(stairData({entities:[{...hatch,layer}]},p),[]);
});
