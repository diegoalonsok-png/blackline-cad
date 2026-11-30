'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad3d-lab.js','utf8'),A=require('../architecture/blackline-engine.js');
const part=(name,next)=>src.slice(src.indexOf('function '+name+'('),src.indexOf('function '+next+'('));
const lib=src.slice(src.indexOf('var CAD3D_COMPONENTS='),src.indexOf('function cad3dDetailedPartGeometry('));
const components=new Function('const window={};'+lib+';return CAD3D_COMPONENTS')();
const interior=new Function(part('cad3dBimInteriorSpec','cad3dBimSlabTiles')+part('cad3dBimSlabTiles','cad3dPlanBimFrom2D')+';return cad3dBimInteriorSpec')();
const build=new Function('CAD3D_COMPONENTS',part('cad3DOpeningDefaults','cad3DOpeningConfig')+part('openingFitsCADHost','placeOpening')+part('cad3dBimLevelValue','cad3dAssignBimLevel')+part('cad3dBimWallLayers','cad3dBimWallQuantities')+part('cad3dBimInteriorSpec','cad3dPlanBimFrom2D')+part('cad3dPlanBimFrom2D','buildBimFromOpenCAD2D')+';return cad3dPlanBimFrom2D')(components);
test('furniture conversion preserves insertion, rotation, extent and unit scale',()=>{
 const def={arq:{id:'san-bidet',unit:'mm',w:.38,d:.58,ext:{x0:0,y0:0,x1:.38,y1:.58}}},e={p:{x:2000,y:3000},rotation:90,scale:1,arqRole:'bidet'};
 const r=interior(e,def,'mm',.001,4,components);
 assert.equal(r.blockId,'bim-bidet');assert.equal(r.w,.38);assert.equal(r.d,.58);assert.ok(Math.abs(r.x-1.71)<1e-9);assert.ok(Math.abs(r.y-3.19)<1e-9);assert.equal(r.z,4);assert.equal(r.rot,90);assert.equal(interior(e,def,'cm',.01,4,components),null);assert.equal(interior({...e,scaleX:-1},def,'mm',.001,4,components),null);
});
test('twelve housing briefs have independently mapped interior components',()=>{
 let converted=0,total=0;
 for(const n of [1,2,3,4])for(const a of [100,150,220]){
 const p=A.run('casa de '+a+' m2 '+n+' dormitorios 2 baños cocina living lavadero oficina');
 for(const b of p.blocks){total++;const [w,d]=b.nominalSize,e={p:{x:b.point[0],y:b.point[1]},rotation:b.rotation,arqRole:b.role},def={arq:{id:b.catalogId,w,d,unit:'m'}},r=interior(e,def,'m',1,0,components);if(r){converted++;assert.equal(r.type,'block3d');assert.ok(components[r.blockId]);assert.equal(r.w,w);assert.equal(r.d,d);}}
 }assert.equal(converted,total);assert.ok(total>150);
});
test('actual converter appends independent interior records and counts unknown blocks without changing 2D',()=>{
 const wall=face=>({id:face+1,type:'line',layer:'0',wall2d:{group:'w',face,guideA:{x:0,y:0},guideB:{x:5,y:0},thickness:.2}});
 const data={unit:'m',layers:[{id:'0'}],entities:[wall(0),wall(1),{id:3,type:'blockRef',layer:'0',blockName:'wc',p:{x:1,y:1},arqRole:'toilet'},{id:4,type:'blockRef',layer:'0',blockName:'unknown',p:{x:1,y:2}}],blocks:{wc:{arq:{id:'san-wc',unit:'m',w:.4,d:.7}}}};
 const before=JSON.stringify(data),r=build(data);assert.equal(r.stats.interiors,1);assert.equal(r.stats.ignoredBlocks,1);assert.equal(r.records[1].type,'block3d');assert.equal(JSON.stringify(data),before);
});
