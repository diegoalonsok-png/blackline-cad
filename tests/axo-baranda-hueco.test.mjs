import test from 'node:test';import assert from 'node:assert/strict';
import {build} from '../axo/model.mjs';import {fresh} from '../axo/pieces.mjs';
const slab=()=>fresh('slab',{x:0,y:0,z:2.7,p:{w:10,d:10,h:.2}}),stair=(o={},p={})=>fresh('ustair',{x:0,y:0,z:0,...o,p:{h:2.9,w:1.1,d:.28,r:.162,gap:.2,rail:'wires',...p}});
const make=extra=>build({type:'blank',extra}),tops=m=>m.parts.filter(p=>p.vg!=null&&p.t==='bar'&&Math.abs(p.a[2]-p.vg-1)<.01&&Math.abs(p.b[2]-p.vg-1)<.01&&Math.hypot(p.a[0]-p.b[0],p.a[1]-p.b[1])>.1),len=m=>tops(m).reduce((n,p)=>n+Math.hypot(p.a[0]-p.b[0],p.a[1]-p.b[1]),0);
test('El borde del hueco lleva baranda de 1 m en la planta de llegada y la llegada queda libre',()=>{
 const m=make([slab(),stair()]);assert.equal(m.stairOpenings.length,1);assert.ok(tops(m).length>=3);assert.ok(tops(m).every(p=>Math.abs(p.a[2]-3.9)<.01));
 const pts=m.stairOpenings[0].polygons.flat(),x=pts.map(p=>p[0]),y=pts.map(p=>p[1]),w=Math.max(...x)-Math.min(...x),d=Math.max(...y)-Math.min(...y),per=2*(w+d);
 assert.ok(len(m)<per-.9,'queda el paso');assert.ok(len(m)>per-2.2,'rodea el resto');
});
test('Girar la escalera gira la baranda; sin escalera, sin losa o sin baranda no aparece',()=>{
 const a=len(make([slab(),stair()]));for(const r of [30,90,180])assert.ok(Math.abs(len(make([slab(),stair({r})]))-a)<.12,'giro '+r);
 assert.equal(tops(make([slab()])).length,0);assert.equal(tops(make([stair()])).length,0);assert.equal(tops(make([slab(),stair({}, {rail:'none'})])).length,0);
});
test('Donde ya hay un muro o una baranda en el borde no se repite',()=>{
 const m=make([slab(),stair()]),E=tops(m).sort((p,q)=>Math.hypot(q.a[0]-q.b[0],q.a[1]-q.b[1])-Math.hypot(p.a[0]-p.b[0],p.a[1]-p.b[1]))[0],at={x:(E.a[0]+E.b[0])/2,y:(E.a[1]+E.b[1])/2,z:2.9,r:Math.atan2(E.b[1]-E.a[1],E.b[0]-E.a[0])*180/Math.PI},L=Math.hypot(E.a[0]-E.b[0],E.a[1]-E.b[1]);
 for(const e of [fresh('wall',{...at,p:{w:L+.2,h:2.7,t:.12}}),fresh('railing',{...at,p:{w:L+.1,h:1,rail:'wires'}})])assert.ok(len(make([slab(),stair(),e]))<len(m)-L*.8,e.o);
});
test('Corte de través: se leen los dos tramos, el que baja con línea fina, y la losa cortada no llega al piso',async()=>{
 const {crossFlights,crossInk,crossTrim}=await import('../axo/barandas-corte.mjs'),m=make([stair()]),T=m.parts.filter(p=>p.k==='stair'&&p.t==='box'&&!p.sup),y=T.map(p=>p.y),mid=(Math.min(...y)+Math.max(...y))/2;
 for(const dir of [1,-1])for(const off of [-.7,0,.5]){const o={px:q=>q[0]*10,pz:z=>-z*10,far:q=>q[1]*dir,cutAt:(mid+off)*dir,u:10},X=crossFlights(m.parts,o);assert.equal(X.length,1);
  const F=X[0].flights;assert.equal(F.length,2);const low=F.filter(f=>f.back.length);if(!off)assert.ok(low.length,'un tramo baja detrás');
  assert.ok(F.every(f=>f.cut==null||f.cut-f.under<.35));assert.ok(X[0].rails.length>1);
  const s=[[[F[0].a,0],[F[0].b,0],[F[0].b,-10*(F[0].cut??1)],[F[0].a,-10*(F[0].cut??1)]]];crossTrim(X,s,o);if(F[0].cut!=null)assert.ok(Math.max(...s[0].map(q=>q[1]))<=-10*F[0].under+1e-6);
  assert.doesNotMatch(crossInk(X,o),/NaN|Infinity|undefined/)}
 assert.deepEqual(crossFlights(m.parts,{px:q=>q[1]*10,far:q=>q[0],cutAt:.6,u:10}),[]);
});
test('El ojo entre tramos es vacío: no queda losa adentro, chico o grande',()=>{
 for(const gap of [.2,.8]){const m=make([slab(),stair({}, {gap})]),over=m.parts.filter(p=>p.k==='slab'&&p.t==='box'&&Math.abs(p.x)<p.w/2&&Math.abs(p.y-.0)<p.d/2);assert.equal(over.length,0);assert.ok(len(m)>3)}
});
