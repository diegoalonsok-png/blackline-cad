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
