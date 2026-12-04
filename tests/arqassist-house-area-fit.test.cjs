'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../architecture/blackline-engine.js');
test('covered area uses room wall envelope rather than rectangular bounding box',()=>{
 const p=A.run('casa de 120 m2 3 dormitorios 2 baños cocina living');
 assert.equal(p.areaFit.method,'union-room-wall-envelope');
 assert.equal(p.areaFit.target,120);assert(p.areaFit.withinTolerance);
 assert(Math.abs(p.areaFit.estimatedCoveredArea-120)<=6);
});
test('area fit retains rooms and reports unattainable dimensions',()=>{
 const p=A.run('casa de 40 m2 6 dormitorios 2 baños cocina living');
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,6);
 assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,2);
 assert.equal(p.areaFit.withinTolerance,false);assert.match(p.warning,/NO AJUSTA/);
});
test('108 residential briefs preserve counts and at least 80 fit within five percent',()=>{
 let fits=0;
 for(let n=1;n<=6;n++)for(let b=1;b<=2;b++)for(let a of [40,60,90,120,150,200,300,450,600]){
 const p=A.run('casa de '+a+' m2 '+n+' dormitorios '+b+' baños cocina living');
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,n);
 assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,b);
 assert.equal(p.areaFit.withinTolerance,Math.abs(p.areaFit.relativeError)<=.05);
 if(p.areaFit.withinTolerance)fits++;else assert.match(p.warning,/NO AJUSTA/);
 }assert(fits>=80,'area fits: '+fits);
});

test('area refinement is bounded, deterministic and preserves the program',()=>{
 const prompt='casa de 60 m2 3 dormitorios 2 baños cocina living';
 const p=A.run(prompt),q=A.run(prompt);
 assert.deepEqual(p.areaSearch,q.areaSearch);
 assert.deepEqual(p.areaFit,q.areaFit);
 assert(p.areaSearch.attempts>=1&&p.areaSearch.attempts<=20);
 assert(p.areaSearch.selectedScale>=.5&&p.areaSearch.selectedScale<=3.35);
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,3);
 assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,2);
 assert(Math.abs(p.areaFit.relativeError)<=.0556250001);
});
test('oversubscribed residential brief returns explicit non-normative feedback',()=>{
 const p=A.run('casa de 60 m2 6 dormitorios 4 baños cocina living');
 assert.equal(p.areaFit.withinTolerance,false);
 assert.equal(p.areaFit.feedback.kind,'target-too-small-for-proposal');
 assert.equal(p.areaFit.feedback.bedrooms,6);
 assert.equal(p.areaFit.feedback.bathrooms,4);
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,6);
 assert.equal(p.rooms.filter(r=>r.kind==='bathroom').length,4);
 assert(p.areaFit.feedback.suggestedArea>=p.areaFit.estimatedCoveredArea-.01);
 assert.match(p.warning,/No constituye una superficie mínima normativa/);
});
