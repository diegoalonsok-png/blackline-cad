'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const part=(name,next)=>src.slice(src.indexOf('function '+name+'('),src.indexOf('function '+next+'('));
const ref=new Function(part('segmentsFromEntities','dxfToUnderlay')+part('cad3dReferenceFromCAD2D','buildBimFromOpenCAD2D')+';return cad3dReferenceFromCAD2D')();
test('2D reference keeps native world coordinates, units, elevation and hidden layers',()=>{
 for(const [unit,k] of [['m',1],['cm',100],['mm',1000]]){
 const data={unit,layers:[{id:'a'},{id:'hidden',visible:false},{id:'frozen',frozen:true}],entities:[{type:'line',layer:'a',a:{x:2*k,y:-3*k},b:{x:5*k,y:4*k}},{type:'line',layer:'hidden',a:{x:0,y:0},b:{x:1,y:1}},{type:'line',layer:'frozen',a:{x:0,y:0},b:{x:1,y:1}}]};
 const before=JSON.stringify(data),plan=ref(data,4.2);
 assert.deepEqual(plan.segments,[[2,-3,5,4]]);assert.equal(plan.elevation,4.2);assert.equal(JSON.stringify(data),before);
 }
 assert.throws(()=>ref({unit:'invalid'},0),/Unknown/);
 assert.throws(()=>ref({unit:'m',layers:[],entities:[]},0),/No visible/);
});
test('BIM conversion and its planar reference are committed within one history operation',()=>{
 const body=part('buildBimFromOpenCAD2D','useOpenCAD2D');
 assert.match(body,/cad3dReferenceFromCAD2D\(bridge.snapshot\(\),values\[1\]\)/);
 assert.match(body,/cad3dHistoryStart\(\)[\s\S]*underlay=plan;drawUnderlay\(\)[\s\S]*cad3dHistoryCapture\(\)/);
 assert.match(part('drawUnderlay','fitUnderlay'),/underlay.elevation\+\.006/);
});

test('reference elevation is persisted and used for view bounds and fallback',()=>{
 assert.match(src,/segments:valid,elevation:Number.isFinite\(data.underlay.elevation\)/);
 assert.match(src,/add\(p\[0\],p\[1\],planZ\)/);
 assert.match(src,/projection\(p\[0\],p\[1\],z\)/);
});
