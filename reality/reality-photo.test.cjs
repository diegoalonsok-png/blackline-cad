/* Fotogrametría: orientación con verdad conocida, corte, nivelación, limpieza y rectificación. */
'use strict';
const assert=require('node:assert/strict');require('./reality-core.js');require('./photo-sfm.js');require('./reality-pro.js');
const S=globalThis.BlacklineSfM,P=globalThis.BlacklineRealityPro,C=globalThis.BlacklineRealityCore;let seed=5;const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296,r=()=>rnd()*2-1;
/* 6 cámaras, 400 puntos, 5 % de coincidencias falsas, focal inicial 8 % errada. */
const W=1200,H=900,f=1000,X=Array.from({length:400},()=>[r()*3,r()*2,r()*1.2]),cams=Array.from({length:6},(_,i)=>{const a=(i-2.5)*.16,R=S.expm([0,a,0]);return{R,t:[0,0,9]}});
const feats=cams.map(c=>{const pts=X.map(x=>{const y=S.add(S.mv(c.R,x),c.t);return[f*y[0]/y[2]+(W-1)/2+r()*.3,f*y[1]/y[2]+(H-1)/2+r()*.3,2]});return{pts,n:pts.length,desc:new Uint8Array(0)}}),cand=[],matches=[];
for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){cand.push([i,j]);matches.push(X.map((_,k)=>rnd()<.05?[k,Math.floor(rnd()*400)]:[k,k]))}
const rec=S.reconstruct(cams.map(()=>({w:W,h:H})),f*1.08,{feats,cand,matches});assert.equal(rec.registered,6);assert.ok(rec.rms<.6,'rms '+rec.rms);assert.ok(Math.abs(rec.intr.f-f)<f*.03,'focal '+rec.intr.f);assert.ok(rec.tracks.length>300);
for(let i=1;i<6;i++){const d=S.mm(S.tr(S.mm(cams[i].R,S.tr(cams[0].R))),S.mm(rec.cams[i].R,S.tr(rec.cams[0].R)));assert.ok(Math.acos(Math.min(1,(d[0]+d[4]+d[8]-1)/2))<.01,'giro '+i)}
/* corte: habitación de 4 × 3 m */const room=[];for(let i=0;i<9000;i++){const t=rnd()*14,z=rnd()*2.6,n=r()*.005;room.push(t<4?[t,n,z]:t<7?[4+n,t-4,z]:t<11?[t-7,3+n,z]:[n,t-11,z])}
const seg=P.lines2D(P.slice(room,'Z',1.2,.6));assert.equal(seg.length,4);const L=seg.map(l=>Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1])).sort((a,b)=>a-b);assert.ok(Math.abs(L[0]-3)<.12&&Math.abs(L[3]-4)<.12,L.join());
assert.match(P.dxf(seg,'m'),/LINE[\s\S]*EOF/);assert.throws(()=>P.dxf(seg,''));
const tilt=S.expm([.3,-.2,.1]),flat=[[0,0,0],[2,0,0],[0,2,0],[1,1,0]].map(q=>S.mv(tilt,q));for(const q of P.level(flat,flat.slice(0,3)))assert.ok(Math.abs(q[2])<1e-9);assert.throws(()=>P.level(flat,[[0,0,0],[1,0,0],[2,0,0]]));
assert.equal(P.clean(room.concat([[40,40,40]])).some(q=>q[0]===40),false);
const Hm=P.homography([[10,12],[90,20],[85,80],[5,70]],[[0,0],[4,0],[4,3],[0,3]]),q=P.apply(Hm,85,80);assert.ok(Math.hypot(q[0]-4,q[1]-3)<1e-9);
console.log('Fotogrametría: pruebas correctas (rms '+rec.rms.toFixed(3)+' px, focal '+rec.intr.f.toFixed(0)+'/1000)');
