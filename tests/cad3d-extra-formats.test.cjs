'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('cad3d-lab.js','utf8'),a=s.indexOf('function cad3dEncodeMesh('),b=s.indexOf('function cad3dEncodeIFC(',a),ctx={};vm.createContext(ctx);vm.runInContext(s.slice(a,b),ctx);
const tri=[[[0,0,0],[2,0,0],[0,1,3]],[[0,0,0],[0,1,3],[0,0,4]]];
test('XYZ exports unique vertices in native Z-up metres without faces',()=>{assert.equal(ctx.cad3dEncodeMesh(tri,'xyz'),'0 0 0\n2 0 0\n0 1 3\n0 0 4\n');});
test('VRML2 exports indexed faces in Y-up metres',()=>{const out=ctx.cad3dEncodeMesh(tri,'wrl');assert.ok(out.startsWith('#VRML V2.0 utf8'));assert.match(out,/0 3 -1/);assert.match(out,/0, 1, 2, -1,\n0, 2, 3, -1/);assert.throws(()=>ctx.cad3dEncodeMesh([[[0,0,0],[0,0,0],[0,0,0]]],'wrl'));});
test('new formats reject nonfinite coordinates and appear in existing export controls',()=>{for(const format of ['wrl','xyz']){assert.throws(()=>ctx.cad3dEncodeMesh([[[0,0,0],[1,0,0],[0,NaN,0]]],format));assert.ok(s.includes("exportMeshExchange('"+format+"')"));assert.ok(s.includes("tool('"+format+"'"));}assert.ok(s.includes("tool('3mf'"));});
test('public file guides distinguish native save from interchange',()=>{for(const p of ['acerca.html','cad-2d-3d-online.html','online-2d-3d-cad.html']){const t=fs.readFileSync(p,'utf8');assert.ok(t.includes('id="local-files"'));for(const k of ['.CADJSON','.3DJSON','STEP','3MF','VRML','XYZ'])assert.ok(t.includes(k),p+' '+k);}});
