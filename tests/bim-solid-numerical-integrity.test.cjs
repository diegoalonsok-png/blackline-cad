"use strict";
const fs=require("node:fs"),path=require("node:path");
function run(bim,lab,kernel){
 const check=(v,m)=>{if(!v)throw Error(m)},bad=f=>{try{f();return false}catch{return true}};let n=0;const test=(m,f)=>{f();n++};
 const mod={exports:{}};new Function("module","globalThis",bim)(mod,{});const B=mod.exports;
 const r={class:"Space",footprintM2:20},w={class:"Wall",quality:"gross-guide",lengthM:5};
 test("ordinary totals",()=>{const x=B.liveTotals([r,w]);check(x.roomAreaM2===20&&x.wallLengthM===5,"normal")});
 test("overflow",()=>{const x=B.liveTotals([1e308,1e308,1].flatMap(v=>[{...r,footprintM2:v},{...w,lengthM:v}]));check(x.roomAreaM2===null&&x.wallLengthM===null&&x.overflow.roomAreaM2&&x.overflow.wallLengthM&&x.roomsMeasured===3&&x.wallsMeasured===3,"overflow")});
 test("invalid measurements",()=>{const x=B.liveTotals([{...r,footprintM2:-1},{...w,lengthM:NaN},{class:"Door",widthM:0}]);check(x.roomsMeasured===0&&x.wallsMeasured===0&&x.openingsMeasured===0,"invalid")});
 test("beam audit",()=>{const state={entities:[{id:1,type:"line",bim:{class:"Beam",level:"PB",material:"Concrete"}}]};const f=B.audit(B.inventory(state,1000))[0];check(f.issues.includes("missing-beam-height")&&f.issues.includes("invalid-or-unsupported-footprint"),"beam")});
 const root={};new Function("globalThis",kernel)(root);const K=root.CAD3DSolidOps;const start=lab.indexOf("function cad3dSolidTriangles("),end=lab.indexOf("function cad3dCommitSolids(",start);const api=new Function("cad3dSolidKernel",lab.slice(start,end)+";return {cad3dSolidTriangles,cad3dMakeSolid}")(()=>K);
 const mesh=K.boxEdges(4,2,3,.2,"chamfer"),before=JSON.stringify(mesh);
 test("solid bounds",()=>{const x=api.cad3dMakeSolid(mesh,{layerId:"A"},"test");check(x.layerId==="A"&&x.w===4&&x.d===2&&x.h===3&&JSON.stringify(mesh)===before,"box")});
 test("stored precision",()=>{const t=api.cad3dSolidTriangles({type:"boolean",triangles:[.123456789123,0,0,1,0,0,0,1,0]});check(t[0]===.123456789123&&t[0]!==Math.fround(t[0]),"float32")});
 test("transformation",()=>{const t=api.cad3dSolidTriangles({type:"boolean",triangles:[1,0,0,2,0,0,1,1,0],x:10,y:20,z:3,rot:90});check(Math.abs(t[0]-10)<1e-12&&t[1]===21&&t[2]===3,"transform")});
 test("invalid solid",()=>check(bad(()=>api.cad3dMakeSolid([0,0,NaN],{},"bad"))&&bad(()=>api.cad3dSolidTriangles({type:"boolean",triangles:[0,0,0]})),"invalid"));
 test("overflow solid",()=>{const huge=mesh.map(x=>x*1e150);check(bad(()=>api.cad3dMakeSolid(huge,{},"bad"))&&bad(()=>K.boolean(huge,mesh,"union")),"overflow")});
 test("CSG regression",()=>{const t=K.boolean(mesh,mesh,"union");check(Math.abs(K.volume(t)-K.volume(mesh))<1e-8,"union")});return n;
}
const read=n=>fs.readFileSync(path.join(__dirname,"..",n),"utf8");console.log(run(read("cad-bim.js"),read("cad3d-lab.js"),read("cad3d-solid-ops.js"))+" BIM and 3D integrity checks passed");
