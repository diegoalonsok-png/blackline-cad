import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from '../axo/model.mjs';
import {clearAt} from '../axo/caps.mjs';
import {sectionGeometry,linkedCutCard,CUT_DETAIL_NAMES} from '../axo/cut-details.mjs';
const es=(a,b)=>b, en=(a,b)=>a;
const model=()=>build({type:'blank',ground:'none',extra:[
 {o:'wall',p:{w:6,h:2.7,t:.2},op:[{at:-1.5,w:1.2,sill:.9,h:1.1},{at:1.5,w:.9,sill:0,h:2.1,door:true}]},
 {o:'slab',z:2.7,p:{w:6,d:3,h:.23}},
 {o:'beam',z:2.4,p:{w:6,d:.25,h:.3}},
 {o:'column',x:2.7,p:{s:'square',w:.3,h:2.7}},
 {o:'stair',x:3,y:0,p:{h:2.4,measured:true,d:.28,w:1.1}},
 {o:'group',n:'IFC footing',parts:[{t:'box',k:'footing',x:0,y:0,z:-.35,w:1.2,d:1.2,h:.35,c:4,rot:0}]}
]});
test('linked cut details find actual BIM geometry and adjacent encounters, not invented elements',()=>{
 const m=model(),previous=JSON.stringify(m),section=sectionGeometry(m,[0,-1,0,0]);
 const kinds=new Set(section.candidates.map(q=>q.kind));
 for(const k of ['wall-slab','wall-beam','wall-footing','window','door','stair','beam','column','footing'])assert.ok(kinds.has(k),k+' missing from '+[...kinds].join(', '));
 const q=section.candidates.find(x=>x.kind==='wall-slab'),record={id:'cut-detail-1',ref:'D01',kind:q.kind,key:q.key,scale:10,cutLabel:'Corte A–A',title:'Detalle de encuentro'};
 const card=linkedCutCard(record,section,es);assert.equal(card.title,'D01 · Detalle de encuentro');assert.ok(card.geometryCount>0);assert.deepEqual(card.anchor,q.anchor);assert.ok(card.prims.some(p=>p.s?.includes('1:10')));assert.match(card.note,/no apto para obra/);
 const smaller=linkedCutCard({...record,scale:20},section,en);assert.equal(smaller.detailScale,20);assert.ok(smaller.crop[2]-smaller.crop[0]>card.crop[2]-card.crop[0]);const large=linkedCutCard({...record,scale:50},section,en);assert.equal(large.detailScale,50);assert.ok(large.prims.some(p=>p.s?.includes('1:50')));assert.ok(Math.abs((large.crop[2]-large.crop[0])/(smaller.crop[2]-smaller.crop[0])-2.5)<1e-8);assert.ok(smaller.prims.every(p=>p.t!=='line'||[...p.a,...p.b].every(Number.isFinite)));assert.equal(JSON.stringify(m),previous);
 const away=sectionGeometry(m,[0,-1,0,100]);assert.equal(away.candidates.length,0);const missing=linkedCutCard(record,away,es);assert.equal(missing.anchor,null);assert.ok(missing.prims.every(p=>p.t!=='line'));assert.match(JSON.stringify(missing),/No se supuso ninguna forma ni dimensión/);
});
test('a stock house yields real cut sections; paving and absent footings are not upgraded to structure',()=>{
 const m=build({type:'house',p:{floors:2}}),b=m.bounds,y=b.min[1]+(b.max[1]-b.min[1])*clearAt(m,1)/100,s=sectionGeometry(m,[0,-1,0,-y]);assert.ok(s.candidates.some(x=>x.kind==='wall'||x.kind==='wall-slab'));assert.ok(s.groups.length>0);
 if(!m.parts.some(p=>p.k==='footing'))assert.ok(!s.candidates.some(x=>x.kind.includes('footing')));
 const flat=sectionGeometry(build({type:'blank',extra:[{o:'plate'},{o:'pool'}]}),[0,-1,0,0]);assert.ok(!flat.candidates.some(x=>x.kind==='slab'));
});

test('a real AXO reference house from CAD3D exposes only its measured cut geometry',async()=>{
 const {house}=await import('../axo/casas.mjs'),m=build(await house('pilar')),b=m.bounds,y=b.min[1]+(b.max[1]-b.min[1])*clearAt(m,1)/100;
 const s=sectionGeometry(m,[0,-1,0,-y]);assert.ok(s.candidates.some(q=>q.kind==='wall'||q.kind==='wall-slab'));
 assert.ok(s.candidates.some(q=>['window','door','slab'].includes(q.kind)));
 const card=linkedCutCard({id:'cut-detail-1',ref:'D01',kind:s.candidates[0].kind,key:s.candidates[0].key,scale:20,cutLabel:'Corte A–A'},s,es);assert.ok(card.geometryCount>0);assert.match(card.note,/no apto para obra/);
 if(!m.parts.some(p=>p.k==='footing'))assert.ok(!s.candidates.some(x=>x.kind.includes('footing')));
});
