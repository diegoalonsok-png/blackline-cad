/* Mallas y tablas: ida y vuelta, caras no triangulares, binarios y entradas inválidas. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
require(path.join(__dirname,'mesh.js'));require(path.join(__dirname,'tables.js'));
const M=globalThis.BlacklineMesh,T=globalThis.BlacklineTables,buf=x=>typeof x==='string'?new TextEncoder().encode(x).buffer:x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength);
const src={v:[[0,0,0],[2,0,0],[0,3,0]],faces:[[0,1,2]],lines:[]},read={obj:s=>M.parseOBJ(s),off:s=>M.parseOFF(s),ply:s=>M.parsePLY(s),stl:s=>M.parseSTL(buf(s)),glb:s=>M.parseGLB(buf(s))};let n=0;
for(const a of Object.keys(read))for(const o of Object.keys(read)){const one=read[a](a==='glb'?M.glb(src):M[a](src)),two=read[o](o==='glb'?M.glb(one):M[o](one));assert.deepEqual(two.v,src.v,a+'→'+o);assert.equal(two.faces.length,1);n++}
assert.equal(M.parseOBJ('v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf 1/1/1 2/2/1 3/3/1 4/4/1\n').faces.length,2);
assert.equal(M.parseOBJ('v 0 0 0\nv 4 0 0\nv 4 4 0\nv 2 1 0\nv 0 4 0\nf 1 2 3 4 5\n').faces.length,3);
const head='ply\nformat binary_little_endian 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n',b=Buffer.alloc(head.length+36+13);b.write(head);src.v.flat().forEach((x,i)=>b.writeFloatLE(x,head.length+i*4));b[head.length+36]=3;[0,1,2].forEach((x,i)=>b.writeInt32LE(x,head.length+37+i*4));assert.deepEqual(M.parsePLY(buf(b)).v,src.v);
assert.ok(Math.abs(M.parseGLB(buf(M.glb(src,.001))).v[1][0]-.002)<1e-8);
assert.throws(()=>M.parseGLB(buf(M.glb(src)).slice(0,20)));assert.throws(()=>M.parseOFF('OFF\n3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 9'));assert.throws(()=>M.parseSTL(buf('solid x\nendsolid x')));
const csv='Nombre;Precio;Notas\r\nMuñoz;12,50;"a;b"\r\nPérez;3\r\n';assert.equal(T.sniff(csv),';');assert.deepEqual(T.rowsToJSON(T.parse(csv,';')),[{Nombre:'Muñoz',Precio:'12,50',Notas:'a;b'},{Nombre:'Pérez',Precio:'3',Notas:''}]);
assert.equal(T.decode(Buffer.from([0x4d,0xf1])),'Mñ');assert.deepEqual(T.jsonToRows([{a:1,b:{c:2}}]),[['a','b.c'],[1,2]]);
console.log(n+' mesh round trips + polygons, binary PLY, tables and malformed input passed');
