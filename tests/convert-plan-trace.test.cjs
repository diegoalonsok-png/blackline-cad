'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),T=require('../convert/plan-trace.js');
require('../cad-dxf-parser.js');
function image(w,h){const a=new Uint8Array(w*h*4).fill(255);return {a,rect(x,y,ww,hh){for(let j=y;j<y+hh;j++)for(let i=x;i<x+ww;i++){const k=(j*w+i)*4;a[k]=a[k+1]=a[k+2]=0}}}}
test('orthogonal ink boundaries, diagonal, opening, calibrated CAD units',()=>{
 const {a,rect}=image(120,100);rect(10,10,90,4);rect(10,14,4,75);rect(96,14,4,75);rect(14,85,31,4);rect(60,85,36,4);
 for(let i=0;i<25;i++)rect(30+i,30+i,2,2);
 const r=T.trace(a,120,100),k=T.scale([10,10],[100,10],9),d=CAD2DDxfParser.parse(T.dxf(r.paths,k,100));
 assert.equal(k,.1);assert.equal(d.unitCode,6);assert.ok(d.entities.every(e=>e.type==='polyline'&&e.closed));
 const all=d.entities.flatMap(e=>e.pts),xs=all.map(p=>p.x);assert.equal(Math.min(...xs),1);assert.equal(Math.max(...xs),10);
 assert.ok(d.entities.some(e=>e.pts.some((p,i)=>i&&Math.abs(p.x-e.pts[i-1].x)>.5&&Math.abs(p.y-e.pts[i-1].y)>.5)),'diagonal retained');
 for(const e of d.entities)for(let i=0;i<e.pts.length;i++){const p=e.pts[i],q=e.pts[(i+1)%e.pts.length];assert.ok(!(p.y<1.55&&q.y<1.55&&Math.min(p.x,q.x)<4.55&&Math.max(p.x,q.x)>5.95),'gap not bridged')}
});
test('closed wall hole is preserved as separate ring',()=>{const {a,rect}=image(60,60);rect(5,5,50,5);rect(5,50,50,5);rect(5,10,5,40);rect(50,10,5,40);const r=T.trace(a,60,60);assert.equal(r.paths.length,2);assert.deepEqual(r.paths.map(p=>p.length),[4,4])});
test('blank, unsupported dimensions, bad threshold, and missing scale rejected',()=>{const {a}=image(20,20);assert.throws(()=>T.trace(a,20,20),/ink/);assert.throws(()=>T.trace(a,20,21),/size/);assert.throws(()=>T.trace(a,20,20,{threshold:999}),/settings/);assert.throws(()=>T.scale([0,0],[0,0],1),/scale/);assert.throws(()=>T.scale([0,0],[20,20],0),/scale/)});
test('explicit dark-background invert and optional speck filter',()=>{const {a,rect}=image(30,30);rect(3,3,15,4);rect(20,20,1,1);for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)a[i+j]=255-a[i+j];const r=T.trace(a,30,30,{invert:true,minArea:2});assert.equal(r.paths.length,1);assert.equal(r.discarded,1)});
