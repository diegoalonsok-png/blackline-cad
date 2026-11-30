'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),B=require('../cad-bim.js');
const wall=(id,face,layers,unit=1000)=>({id,type:'line',wall2d:{group:'A',face,guideA:{x:0,y:0},guideB:{x:5000/unit,y:0},thickness:200/unit},bim:{class:'Wall',heightM:3,level:'PB',material:'Masonry',wallLayers:layers}});
const layers=B.parseWallLayers('Brick:0.15; Plaster:0.025; Plaster:0.025');
test('explicit wall layers reconcile to gross volume in metre, cm and mm drawings',()=>{
 for(const u of [1,10,1000]){const rows=B.inventory({entities:[wall(1,0,layers,u),wall(2,1,layers,u)]},u),m=B.scheduleMaterials(rows);
 assert.equal(rows.length,1);assert.equal(rows[0].wallLayerStatus,'matched');assert.equal(m.length,2);assert.ok(Math.abs(m.reduce((n,r)=>n+r.quantity,0)-3)<1e-9);assert.ok(Math.abs(m.find(r=>r.material==='Brick').quantity-2.25)<1e-9);assert.ok(Math.abs(m.find(r=>r.material==='Plaster').quantity-.75)<1e-9);}
});
test('mismatch, conflicting faces and invalid layers do not produce claimed material quantities',()=>{
 for(const pair of [[layers.slice(0,1),layers.slice(0,1)],[layers,layers.slice(0,1)],[[{material:'Brick',thicknessM:-1}],[{material:'Brick',thicknessM:-1}]]]){
 const rows=B.inventory({entities:[wall(1,0,pair[0]),wall(2,1,pair[1])]},1000);assert.ok(B.audit(rows)[0].issues.some(x=>x.startsWith('wall-layers-')));assert.equal(B.scheduleMaterials(rows)[0].quantity,null);}
});
test('untagged or incomplete wall assemblies do not silently invent layers',()=>{
 const complete=B.inventory({entities:[wall(1,0,[]),wall(2,1,[])]},1000);assert.equal(B.scheduleMaterials(complete)[0].quantity,3);
 const incomplete=B.inventory({entities:[wall(1,0,layers)]},1000);assert.ok(B.scheduleMaterials(incomplete).every(r=>r.quantity===null));
});
test('layer metadata patch preserves original fields and rejects non-wall selection',()=>{
 const s={entities:[wall(1,0,[]),wall(2,1,[])],selected:[1]};const before=JSON.stringify(s);
 const p=B.preparePatch(s,{wallLayers:'Brick:0,15; Plaster:0,05'},()=>false);assert.equal(p[0].values[0].heightM,3);assert.equal(p[0].values[1].wallLayers.length,2);assert.equal(JSON.stringify(s),before);
 assert.throws(()=>B.preparePatch({entities:[{id:3,type:'rect',bim:{class:'Space'}}],selected:[3]},{wallLayers:'Brick:.2'},()=>false));assert.throws(()=>B.parseWallLayers('Brick:-.2'));assert.throws(()=>B.parseWallLayers('no thickness'));
});
test('material schedule separates gross/net volume and unit counts; spaces excluded',()=>{
 const base={level:'PB',material:'Concrete',class:'Slab',entityIds:[1]};
 const rows=[{...base,quality:'planar-area',grossVolumeM3:5},{...base,quality:'net-perforated-footprint',netVolumeM3:4},{...base,quality:'unmeasured-footprint'},{...base,class:'Door'},{...base,class:'Space'}];const m=B.scheduleMaterials(rows);
 assert.equal(m.length,3);assert.equal(m.find(r=>r.basis==='gross-prismatic-volume').quantity,5);assert.equal(m.find(r=>r.basis==='gross-prismatic-volume').unmeasured,1);assert.equal(m.find(r=>r.basis==='net-prismatic-volume').quantity,4);assert.equal(m.find(r=>r.unit==='ea').quantity,1);
});
