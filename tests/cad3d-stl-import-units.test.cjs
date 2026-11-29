const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {TextDecoder}=require('node:util');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const fn=src.slice(src.indexOf('function cad3dParseSTL('),src.indexOf('function cad3dParseOFF('));
function parse(buffer,unit){
 let result;
 const ctx={TextDecoder,cad3dImportTriangles:(v,f)=>{result={v,f}}};
 vm.runInNewContext(fn,ctx);
 ctx.cad3dParseSTL(buffer,'test.stl',unit);
 return JSON.parse(JSON.stringify(result));
}
const ascii=new TextEncoder().encode('solid t\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1000 0 0\nvertex 0 1000 0\nendloop\nendfacet\nendsolid t').buffer;
test('STL millimetres round-trip to model metres',()=>{
 assert.deepEqual(parse(ascii,'mm').v,[[0,0,0],[1,0,0],[0,1,0]]);
});
test('STL source units are explicit',()=>{
 assert.equal(parse(ascii,'m').v[1][0],1000);
 assert.equal(parse(ascii,'cm').v[1][0],10);
 assert.equal(parse(ascii,'in').v[1][0],25.4);
 assert.throws(()=>parse(ascii,'unknown'),/source units/);
});
test('binary STL uses source units and rejects nonfinite coordinates',()=>{
 const buf=new ArrayBuffer(134),d=new DataView(buf);
 d.setUint32(80,1,true);d.setFloat32(108,1000,true);d.setFloat32(124,1000,true);
 assert.equal(parse(buf,'mm').v[1][0],1);
 d.setFloat32(96,Infinity,true);
 assert.throws(()=>parse(buf,'mm'),/invalid or oversized/);
});
