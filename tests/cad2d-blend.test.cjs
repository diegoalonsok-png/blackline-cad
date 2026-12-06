'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../cad-comandos-plus.js'),'utf8');
const a=src.indexOf('function blendCurve('),b=src.indexOf("reg(['BLEND'",a);
assert.ok(a>=0&&b>a);
const blend=new Function(src.slice(a,b)+';return blendCurve')();
const p=(x,y)=>({x,y}),line=(id,a,b)=>({id,type:'line',a,b});
test('BLEND creates sampled tangent curve with exact endpoints without altering source',()=>{
 const a=line(1,p(0,0),p(1,0)),b=line(2,p(3,2),p(3,3)),before=JSON.stringify([a,b]);
 const pts=blend(a,p(1,0),b,p(3,2));
 assert.equal(pts.length,49);assert.deepEqual(pts[0],p(1,0));assert.deepEqual(pts.at(-1),p(3,2));
 assert.ok(pts[1].x>1&&Math.abs(pts[1].y)/(pts[1].x-1)<.03);
 assert.ok(pts.at(-2).y<2&&Math.abs(pts.at(-2).x-3)/(2-pts.at(-2).y)<.03);
 assert.equal(JSON.stringify([a,b]),before);
});
test('BLEND selects nearest endpoint of straight open polylines',()=>{
 const a={id:1,type:'polyline',pts:[p(0,0),p(1,0),p(2,0)]},b=line(2,p(0,2),p(1,2));
 const pts=blend(a,p(0,0),b,p(1,2));assert.deepEqual(pts[0],p(0,0));assert.deepEqual(pts.at(-1),p(1,2));
 assert.ok(pts[1].x<0);
});
test('BLEND rejects identical entities, coincident endpoints and unsupported geometry',()=>{
 const a=line(1,p(0,0),p(1,0)),b=line(2,p(1,0),p(2,0));
 assert.throws(()=>blend(a,p(1,0),a,p(0,0)),/diferentes/);
 assert.throws(()=>blend(a,p(1,0),b,p(1,0)),/coinciden/);
 assert.throws(()=>blend({...a,wall2d:{}},p(1,0),b,p(2,0)),/rectas/);
 assert.throws(()=>blend({type:'polyline',closed:true,pts:[p(0,0),p(2,0),p(2,2)]},p(0,0),b,p(2,0)),/rectas/);
});

test('SKETCH filters duplicate vertices and rejects invalid or oversized strokes',()=>{const a=src.indexOf('function sketchStroke('),b=src.indexOf("reg(['SKETCH'",a);assert.ok(a>=0&&b>a);const stroke=new Function(src.slice(a,b)+';return sketchStroke')();assert.deepEqual(stroke([p(0,0),p(0,0),p(2,3)]),[p(0,0),p(2,3)]);assert.equal(stroke([p(0,0),p(0,0)]),null);assert.equal(stroke([p(0,0),p(NaN,1)]),null);assert.equal(stroke(Array.from({length:4097},(_,i)=>p(i,0))),null);});
