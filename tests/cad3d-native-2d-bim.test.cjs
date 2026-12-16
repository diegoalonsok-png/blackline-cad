'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const part=(name,next)=>src.slice(src.indexOf('function '+name+'('),src.indexOf('function '+next+'('));
const build=new Function(part('cad3DOpeningDefaults','cad3DOpeningConfig')+part('openingFitsCADHost','placeOpening')+part('cad3dBimLevelValue','cad3dAssignBimLevel')+part('cad3dBimWallLayers','cad3dBimWallQuantities')+part('cad3dBimInteriorSpec','cad3dBimSlabTiles')+part('cad3dBimSlabTiles','cad3dPlanBimFrom2D')+part('cad3dPlanBimFrom2D','buildBimFromOpenCAD2D')+';return cad3dPlanBimFrom2D')();
const A=require('../architecture/blackline-engine.js');
function native(plan,unit='m'){
 const k={m:1,cm:100,mm:1000}[unit],entities=[],blocks={},pt=p=>({x:p[0]*k,y:p[1]*k});let serial=1;
 for(const w of plan.walls){const L=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]),at=t=>[w.a[0]+(w.b[0]-w.a[0])*t/L,w.a[1]+(w.b[1]-w.a[1])*t/L],ops=plan.openings.filter(o=>o.host===w.id).sort((a,b)=>a.offset-b.offset),cuts=[0,...ops.slice(0,-1).map((o,i)=>(o.offset+o.width/2+ops[i+1].offset-ops[i+1].width/2)/2),L];
 for(let i=0;i<cuts.length-1;i++){const group=w.id+'-'+i,op=ops[i],id=serial++,meta={group,guideA:pt(at(cuts[i])),guideB:pt(at(cuts[i+1])),thickness:w.thickness*k,justify:'center'};
 for(const face of [0,1])for(const fragment of op?[0,1]:[0])entities.push({id:serial++,type:'line',layer:'0',wall2d:{...meta,face},...(op?{autoOpeningRef:id}:{})});
 if(op){blocks[group]={parametric:{kind:op.kind,defaults:{width:op.width*k}}};entities.push({id,type:'blockRef',layer:'0',blockName:group,p:pt(at(op.offset-op.width/2)),rotation:Math.atan2(w.b[1]-w.a[1],w.b[0]-w.a[0])*180/Math.PI,scale:1});}
 }}
 return {unit,layers:[{id:'0',visible:true}],entities,blocks};
}
test('three CAD units preserve walls, hosted door/window width, geometry and 2D data',()=>{
 for(const unit of ['m','cm','mm']){const p=A.run('casa de 120 m2 3 dormitorios 2 baños cocina living'),data=native(p,unit),before=JSON.stringify(data),r=build(data);assert.equal(r.stats.openings,p.openings.length);assert.equal(r.records.length,p.walls.length+p.walls.reduce((n,w)=>n+Math.max(0,p.openings.filter(o=>o.host===w.id).length-1),0));assert.equal(JSON.stringify(data),before);assert.equal(r.records.flatMap(x=>x.openings).filter(o=>o.kind==='door').length,p.openings.filter(o=>o.kind.includes('door')).length);assert(r.records.every(w=>w.type==='wall'&&w.h===2.8));}
});
test('12 residential programs convert to real editable walls and openings',()=>{
 for(const n of [1,2,3,4])for(const a of [100,150,220]){const p=A.run('casa de '+a+' m2 '+n+' dormitorios 2 baños cocina living'),r=build(native(p));assert.equal(r.stats.openings,p.openings.length);assert(r.records.every(w=>w.openings.every(o=>Math.abs(o.offset)+o.w/2<=w.w/2+1e-6)));}
});
test('left justification, BIM wall layers, explicit heights and rectangular slab/column',()=>{
 const wall=(id,face)=>({id,type:'line',layer:'0',wall2d:{group:'g',face,guideA:{x:0,y:0},guideB:{x:5,y:0},thickness:.2,justify:'left'},bim:{class:'Wall',heightM:3,level:'PB',wallLayers:[{material:'Brick',thicknessM:.2}]}});
 const data={unit:'m',layers:[{id:'0'}],entities:[wall(1,0),wall(2,1),{id:3,type:'rect',layer:'0',a:{x:0,y:0},b:{x:5,y:4},bim:{class:'Slab',level:'PB',heightM:.2}},{id:4,type:'rect',layer:'0',a:{x:0,y:0},b:{x:.4,y:.4},bim:{class:'Column',level:'PB',heightM:3}}]};
 const r=build(data,{elevation:4});assert.equal(r.records[0].y,.1);assert.equal(r.records[0].h,3);assert.equal(r.records[0].bimWallLayers[0].thickness,.2);assert.equal(r.records[1].z,3.8);assert.equal(r.records[2].bimClass,'Column');assert.equal(r.records[2].z,4);
});
test('refuse unresolved openings, missing faces and raw line plans without mutation',()=>{
 const p=A.run('casa de 120 m2 3 dormitorios 2 baños cocina living'),d=native(p);
 assert.throws(()=>build({...d,entities:d.entities.filter(e=>e.type!=='blockRef')}),/Unresolved native opening/);
 assert.throws(()=>build({...d,entities:d.entities.filter(e=>e.wall2d?.face!==1)}),/Incomplete/);
 assert.throws(()=>build({unit:'m',layers:[{id:'0'}],entities:[{id:1,type:'line',layer:'0',a:{x:0,y:0},b:{x:5,y:0}}]}),/No native BIM/);
});
test('native command keeps underlay option and adds undoable 3D conversion',()=>{
 assert.match(src,/tool\('plan','Use CAD2D plan'/);assert.match(src,/tool\('bimfrom2d','Build BIM from CAD2D'/);assert.match(src,/else if\(a==='bimfrom2d'\)buildBimFromOpenCAD2D\(\)/);
 const body=part('buildBimFromOpenCAD2D','useOpenCAD2D');assert.match(body,/cad3dHistoryStart\(\)/);assert.match(body,/cad3dHistoryCapture\(\)/);assert.doesNotMatch(body,/core\.state\.entities\s*=/);
});

test('automatic conversion uses actual layer names, not opaque layer IDs',()=>{
 const line=(id,layer,y)=>({id,layer,type:'line',a:{x:0,y},b:{x:5,y}});
 const data={unit:'m',layers:[{id:'l1',name:'A-WALL'},{id:'l2',name:'A-MOBILIARIO'},{id:'0',name:'0'}],entities:[line(1,'l1',0),line(2,'l1',.2),line(3,'l2',3),line(4,'l2',3.1),line(5,'0',6),line(6,'0',6.1)]};
 const before=JSON.stringify(data),r=build(data,{detectWalls:true});
 assert.equal(r.stats.detectedWalls,1);assert(Math.abs(r.records[0].d-.2)<1e-9);assert.equal(JSON.stringify(data),before);
 const fallback=build({...data,entities:data.entities.slice(2)},{detectWalls:true});
 assert.equal(fallback.stats.detectedWalls,1);assert.match(fallback.issues.join(' '),/unclassified/);
 assert.throws(()=>build({...data,entities:data.entities.slice(2,4)},{detectWalls:true}),/No native BIM/);
});
test('automatic 3D regeneration budgets retained manual records and starts history before removal',()=>{
 const body=part('buildBimFromOpenCAD2D','cad3dSunSideMarkup');
 assert.match(body,/const retained=auto\?records\.filter\(r=>!r\.cad3dFrom2DView\):records/);
 assert.match(body,/retained\.length\+result\.records\.length>1000/);
 assert(body.indexOf('cad3dHistoryStart()')<body.indexOf('records=retained'));
});
