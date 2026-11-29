const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('cad3d-lab.js','utf8');
const fn=source.slice(source.indexOf('function cad3dParseGLTFDocument('),source.indexOf('async function cad3dImportOCCT('));
function fixture(){
 const buffer=new ArrayBuffer(42),d=new DataView(buffer);
 [0,0,0,1,0,0,0,1,0].forEach((x,i)=>d.setFloat32(i*4,x,true));
 [0,1,2].forEach((x,i)=>d.setUint16(36+i*2,x,true));
 const json={meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],accessors:[{bufferView:0,type:'VEC3',componentType:5126,count:3},{bufferView:1,type:'SCALAR',componentType:5123,count:3}],bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:6}]};
 return {buffer,d,json};
}
function parse(f){
 let result;
 const ctx={cad3dImportTriangles:(v,faces)=>{result={v,faces}}};
 vm.runInNewContext(fn,ctx);
 ctx.cad3dParseGLTFDocument(f.json,[f.buffer],'test.gltf');
 return JSON.parse(JSON.stringify(result));
}
test('glTF bounded indexed triangle imports and converts Y-up',()=>{
 assert.deepEqual(parse(fixture()),{v:[[0,0,0],[1,0,0],[0,0,1]],faces:[[0,1,2]]});
});
test('glTF rejects access outside declared bufferView',()=>{
 const f=fixture();f.json.bufferViews[0].byteLength=24;
 assert.throws(()=>parse(f),/límites/);
});
test('glTF rejects unbounded accessor counts and invalid stride',()=>{
 const f=fixture();f.json.accessors[0].count=1e9;
 assert.throws(()=>parse(f),/límites/);
 f.json.accessors[0].count=3;f.json.bufferViews[0].byteStride=4;
 assert.throws(()=>parse(f),/límites/);
});
test('glTF rejects primitive indices outside their own vertex range',()=>{
 const f=fixture();f.d.setUint16(40,3,true);
 assert.throws(()=>parse(f),/índices inválidos/);
});
test('glTF rejects nonfinite positions',()=>{
 const f=fixture();f.d.setFloat32(0,Infinity,true);
 assert.throws(()=>parse(f),/geometría/);
});
