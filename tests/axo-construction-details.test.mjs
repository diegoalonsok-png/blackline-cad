import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from '../axo/model.mjs';
import {detailCandidates,constructionCard,DETAIL_KINDS} from '../axo/construction-details.mjs';
const en=(a,b)=>a,es=(a,b)=>b;
const spec={type:'blank',extra:[
 {o:'stair',x:3,y:2,p:{h:2.4,n:12,measured:true,d:.28,w:1.1}},
 {o:'slab',p:{w:4,d:5,h:.24}},
 {o:'beam',p:{w:3,d:.3,h:.4},z:2.8},{o:'column',p:{w:.3,d:.3,h:3}},
 {o:'group',n:'IFC footing',parts:[{t:'box',k:'footing',x:0,y:0,z:-1,w:1.2,d:1.2,h:.35,c:4,rot:0}]}
]};
test('construction cards use model solids and model dimensions only',()=>{
 const m=build(spec),prev=JSON.stringify(m),C=detailCandidates(m);
 for(const k of Object.keys(DETAIL_KINDS)){assert.equal(C[k].length,1,k);const q=constructionCard(k,C[k][0],en,[{id:'long',side:[0,1,0,0]}]);assert.ok(q.metrics.section);assert.ok(q.prims.some(p=>p.t==='line'));assert.match(q.note,/not for construction/);assert.ok(q.prims.every(p=>p.t!=='line'||[...p.a,...p.b].every(Number.isFinite)))}
 assert.equal(constructionCard('slab',C.slab[0],en).metrics.dz,.24);
 assert.ok(Math.abs(constructionCard('stair',C.stair[0],en).metrics.stairs.tread-.28)<1e-8);
 assert.ok(Math.abs(constructionCard('footing',C.footing[0],en).metrics.dz-.35)<1e-8);
 assert.equal(JSON.stringify(m),prev);
});
test('missing geometry and nonstructural paving are never converted into structural parts',()=>{
 const flat={parts:[{t:'line',k:'line',a:[0,0,0],b:[1,1,0]}],spec:{}};
 const C=detailCandidates(flat);for(const k of Object.keys(DETAIL_KINDS)){assert.equal(C[k].length,0);const q=constructionCard(k,undefined,es);assert.ok(q.prims.every(p=>p.t!=='line'));assert.match(JSON.stringify(q),/No se supone una forma/);assert.match(q.note,/no apto para obra/)}
 const paving=detailCandidates(build({type:'blank',extra:[{o:'plate'},{o:'pool'}]}));assert.equal(paving.slab.length,0);
});
