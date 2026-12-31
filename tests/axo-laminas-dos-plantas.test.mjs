import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
globalThis.window=globalThis;createRequire(import.meta.url)('../cad-dxf-parser.js');
const P=await import('../axo/plan.mjs'),K=await import('../axo/check.mjs'),{build}=await import('../axo/model.mjs');
const {wallRails,hiddenFlights,railInk,flightInk}=await import('../axo/barandas-corte.mjs'),{facade}=await import('../axo/vistas-iguales.mjs'),{floorsOf,without}=await import('../axo/plantas.mjs');
const house=n=>{const p=P.planOf(globalThis.CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/amb-casa-2p-'+n+'.dxf',import.meta.url),'latin1'),{explodeInserts:true,tagBlocks:true}));return build({type:'blank',extra:P.piecesOf(K.best(p,P.raiseOf,{stacked:P.stacked}),2.7,{roof:true})})};
test('a section through one flight shows the wall handrail and the outline of the other flight',()=>{
 const m=house('05'),S=m.parts.filter(p=>p.k==='stair'&&p.t==='box');assert.ok(S.length>10);
 const xs=S.map(p=>p.x),mid=(Math.min(...xs)+Math.max(...xs))/2;let rails=0,ghost=0;
 for(const dir of [1,-1])for(const off of [-.55,.55]){const o={px:q=>q[1]*dir*10,far:q=>q[0]*dir,cutAt:(mid+off)*dir,u:10};rails+=wallRails(m.parts,o).length;for(const f of hiddenFlights(m.parts,o)){ghost++;assert.ok(f.top.length>6);assert.ok(f.top.flat().every(Number.isFinite))}
  assert.doesNotMatch(railInk(m.parts,{...o,pz:z=>-z*10})+flightInk(m.parts,{...o,pz:z=>-z*10}),/NaN|Infinity/)}
 assert.ok(rails>0,'handrail on the wall');assert.ok(ghost>0,'second flight outline');
 assert.deepEqual(hiddenFlights(m.parts,{px:q=>q[1],far:q=>q[0],cutAt:null,u:1}),[]);
});
test('identical facades are found and each floor can be switched off',()=>{
 const m=house('05');const seen=a=>facade(m,a).items.map(q=>q.map(v=>typeof v==='number'?Math.round(v*100)+0||0:v));assert.deepEqual(seen(90),seen(270));assert.notDeepEqual(seen(0),seen(180));
 const F=floorsOf(m.parts);assert.equal(F.length,2);const low=without(m.parts,F,new Set([1])),up=without(m.parts,F,new Set([0]));assert.ok(low.length&&up.length);assert.ok(low.length<m.parts.length);assert.equal(without(m.parts,F,new Set()),m.parts);
});
test('stair steps are numbered once each, from 1, landing included',async()=>{
 const {stairSteps,stepArt}=await import('../axo/escalones.mjs');
 for(const e of [{o:'ustair',p:{h:2.9,w:1.1,d:.28,gap:.2,r:.162}},{o:'stair',p:{h:2.9,w:1,d:.28,r:.18}},{o:'stair',p:{h:2.9,w:1,d:.28,r:.18,open:true}}]){
  const m=build({type:'blank',extra:[{x:0,y:0,r:30,z:0,...e}]}),S=stairSteps(m.parts);assert.equal(S.length,1);const n=Math.ceil(e.p.h/e.p.r-1e-6)-1;
  assert.deepEqual(S[0].steps.map(q=>q.n),Array.from({length:n},(_,i)=>i+1));
  const svg=stepArt(m.parts,{z:0,xy:p=>[p[0]*20,p[1]*20],u:20});assert.equal((svg.match(/<circle/g)||[]).length,n);assert.doesNotMatch(svg,/NaN/);assert.equal(stepArt(m.parts,{z:9,xy:p=>p,u:20}),'')}
});
test('wall handrail belongs to the railings layer and can be switched off',async()=>{
 const {shown}=await import('../axo/model.mjs'),{layerOf}=await import('../axo/colors.mjs'),x={o:'ustair',x:0,y:0,r:0,p:{h:2.9,w:1.1,d:.28,gap:.2,r:.162}},m=build({type:'blank',extra:[x]});
 assert.ok(m.parts.filter(p=>p.wr).length>=6);assert.ok(m.parts.filter(p=>p.k==='railing').every(p=>layerOf(p)==='railings'));
 assert.ok(shown(build({...m.spec,hide:['railings']})).parts.every(p=>p.k!=='railing'));
});
test('people never stand on a void and a section holds two at most',async()=>{
 const E=await import('../axo/entourage.mjs');await E.loadEntourage();const o={kind:'section',w:16,x0:1,x1:15,levels:[0,2.9],walls:[],id:'cross'};
 const L=E.autoEntourage({...o,blocked:z=>z>1?[[4,9],[9,1e3]]:[],tread:{x:7,z:1.8,down:-1}}).filter(q=>q.c==='person');
 assert.equal(L.length,2);assert.ok(L.some(q=>q.x===7&&q.z===1.8));assert.ok(L.every(q=>q.z<1||q.x===7||q.x<4));
 assert.ok(E.autoEntourage(o).filter(q=>q.c==='person').length<=2);
});
test('a landing against a wall bears on it, a free stair keeps its own support',()=>{
 const x={o:'ustair',x:0,y:0,r:0,p:{h:2.9,w:1.1,d:.28,gap:.2,r:.162}},free=build({type:'blank',extra:[x]}),S=free.parts.find(p=>p.sup);assert.ok(S);
 const held=build({type:'blank',extra:[x,{o:'wall',x:0,y:S.y+.2,r:0,p:{w:4,t:.2,h:2.7}}]});assert.ok(!held.parts.some(p=>p.sup));
 assert.ok(house('05').parts.every(p=>!p.sup));
});
test('a laundry with room gets a dryer beside the washer and a worktop, clear of doors',async()=>{
 const {revised}=await import('../axo/revision.mjs'),p=P.planOf(globalThis.CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/amb-casa-2p-05.dxf',import.meta.url),'latin1'),{explodeInserts:true,tagBlocks:true})),E=P.piecesOf(revised(p),2.7,{roof:true});
 const W=E.filter(q=>q.o==='washer'),dry=W.filter(q=>q.p?.use==='dryer');assert.equal(W.length,2);assert.equal(dry.length,1);assert.ok(Math.hypot(W[0].x-W[1].x,W[0].y-W[1].y)<.65);
 const top=E.find(q=>q.o==='kitchen'&&q.p.sink==='none'&&q.p.hob==='none'&&Math.hypot(q.x-dry[0].x,q.y-dry[0].y)<2.6);assert.ok(top&&top.p.w>=.6);
 for(const q of [...dry,top])for(const [cx,cy,r] of p.levels[0].plan.arcs)assert.ok(Math.hypot(q.x-cx,q.y-cy)>r-.02);
});
test('the low wing of a two-storey house gets its own slab, also with an open front',async()=>{
 const {roofFor}=await import('../axo/cubierta.mjs'),W=(x,y,r,w,z=0)=>({o:'wall',x,y,r,z,p:{w,t:.2,h:2.7}}),box=(x0,y0,x1,y1,z)=>[W((x0+x1)/2,y0,0,x1-x0,z),W((x0+x1)/2,y1,0,x1-x0,z),W(x0,(y0+y1)/2,90,y1-y0,z),W(x1,(y0+y1)/2,90,y1-y0,z)];
 const house_=[...box(0,0,8,8,0),...box(0,0,8,8,2.9),{o:'slab',x:4,y:4,z:2.7,p:{w:8.2,d:8.2,h:.2}},/* ala con el frente abierto */W(-6,4,90,6),W(-3,7,0,6)],R=roofFor(build({type:'blank',extra:house_}).parts);
 const low=R.filter(q=>q.z<3),area=low.reduce((n,q)=>n+q.p.w*q.p.d,0);assert.ok(area>30&&area<50,String(area));assert.ok(R.some(q=>q.z>5));
 assert.ok(low.every(q=>q.x+q.p.w/2<=.2));
});
test('a section through the landing shows both flights from the front with their railings',async()=>{
 const {frontFlights,frontInk}=await import('../axo/barandas-corte.mjs'),m=build({type:'blank',extra:[{o:'ustair',x:0,y:0,r:0,p:{h:2.9,w:1.1,d:.28,gap:.2,r:.162}}]}),land=m.parts.filter(p=>p.k==='stair'&&p.t==='box').sort((a,b)=>b.w-a.w)[0];
 const o={px:q=>q[0]*10,far:q=>q[1],cutAt:land.y,u:10},{flights,rails}=frontFlights(m.parts,o);assert.equal(flights.length,2);assert.ok(rails.length>=4);assert.equal(flights.reduce((n,f)=>n+f.steps.length,0),16);
 assert.doesNotMatch(frontInk(m.parts,{...o,pz:z=>-z*10}),/NaN|Infinity/);assert.equal(frontInk(m.parts.filter(p=>p.k!=='stair'),{...o,pz:z=>z}),'');
});
