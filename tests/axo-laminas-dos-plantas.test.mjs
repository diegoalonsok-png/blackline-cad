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
