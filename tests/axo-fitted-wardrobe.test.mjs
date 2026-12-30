import test from 'node:test';import assert from 'node:assert/strict';
import {fittedWardrobe,wardrobeReview} from '../axo/fitted-wardrobe.mjs';
import {furnish} from '../axo/muebles.mjs';
import {build} from '../axo/model.mjs';
import {readHouse} from '../axo/ficha.mjs';
import {review} from '../axo/foreman.mjs';
import {levelsOf} from '../axo/sheets.mjs';
const s={x0:-2,x1:2,y0:-2,y1:2},north={x:0,y:2.1,r:0,w:4.2,t:.2,op:[]};
const hit=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
test('fitted closet takes entire verified continuous inner wall with its front access reserved',()=>{
 const q=fittedWardrobe([s],[north],[]);assert.ok(q);assert.ok(q.w>=3.94&&q.w<=3.96);assert.equal(q.r,0);assert.ok(Math.abs(q.b[3]-2)<.03);assert.ok(Math.abs(q.b[1]-q.f[1]-.65)<.001);
 const split=[{...north,x:-1.25,w:1.6},{...north,x:1.25,w:1.6}],r=fittedWardrobe([s],split,[]);assert.ok(r&&r.w<=1.6);
 assert.equal(fittedWardrobe([s],[],[]),null);
});
test('opening or occupied front clips exact run; no floating closet, no bridging opening or door sweep',()=>{
 const window={x:0,y:2.1,r:0,w:1.2,t:.2},q=fittedWardrobe([s],[north],[window]);
 assert.ok(q&&q.w<1.4&&Math.abs(q.x)>1.25);assert.ok(q.b[2]<-.64||q.b[0]>.64);
 const sofa=[-2,.8,2,1.2];assert.equal(fittedWardrobe([s],[north],[],[sofa]),null);
 const door={x:-1.5,y:2.1,r:0,w:.9,t:.2,door:true},p=fittedWardrobe([s],[north],[door]);assert.ok(p&&p.b[0]>-1.0);
 const tiny={...s,y0:.9};assert.equal(fittedWardrobe([tiny],[north],[]),null);
});
const wall=(x,y,w,r=0,op=[])=>({o:'wall',x,y,z:0,r,p:{w,h:2.7,t:.2},op});
const raw={type:'blank',ground:'none',extra:[wall(0,-2.1,4.4,0,[{at:-1.2,w:.8,h:2.1,sill:0,door:true}]),wall(0,2.1,4.4),wall(-2.1,0,4.4,90),wall(2.1,0,4.4,90)]};
const named=(name,extra=[])=>({...raw,roomLabels:[{x:0,y:0,z:0,s:name}],extra:[...raw.extra,...extra]});
test('actual AXO room model furnishes only empty bedrooms/storage; protects living/manual imports',()=>{
 const m=build(named('Dormitorio')),L=readHouse(m,m.spec).levels[0];assert.ok(L.rooms.length===1);const before=JSON.stringify(m.spec),add=furnish(L,[],[{s:'Dormitorio',x:0,y:0}]);assert.ok(add.some(q=>q.o==='bed'));const closets=add.filter(q=>q.o==='wardrobe');assert.ok(closets.length);assert.ok(closets.every(q=>q.p.w>=.9&&q.p.w<=6));assert.equal(JSON.stringify(m.spec),before);
 const living=build(named('Estar'));assert.equal(furnish(readHouse(living,living.spec).levels[0],[],[{s:'Estar',x:0,y:0}]).some(q=>q.o==='wardrobe'),false);
 const store=build(named('Guardado'));assert.ok(furnish(readHouse(store,store.spec).levels[0],[],[{s:'Guardado',x:0,y:0}]).some(q=>q.o==='wardrobe'));
 const existing=[{o:'wardrobe',x:0,y:1.5,z:0,r:0,p:{w:2,d:.6}},{o:'sofa',x:.3,y:1.2,z:0,r:0,p:{w:1.8,d:.9}}],bad=build(named('Estar',existing)),b=JSON.stringify(bad.spec),levels=levelsOf(bad,bad.spec),issues=review(levels[0]);assert.ok(issues.some(q=>/Placard y sofá/.test(q.es)&&!q.moves));assert.ok(issues.some(q=>/estar o circulación/.test(q.es)&&!q.moves));assert.deepEqual(furnish(readHouse(bad,bad.spec).levels[0],existing),[]);assert.equal(JSON.stringify(bad.spec),b);
});
test('public two-level Casa Gabriela DXF: existing furniture and source geometry survive review',async()=>{
 const {readFileSync}=await import('node:fs'),{createRequire}=await import('node:module'),{planOf,piecesOf}=await import('../axo/plan.mjs'),{revised}=await import('../axo/revision.mjs'),{labelsFromPlan}=await import('../axo/room-use.mjs');
 globalThis.window=globalThis;createRequire(import.meta.url)('../cad-dxf-parser.js');
 const source=planOf(CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/amb-casa-2p-01.dxf',import.meta.url),'latin1'),{explodeInserts:true,tagBlocks:true})),geom=piecesOf(revised(source),2.7,{roof:true}),m=build({type:'blank',extra:geom,roomLabels:labelsFromPlan(source)}),before=JSON.stringify(m.spec.extra),H=readHouse(m,m.spec),L=levelsOf(m,m.spec);
 assert.equal(H.levels.length,2);assert.ok(m.spec.extra.length>30);let wardrobes=0,warnings=0;
 for(const l of L){const q=l.items.filter(q=>/wardrobe|placard/i.test(q.name)),ids=new Set(q.map(t=>t.id)),notes=wardrobeReview(l);wardrobes+=q.length;warnings+=notes.length;assert.ok(notes.every(t=>!t.moves));assert.ok(review(l).every(t=>!(t.moves||[]).some(v=>ids.has(v.id))));}
 for(const l of H.levels)furnish(l,m.spec.extra,source.labels||[]);
 assert.ok(H.rooms>=10,'public stock model contains enclosed rooms');assert.equal(JSON.stringify(m.spec.extra),before);console.log('Public Casa Gabriela wardrobe audit',JSON.stringify({wardrobes,warnings,levels:H.levels.length,rooms:H.rooms,sourcePieces:m.spec.extra.length}));
});