import test from 'node:test';import assert from 'node:assert/strict';import O from '../cad-overhead.js';import {solids,faces} from '../axo/model.mjs';import {overheadOf,toDXF} from '../axo/plan.mjs';
const long=l=>l.reduce((s,[a,b])=>s+Math.hypot(b[0]-a[0],b[1]-a[1]),0),R=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
test('the outline of touching, overlapping and repeated slabs is one closed line',()=>{
 for(const l of [[R(0,0,4,3)],[R(0,0,4,3),R(0,0,4,3)],[R(0,0,2,3),R(2,0,4,3)],[R(0,0,3,3),R(1,0,4,3)],[[[0,0],[4,0],[4,3]],[[0,0],[4,3],[0,3]]]]){const o=O.outline(l);assert.equal(o.length,4);assert.ok(Math.abs(long(o)-14)<1e-6)}
 assert.ok(Math.abs(long(O.outline([R(0,0,4,1),R(0,3,4,4),R(0,0,1,4),R(3,0,4,4)]))-(16+8))<1e-6,'a hole in the slab is drawn');
});
test('what a cut wall already draws is not repeated, and only the roof right above counts',()=>{
 const o=O.outline([R(-1,0,5,3)],[R(0,-.1,4,.1)]);assert.ok(Math.abs(long(o)-(18-4))<.1);
 assert.equal(O.above([{z:0,polys:[1]},{z:2.7,polys:[1]},{z:3.1,polys:[1]},{z:5.6,polys:[1]}],1.2).length,2);
});
test('Axo: the plan DXF carries the eaves on their own dashed layer',()=>{
 const wall=(x,y,len,rot)=>({t:'wall',x,y,z:0,len,th:.2,h:2.7,rot,openings:[],k:'wall'}),model={parts:[wall(0,-2,6,0),wall(0,2,6,0),wall(-3,0,4,90),wall(3,0,4,90),{t:'box',k:'roof',x:0,y:0,z:2.7,w:7.2,d:5.2,h:.3}]};
 const l=overheadOf(model,1.2,{solids,faces});assert.equal(l.length,4);assert.ok(Math.abs(long(l)-24.8)<1e-6);
 const x=toDXF(model,'plan',{layerOf:p=>p.k,solids,faces,names:{overhead:'Roof projection'}});assert.match(x,/ROOF_PROJECTION\s+70\s+0\s+62\s+\d+\s+6\s+DASHED/);assert.match(x,/LTYPE\s+2\s+DASHED/);
});
