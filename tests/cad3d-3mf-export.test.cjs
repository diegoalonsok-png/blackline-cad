'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const source=fs.readFileSync('cad3d-lab.js','utf8'),a=source.indexOf('function cad3dEncode3MF('),b=source.indexOf('function exportMeshExchange(',a);
const ctx={TextEncoder,Uint8Array,DataView};vm.createContext(ctx);vm.runInContext(source.slice(a,b),ctx);
test('3MF package uses valid ZIP CRCs, core relationships, indexed geometry and millimetres',()=>{
 const out=ctx.cad3dEncode3MF([[[0,0,0],[1,0,0],[0,2,0]],[[0,0,0],[0,2,0],[0,0,3]]]);
 assert.equal(out.faces,2);assert.equal(out.vertices,4);
 const py="import sys,io,zipfile,xml.etree.ElementTree as E\nz=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))\nassert z.testzip() is None\nassert set(z.namelist())=={'[Content_Types].xml','_rels/.rels','3D/3dmodel.model'}\nfor n in z.namelist(): E.fromstring(z.read(n))\nm=E.fromstring(z.read('3D/3dmodel.model')); ns={'m':'http://schemas.microsoft.com/3dmanufacturing/core/2015/02'}\nassert m.attrib['unit']=='millimeter'\nv=m.findall('.//m:vertex',ns); f=m.findall('.//m:triangle',ns)\nassert len(v)==4 and len(f)==2\nassert max(float(p.attrib['z']) for p in v)==3000\nassert max(float(p.attrib['y']) for p in v)==2000\nassert all(0<=int(t.attrib[k])<len(v) for t in f for k in ('v1','v2','v3'))";
 const r=spawnSync('python3',['-c',py],{input:Buffer.from(out.content)});assert.equal(r.status,0,String(r.stderr));
});
test('3MF rejects invalid and entirely degenerate geometry',()=>{
 assert.throws(()=>ctx.cad3dEncode3MF([]),/inválida/);
 assert.throws(()=>ctx.cad3dEncode3MF([[[0,0,0],[1,0,0],[2,0,0]]]),/sin caras/);
 assert.throws(()=>ctx.cad3dEncode3MF([[[0,0,0],[1,0,0],[0,Infinity,0]]]),/inválida/);
});
