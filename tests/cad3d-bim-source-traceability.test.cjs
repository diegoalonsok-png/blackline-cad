'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const part=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('));
const build=new Function(part('cad3DOpeningDefaults','cad3DOpeningConfig')+part('openingFitsCADHost','placeOpening')+part('cad3dBimLevelValue','cad3dAssignBimLevel')+part('cad3dBimWallLayers','cad3dBimWallQuantities')+part('cad3dBimInteriorSpec','cad3dBimSlabTiles')+part('cad3dBimSlabTiles','cad3dPlanBimFrom2D')+part('cad3dPlanBimFrom2D','buildBimFromOpenCAD2D')+';return cad3dPlanBimFrom2D')();
const wall=face=>({id:face+1,type:'line',layer:'0',wall2d:{group:'g',face,guideA:{x:0,y:0},guideB:{x:5,y:0},thickness:.2},autoOpeningRef:3});
const data={unit:'m',layers:[{id:'0'}],entities:[wall(0),wall(1),{id:3,type:'blockRef',layer:'0',blockName:'door',p:{x:2,y:0},rotation:0},{id:4,type:'rect',layer:'0',a:{x:0,y:0},b:{x:5,y:4},bim:{class:'Slab'}},{id:5,type:'rect',layer:'0',a:{x:0,y:0},b:{x:.4,y:.4},bim:{class:'Column'}}],blocks:{door:{parametric:{kind:'swing-door',defaults:{width:1}}}}};
test('Native conversion retains source wall, hosted opening, slab and column identifiers',()=>{
 const before=JSON.stringify(data),p=build(data),[w,s,c]=p.records;
 assert.deepEqual(JSON.parse(w.bimSource2D),['wall','','g']);
 assert.deepEqual(JSON.parse(w.openings[0].bimSource2D),['opening',3]);
 assert.deepEqual(JSON.parse(s.bimSource2D),['entity',4]);
 assert.deepEqual(JSON.parse(c.bimSource2D),['entity',5]);
 assert.equal(JSON.stringify(data),before);
});
test('Repeated conversion preserves source references when height changes or entities reorder',()=>{
 const p=build(data),q=build({...data,entities:[...data.entities].reverse()},{height:3});
 const refs=r=>r.records.map(x=>x.bimSource2D).sort();
 assert.deepEqual(refs(p),refs(q));assert.equal(q.records.find(x=>x.type==='wall').h,3);
});
test('Orthogonal slab pieces retain their common profile identity and unique piece numbers',()=>{
 const poly={id:11,type:'polyline',closed:true,layer:'0',pts:[[0,0],[10,0],[10,4],[4,4],[4,10],[0,10]].map(([x,y])=>({x,y})),bim:{class:'Slab'}};
 const p=build({...data,entities:[poly]});
 assert.equal(p.records.length,2);
 assert.deepEqual(p.records.map(r=>JSON.parse(r.bimSource2D)),[['slab-piece',11,0],['slab-piece',11,1]]);
});
test('Native save/load, inventories and duplicate operations preserve source provenance semantics',()=>{
 assert.match(src,/o\.bimSource2D=r\.bimSource2D/);
 assert.match(src,/op\.bimSource2D=v\.bimSource2D/);
 assert.match(src,/source2D:r\.bimSource2D/);
 assert.match(src,/source2D:o\.bimSource2D/);
 assert.match(src,/delete dest\.bimSource2D/);
 assert.match(src,/delete copy\.bimSource2D/);
 assert.doesNotThrow(()=>new Function(src));
});
