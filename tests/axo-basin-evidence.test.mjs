import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
import {observedBowls} from '../axo/basin-evidence.mjs';import {furnish} from '../axo/muebles.mjs';import {roomsOf} from '../axo/rooms.mjs';import {planOf,piecesOf} from '../axo/plan.mjs';import {revised} from '../axo/revision.mjs';import {build,RICH} from '../axo/model.mjs';
globalThis.window=globalThis;createRequire(import.meta.url)('../cad-dxf-parser.js');
const ring=(cx,cy,rx,ry)=>Array.from({length:24},(_,i)=>{const a=i*Math.PI/12,b=(i+1)*Math.PI/12;return [cx+rx*Math.cos(a),cy+ry*Math.sin(a),cx+rx*Math.cos(b),cy+ry*Math.sin(b),'SANITARIOS']});
test('nested observed outlines one bowl, paired distinct closed outlines two; cabinet width alone never adds a bowl',()=>{
 const a=[...ring(-.32,0,.19,.2),...ring(-.32,0,.15,.16)],b=ring(.32,0,.19,.2);
 assert.equal(observedBowls(a,{length:1.35}),1);assert.equal(observedBowls([...a,...b],{length:1.35}),2);assert.equal(observedBowls([...a,...b.slice(1)],{length:1.35}),1);
 assert.equal(observedBowls([...a,...ring(.32,.4,.19,.2)],{length:1.35}),1);assert.equal(observedBowls([],{length:1.4}),1);
});
test('Casa Gabriela wide laundry cabinet has one observed source bowl, not two because of its width',()=>{
 const p=planOf(CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/amb-casa-2p-01.dxf',import.meta.url),'latin1'),{explodeInserts:true,tagBlocks:true}));const extra=piecesOf(revised(p),2.7,{roof:true}),/* La mesada del lavadero es un mueble bajo mesada con una sola bacha. */sink=extra.filter(t=>t.o==='kitchen'&&Math.abs(t.p.w-1.35)<.06&&Number.isFinite(t.p.sink));assert.equal(sink.length,1);assert.ok(Math.abs(sink[0].p.sink)<sink[0].p.w/2);assert.ok(extra.filter(t=>t.o==='basin').every(t=>t.p.bowls===1));
});
test('native double vanity contains two individual drains, preserves chosen bowl count and width',()=>{
 const before=RICH.on;try{RICH.on=false;const single=build({type:'blank',extra:[{o:'basin',p:{w:1.35,bowls:1}}]}),double=build({type:'blank',extra:[{o:'basin',p:{w:1.35,bowls:2}}]});
 const drains=m=>m.parts.filter(p=>p.t==='cyl'&&p.r===.015&&Math.abs(p.z-.876)<1e-6);
 assert.equal(drains(single).length,1);assert.equal(drains(double).length,2);assert.equal(double.spec.extra[0].p.bowls,2);assert.equal(build({type:'blank',extra:[{o:'basin',p:{w:.8,bowls:2}}]}).spec.extra[0].p.bowls,1);
 assert.ok(Math.abs((single.bounds.max[0]-single.bounds.min[0])-(double.bounds.max[0]-double.bounds.min[0]))<1e-6)
 }finally{RICH.on=before}
});
const room=(w,d,windows=[])=>{const W=[{x:w/2,y:0,w,t:.15,r:0},{x:w/2,y:d,w,t:.15,r:0},{x:0,y:d/2,w:d,t:.15,r:90},{x:w,y:d/2,w:d,t:.15,r:90}],R=roomsOf(W,[]),ops=[{x:.65,y:0,r:0,w:.75,t:.15,door:1},...windows];return {W,ops,rooms:R,plan:R,z:0}};
test('generated empty bathroom attempts a double when clear wall and circulation fit, smaller bathroom falls back without changing occupied plan',()=>{
 const a=room(3.4,3.2),b=room(1.8,2.2),big=furnish(a,[],[{x:1.7,y:1.6,s:'Baño'}]),small=furnish(b,[],[{x:.9,y:1.1,s:'Baño'}]);
 const x=big.find(o=>o.o==='basin'),y=small.find(o=>o.o==='basin');assert.equal(x?.p?.bowls,2);assert.ok(x.p.w>=1.3);assert.equal(y?.p?.bowls,1);assert.ok(big.some(o=>o.o==='wc')&&big.some(o=>o.o==='tub'||o.o==='shower'));
 assert.equal(furnish(a,[{o:'basin',x:1.7,y:1.6,z:0}], [{x:1.7,y:1.6,s:'Baño'}]).length,0);
});

test('manual or source storage/laundry naming controls explicit Furnish even if raw source says bath',()=>{const a=room(3.4,3.2),r=a.rooms[0],labels=[{x:r.x,y:r.y,s:'Baño'}];r.name={en:'Storage',es:'Guardado'};r.nameSource='manual';/* En guardado va un placard, nunca un baño. */assert.ok(furnish(a,[],labels).every(t=>t.o==='wardrobe'));r.name={en:'Laundry',es:'Lavadero'};r.nameSource='source';assert.equal(furnish(a,[],labels).length,0);});
