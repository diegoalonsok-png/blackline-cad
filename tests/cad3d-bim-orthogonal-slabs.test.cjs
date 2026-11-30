'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const part=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('));
const tiles=new Function(part('cad3dBimSlabTiles','cad3dPlanBimFrom2D')+';return cad3dBimSlabTiles')();
const build=new Function(part('cad3DOpeningDefaults','cad3DOpeningConfig')+part('openingFitsCADHost','placeOpening')+part('cad3dBimLevelValue','cad3dAssignBimLevel')+part('cad3dBimWallLayers','cad3dBimWallQuantities')+part('cad3dBimInteriorSpec','cad3dBimSlabTiles')+part('cad3dBimSlabTiles','cad3dPlanBimFrom2D')+part('cad3dPlanBimFrom2D','buildBimFromOpenCAD2D')+';return cad3dPlanBimFrom2D')();
const rect=[[0,0],[10,0],[10,10],[0,10]],hole=[[3,3],[7,3],[7,7],[3,7]];
const profile=(p,holes=[],k=1)=>({id:1,type:'polyline',closed:true,layer:'0',pts:p.map(([x,y])=>({x:x*k,y:y*k})),holes:holes.map(h=>h.map(([x,y])=>({x:x*k,y:y*k}))),bim:{class:'Slab',heightM:.2,level:'PB'}});
const area=rs=>rs.reduce((n,r)=>n+r.w*r.d,0);
const overlap=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-1e-8&&Math.abs(a.y-b.y)<(a.d+b.d)/2-1e-8;
test('L T U H profiles retain exact area without overlapping pieces in three units',()=>{
 const cases=[[[[0,0],[10,0],[10,4],[4,4],[4,10],[0,10]],64],[[[0,0],[10,0],[10,3],[6,3],[6,10],[4,10],[4,3],[0,3]],44],[[[0,0],[10,0],[10,10],[7,10],[7,3],[3,3],[3,10],[0,10]],72],[[[0,0],[3,0],[3,4],[7,4],[7,0],[10,0],[10,10],[7,10],[7,6],[3,6],[3,10],[0,10]],68]];
 for(const [p,a] of cases)for(const k of [1,100,1000]){const rs=tiles(profile(p,[],k),1/k);assert.ok(Math.abs(area(rs)-a)<1e-8);assert.ok(rs.every((r,i)=>rs.slice(i+1).every(s=>!overlap(r,s))));}
});
test('courtyard and multiple holes remain uncovered',()=>{
 const rs=tiles(profile(rect,[hole]),1);assert.equal(area(rs),84);assert.ok(rs.every(r=>!overlap(r,{x:5,y:5,w:4,d:4})));
 assert.equal(area(tiles(profile(rect,[[[1,1],[2,1],[2,2],[1,2]],hole]),1)),83);
});
test('reject diagonal, self intersecting, overlapping and exterior holes, open and curved profiles',()=>{
 for(const e of [profile([[0,0],[10,0],[8,10],[0,10]]),profile([[0,0],[10,0],[10,10],[4,10],[4,-2],[0,-2]]),profile(rect,[hole,hole]),profile(rect,[[[0,1],[2,1],[2,2],[0,2]]]),{...profile(rect),closed:false},{...profile(rect),bulges:[0,1]}])assert.throws(()=>tiles(e,1));
});
test('full conversion creates native slabs at correct elevation, preserves 2D and roof type',()=>{
 const e=profile(rect,[hole],1000),data={unit:'mm',layers:[{id:'0'}],entities:[e]},before=JSON.stringify(data),r=build(data,{elevation:3});
 assert.equal(r.stats.polygonSlabs,1);assert.equal(r.stats.slabs,4);assert.equal(area(r.records),84);assert.ok(r.records.every(x=>x.type==='slab'&&x.z===2.8&&x.h===.2&&x.bimLevel.name==='PB'));assert.equal(JSON.stringify(data),before);
 const roof=build({...data,entities:[{...e,bim:{...e.bim,class:'Roof'}}]},{height:3,elevation:0});assert.ok(roof.records.every(x=>x.slabKind==='roof'&&x.z===3));
});
