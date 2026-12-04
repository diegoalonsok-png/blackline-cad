'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),B=require('../cad-bim.js');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const part=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('));
const build=new Function(part('cad3DOpeningDefaults','cad3DOpeningConfig')+part('openingFitsCADHost','placeOpening')+part('cad3dBimLevelValue','cad3dAssignBimLevel')+part('cad3dBimWallLayers','cad3dBimWallQuantities')+part('cad3dBimInteriorSpec','cad3dBimSlabTiles')+part('cad3dBimSlabTiles','cad3dPlanBimFrom2D')+part('cad3dPlanBimFrom2D','buildBimFromOpenCAD2D')+';return cad3dPlanBimFrom2D')();
const beam=(k=1,depth=.45)=>({id:7,type:'rect',layer:'0',a:{x:0,y:0},b:{x:4*k,y:.25*k},bim:{class:'Beam',heightM:depth,material:'Concrete',level:'PB'}});
const data=e=>({unit:'m',layers:[{id:'0'}],entities:[e]});
test('Beam quantities and conversion agree in m, cm and mm',()=>{
 for(const [unit,k] of [['m',1],['cm',100],['mm',1000]]){
  const e=beam(k),d={...data(e),unit},before=JSON.stringify(d),p=build(d,{height:3,elevation:2}),r=p.records[0],q=B.inventory(d,1000/k)[0];
  assert.equal(p.stats.beams,1);assert.equal(r.bimClass,'Beam');assert.equal(r.w,4);assert.equal(r.d,.25);assert.equal(r.h,.45);assert.equal(r.z,4.55);
  assert.ok(Math.abs(r.w*r.d*r.h-q.grossVolumeM3)<1e-9);
  assert.equal(B.scheduleMaterials([q])[0].quantity,.45);assert.equal(JSON.stringify(d),before);
 }
});
test('Missing beam depth is not invented; impossible depth is rejected',()=>{
 const e=beam(1,null),q=B.inventory(data(e),1000)[0];assert.equal(q.grossVolumeM3,null);assert.equal(B.scheduleMaterials([q])[0].unmeasured,1);
 assert.throws(()=>build(data(e)),/No native BIM/);
 assert.throws(()=>build(data(beam(1,4)),{height:3}),/Beam depth exceeds/);
 assert.throws(()=>build(data(beam(1,-.5))),/Invalid tagged profile/);
});
test('Mixed model reports omitted beam without altering source geometry',()=>{
 const d=data(beam(1,null));d.entities.push({id:8,type:'rect',layer:'0',a:{x:0,y:0},b:{x:.4,y:.4},bim:{class:'Column',level:'PB'}});
 const p=build(d);assert.equal(p.stats.beams,0);assert.equal(p.stats.columns,1);assert.match(p.issues[0],/Beam depth missing/);
});
