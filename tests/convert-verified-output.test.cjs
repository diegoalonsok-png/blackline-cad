'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('convert/app.js','utf8'),cad=fs.readFileSync('convert/cad.js','utf8'),pro=fs.readFileSync('convert/pro.js','utf8'),mesh=fs.readFileSync('convert/mesh.js','utf8');
for(const s of [src,cad,pro,mesh])new vm.Script(s);
const sig=new Function(src.slice(src.indexOf('function outputSignature('),src.indexOf('async function verifyOutput('))+';return outputSignature')();
const bytes=s=>Uint8Array.from(Buffer.from(s,'latin1'));
test('rejects mislabeled or truncated outputs',()=>{
 assert.equal(sig('pdf',bytes('%PDF-1.7'),bytes('%%EOF'),100),true);
 assert.equal(sig('pdf',bytes('not PDF'),bytes('%%EOF'),100),false);
 assert.equal(sig('dxf',bytes('0\nSECTION\n'),bytes('0\nEOF\n'),100),true);
 assert.equal(sig('dxf',bytes('0\nSECTION\n'),bytes('truncated'),100),false);
 assert.equal(sig('dwg',bytes('AC1032'),bytes(''),128),true);
 assert.equal(sig('dwg',bytes('AC1032'),bytes(''),12),false);
 assert.equal(sig('png',new Uint8Array(24),new Uint8Array(),24),false);
});
test('PDF vector conversion uses PDF UserUnit and selected DXF units',async()=>{
 const BC=new Function(cad+';return globalThis.BC')();
 BC.pdfjs={OPS:{constructPath:1,moveTo:2,lineTo:3,stroke:4}};
 const fake={getPage:async()=>({rotate:0,userUnit:2,view:[0,0,72,72],getOperatorList:async()=>({fnArray:[1,4],argsArray:[[[2,3],[0,0,72,0]],[]]}),getTextContent:async()=>({items:[]})})};
 const dxf=await BC.pdfToDXF(fake,1,.001,6);
 assert.match(dxf,/\$INSUNITS\r\n70\r\n6/);
 assert.match(dxf,/11\r\n0\.0508\r\n/);
 await assert.rejects(()=>BC.pdfToDXF(fake,1,-1,6));
});
test('triangle survives OBJ STL PLY OFF GLB export and reimport',()=>{
 const M=new Function(mesh+';return globalThis.BlacklineMesh')();
 const m=M.parseOBJ('v 0 0 0\nv 2 0 0\nv 0 3 0\nf 1 2 3\n');
 for(const ext of ['obj','stl','ply','off','glb']){
  const out=M[ext](m);
  const x=ext==='obj'?M.parseOBJ(out):ext==='stl'?M.parseSTL(out.buffer):ext==='ply'?M.parsePLY(out):ext==='off'?M.parseOFF(out):M.parseGLB(out.buffer);
  assert.equal(x.v.length,3,ext);assert.equal(x.faces.length,1,ext);
  assert.deepEqual(x.v,m.v,ext);
 }
});
test('partial DWG recovery and skipped PDF pages are explicitly marked',()=>{
 assert.match(src,/partial:!!out\.partial/);
 assert.match(pro,/partial:omitted\.length>0/);
 assert.match(pro,/partial:!!partial/);
});
