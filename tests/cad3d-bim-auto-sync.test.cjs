'use strict';
/* Vínculo planta 2D → BIM: se actualiza lo que cambió en el 2D y se conserva lo ajustado en 3D.
 * Run: node --test tests/cad3d-bim-auto-sync.test.cjs */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const part=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('));
const api=new Function(part('cad3DOpeningDefaults','cad3DOpeningConfig')+part('openingFitsCADHost','placeOpening')+part('cad3dBimLevelValue','cad3dAssignBimLevel')+part('cad3dBimWallLayers','cad3dBimWallQuantities')+part('cad3dBimInteriorSpec','cad3dBimSlabTiles')+part('cad3dBimSlabTiles','cad3dPlanBimFrom2D')+part('cad3dTrimWallJunctions','cad3dPlanBimFrom2D')+part('cad3dPlanBimFrom2D','cad3dReferenceFromCAD2D')+"const CAD3D_SYNC_PLAN=['x','y','w','d','rot'],CAD3D_SYNC_OPENING=['offset','w'];"+part('cad3dSyncSame','cad3dSyncPrior')+';return {cad3dPlanBimFrom2D,cad3dSyncPlan,cad3dSyncBase,openingFitsCADHost};')();
const plan=(len,doorX=2,extra=[])=>({unit:'m',layers:[{id:'0'}],entities:[0,1].map(face=>({id:face+1,type:'line',layer:'0',wall2d:{group:'g',face,guideA:{x:0,y:0},guideB:{x:len,y:0},thickness:.2},autoOpeningRef:3})).concat([{id:3,type:'blockRef',layer:'0',blockName:'door',p:{x:doorX,y:0},rotation:0},...extra]),blocks:{door:{parametric:{kind:'swing-door',defaults:{width:1}}}}});
const col=(id,x)=>({id,type:'rect',layer:'0',a:{x,y:0},b:{x:x+.4,y:.4},bim:{class:'Column'}});
const specs=d=>api.cad3dPlanBimFrom2D(d,{height:2.8}).records;
const make=list=>list.map((s,i)=>({id:i+10,layerId:'0',...JSON.parse(JSON.stringify(s)),openings:(s.openings||[]).map((o,j)=>({...o,id:100+j})),bimSyncBase:api.cad3dSyncBase(s)}));
const run=(prior,next,o={})=>{let n=500;return api.cad3dSyncPlan(prior,next,{auto:true,keys:prior.map(r=>r.bimSource2D),fits:(h,v)=>api.openingFitsCADHost(h,v,v.id),nextId:()=>n++,...o});};

test('sin cambios en el 2D no se toca nada',()=>{const p=run(make(specs(plan(5))),specs(plan(5)));assert.equal(p.replace.size+p.add.length+p.gone.length,0);});

test('mover la planta actualiza el muro y conserva altura, material e identidad del 3D',()=>{
 const old=make(specs(plan(5)));Object.assign(old[0],{h:3.4,ifcGuid:'0abc',bimProps:{FireRating:'F60'},materialColor:123});old[0].openings[0].h=2.4;
 const p=run(old,specs(plan(6))),w=p.replace.get(10);
 assert.equal(w.w,6);assert.equal(w.x,3);assert.equal(w.h,3.4);assert.equal(w.ifcGuid,'0abc');assert.equal(w.materialColor,123);assert.deepEqual(w.bimProps,{FireRating:'F60'});
 assert.equal(w.openings[0].h,2.4);assert.equal(w.openings[0].id,100);assert.ok(Math.abs(w.openings[0].offset-(2.5-3))<1e-9);assert.ok(p.stat.kept>=2);assert.equal(old[0].w,5,'el plan no modifica el modelo');
});

test('un vano agregado a mano en 3D queda en el mismo lugar del edificio',()=>{
 const old=make(specs(plan(5)));old[0].openings.push({id:200,kind:'window',styleId:'fixed',offset:1.5,w:.8,h:1,sill:1});
 const w=run(old,specs(plan(6))).replace.get(10),win=w.openings.find(o=>o.id===200);assert.ok(Math.abs(w.x+win.offset-4)<1e-9);
 const short=run(old,specs(plan(3.2)));assert.equal(short.stat.lost,1);
});

test('mover el muro en 3D se respeta mientras el 2D no cambie, y manda la planta si cambia',()=>{
 const old=make(specs(plan(5)));old[0].y=.5;old[0].bimSyncBase.h=2.7;// fuerza una actualización de altura
 let w=run(old,specs(plan(5))).replace.get(10);assert.equal(w.y,.5);assert.equal(w.x,2.5);
 const p=run(old,specs(plan(6)));w=p.replace.get(10);assert.equal(w.y,0);assert.ok(p.stat.conflicts>=1);
});

test('altas, bajas y objetos borrados a mano',()=>{
 const old=make(specs(plan(5,2,[col(7,8)]))),n=specs(plan(5,2,[col(9,12)]));
 const p=run(old,n);assert.equal(p.add.length,1);assert.equal(p.gone.length,1);
 const all=specs(plan(5,2,[col(7,8)])),kept=run(old.filter(r=>r.type==='wall'),all,{keys:old.map(r=>r.bimSource2D)});assert.equal(kept.add.length,0,'lo borrado en 3D no reaparece solo');
 const doorless=make(specs(plan(5)));doorless[0].openings=[];doorless[0].bimSyncBase.h=2.7;assert.equal(run(doorless,specs(plan(5))).replace.get(10).openings.length,0);
});

test('capas bloqueadas y modelos sin vínculo previo no se modifican en automático',()=>{
 const old=make(specs(plan(5)));assert.equal(run(old,specs(plan(6)),{locked:()=>true}).replace.size,0);
 delete old[0].bimSyncBase;assert.equal(run(old,specs(plan(6))).replace.size,0);
});

test('el vínculo se guarda en el archivo y en el historial, y las copias lo pierden',()=>{
 for(const re of [/bimLinks:cad3dBimLinks\}:\{\}/,/bimGrid:cad3dBimGrid,bimLinks:cad3dBimLinks\}/,/cad3dBimLinksSanitize\(data\.bimLinks\)/,/cad3dBimLinksSanitize\(state\.bimLinks\)/,/o\.bimSyncBase=r\.bimSyncBase/,/delete copy\.bimSyncBase/,/delete dest\.bimSyncBase/,/BIMSYNC\|SINCRONIZARBIM/])assert.match(src,re);
});
