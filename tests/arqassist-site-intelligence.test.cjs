'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {parcel,findFootprints}=require('../architecture/site-intelligence.js');
const rectangle=[[0,0],[20,0],[20,30],[0,30]];
test('closed and reversed parcel area, no mutation',()=>{const p=[...rectangle,rectangle[0]],before=structuredClone(p);assert.equal(parcel(p).area,600);assert.equal(parcel([...p].reverse()).area,600);assert.deepEqual(p,before)});
test('invalid boundaries rejected',()=>{for(const p of [[[0,0],[10,10],[0,10],[10,0]],[[0,0],[0,0],[1,1]],[[0,0],[5,0],[2,0],[2,5]],[[0,0],[10,0],[NaN,10]]])assert.throws(()=>parcel(p))});
test('150 m2 footprint fits rectangular parcel without rescaling',()=>{const r=findFootprints(rectangle,10,15);assert.equal(r.status,'candidate-found');assert.equal(r.candidates.length,3);for(const c of r.candidates){assert.equal(c.area,150);assert.ok(c.x>0&&c.y>0&&c.x+c.width<20&&c.y+c.depth<30)}});
test('concave notch never crossed even if corner-only test would pass',()=>{const p=[[0,0],[20,0],[20,20],[12,20],[12,7],[8,7],[8,20],[0,20]];const r=findFootprints(p,9,9);assert.equal(r.status,'no-candidate-found');const q=findFootprints(p,5,10);assert.ok(q.candidates.length);for(const c of q.candidates)assert.ok(c.x+c.width<8||c.x>12||c.y+c.depth<7)});
test('narrow parcel can select rotated footprint',()=>{const r=findFootprints([[0,0],[8,0],[8,20],[0,20]],12,6);assert.ok(r.candidates.length);assert.ok(r.candidates.every(c=>c.rotation===90))});
test('oversized footprint reports no sampled candidate, not proven infeasibility',()=>{const r=findFootprints(rectangle,35,40);assert.equal(r.status,'no-candidate-found');assert.equal(r.candidates.length,0);assert.match(r.limitations[0],/not proof/);assert.throws(()=>findFootprints(rectangle,Infinity,5))});

const {findOutlinePlacements,findShapeFootprints}=require('../architecture/site-intelligence.js');
test('five distinct morphological families preserve target area and actual outline area',()=>{
 const results=findShapeFootprints([[0,0],[40,0],[40,40],[0,40]],150,{steps:6});
 assert.deepEqual(results.map(r=>r.family),['rectangle','trapezoid','L','T','U']);
 for(const r of results){assert.ok(r.candidates.length);for(const c of r.candidates){assert.ok(Math.abs(c.area-150)<1e-7);assert.ok(Math.abs(parcel(c.outline).area-150)<1e-7)}}
});
test('custom polygon is translated and rotated without dimensional distortion',()=>{
 const p=[[0,0],[9,0],[12,4],[5,10],[0,5]],original=structuredClone(p);
 const r=findOutlinePlacements(rectangle,p,{steps:6});assert.ok(r.candidates.length);
 const lengths=pts=>pts.map((a,i)=>Math.hypot(a[0]-pts[(i+1)%pts.length][0],a[1]-pts[(i+1)%pts.length][1]));
 for(const c of r.candidates)lengths(c.outline).forEach((v,i)=>assert.ok(Math.abs(v-lengths(p)[i])<1e-7));
 assert.deepEqual(p,original);
});
test('L footprint can fit concave site where same bounding rectangle cannot',()=>{
 const p=[[0,0],[20,0],[20,9],[9,9],[9,20],[0,20]];
 const l=[[0,0],[17,0],[17,6],[6,6],[6,17],[0,17]];
 assert.equal(findFootprints(p,17,17).status,'no-candidate-found');
 const r=findOutlinePlacements(p,l,{steps:8});assert.ok(r.candidates.length);
 for(const c of r.candidates)assert.ok(Math.abs(parcel(c.outline).area-168)<1e-7);
});
test('shape search validates family, area and aspect parameters',()=>{
 for(const opt of [{families:['unknown']},{families:['L','L']},{aspect:0}])assert.throws(()=>findShapeFootprints(rectangle,100,opt));
 assert.throws(()=>findShapeFootprints(rectangle,NaN));
});

test('CAD polyline conversion preserves parcel area in metres, centimetres and millimetres',()=>{
 const {parcelFromCad}=require('../architecture/site-intelligence.js');
 for(const mm of [1000,10,1]){
  const e={type:'polyline',closed:true,pts:rectangle.map(([x,y])=>({x:x*1000/mm,y:y*1000/mm}))},before=structuredClone(e);
  assert.equal(parcelFromCad(e,mm).area,600);assert.deepEqual(e,before);
 }
});
test('CAD adapter refuses open curves, curved segments, nonplanar points and unknown units',()=>{
 const {parcelFromCad}=require('../architecture/site-intelligence.js');
 const e={type:'polyline',closed:true,pts:rectangle.map(([x,y])=>({x,y}))};
 for(const patch of [{closed:false},{type:'line'},{bulges:[0,1,0,0]},{splineFit:true},{pts:[{x:0,y:0,z:1},...e.pts.slice(1)]}])assert.throws(()=>parcelFromCad({...e,...patch},1000));
 assert.throws(()=>parcelFromCad(e,0));
});
