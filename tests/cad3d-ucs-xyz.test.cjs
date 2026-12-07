'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('cad3d-lab.js','utf8');
const a=source.indexOf('function cad3dUcsWorld()'),b=source.indexOf('function run3DCommand()',a);
const c=source.indexOf('function cad3dNumericParameters'),d=source.indexOf('function cad3dCreateNewPrimitive',c);
const make=()=>{const calls=[],ctx={root:null,camera:null,fallbackCanvas:null,placing:null,firstPoint:null,selected:[1],text(){},cad3dMoveXYZ(...v){calls.push(v);return true;},setPlacement(p){ctx.placing=p;ctx.firstPoint=null;}};vm.runInNewContext(source.slice(c,d)+source.slice(a,b),ctx);return {ctx,calls};};
const near=(a,b)=>assert.ok(a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-8),JSON.stringify([a,b]));
test('UCS three-point frame is orthonormal and round-trips local/world coordinates',()=>{
 const {ctx:x}=make(),f=x.cad3dUcsFrame([1,2,3],[1,3,3],[1,2,4]);
 near(x.cad3dUcsToLocal(x.cad3dUcsToWorld([4,5,6],f),f),[4,5,6]);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)assert.ok(Math.abs(x.cad3dUcsDot(f.axes[i],f.axes[j])-(i===j?1:0))<1e-9);
 near(x.cad3dUcsRayPlane([10,2,3],[-1,0,0],f),[1,2,3]);
 assert.equal(x.cad3dUcsRayPlane([10,2,3],[0,1,0],f),null);
 assert.throws(()=>x.cad3dUcsFrame([0,0,0],[1,0,0],[2,0,0]));
});
test('UCS axis rotation, named frames and previous frame are functional',()=>{
 const {ctx:x}=make(),w=x.cad3dUcsWorld();
 for(const [axis,p,q] of [[0,[0,1,0],[0,0,1]],[1,[0,0,1],[1,0,0]],[2,[1,0,0],[0,1,0]]])near(x.cad3dUcsToWorld(p,x.cad3dUcsRotateFrame(w,axis,90),true),q);
 x.cad3dUcsCommand('Z 90');x.cad3dUcsCommand('SAVE local');x.cad3dUcsCommand('WORLD');x.cad3dUcsCommand('RESTORE local');near(x.cad3dUcsToWorld([1,0,0]),[0,1,0]);x.cad3dUcsCommand('PREVIOUS');near(x.cad3dUcsToWorld([1,0,0]),[1,0,0]);
});
test('3DMOVE accepts direct local displacements and base/relative destination',()=>{
 const {ctx:x,calls}=make();x.cad3dUcsCommand('Z 90');x.cad3dUcsMove('2,0,0');near(calls.pop(),[0,2,0]);x.cad3dUcsMove('Z 3');near(calls.pop(),[0,0,3]);
 x.cad3dUcsMove('');assert.equal(x.placing,'move3d');x.cad3dUcsMovePoint(x.cad3dUcsPointInput('1,0,0'));x.cad3dUcsMovePoint(x.cad3dUcsPointInput('@2,0,3',x.firstPoint));near(calls.pop(),[0,2,3]);assert.equal(x.placing,null);
});
test('UCS mesh conversion preserves coordinates through inverse transform, and ribbon buttons are present',()=>{
 const {ctx:x}=make(),w=x.cad3dUcsWorld(),f=x.cad3dUcsFrame([1,2,3],[1,3,3],[1,2,4]),mesh=[1,2,3,4,5,6,7,8,9];
 near(x.cad3dUcsMapMesh(x.cad3dUcsMapMesh(mesh,w,f),f,w),mesh);
 for(const cmd of ['UCS WORLD','UCS PREVIOUS','UCS X','UCS Y','UCS Z','UCS 3POINT','UCSMAN','UCSICON','3DMOVE','ROTATEX','ROTATEY','ROTATEZ','3DORBIT','3DWALK'])assert.ok(source.includes('["'+cmd+'",""'),cmd);
});
