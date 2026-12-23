import test from "node:test";import assert from "node:assert/strict";
import {TYPES,ORDER,build,clean,solids,faces,toCAD,toSTL,toOBJ} from "../axo/model.mjs";import {apply} from "../axo/parse.mjs";import {read,onRequestPost} from "../functions/axo/plan.js";
test("axo: every model builds at its limits with finite, outward faces, and fits a CAD project",()=>{
 assert.deepEqual([...ORDER].sort(),Object.keys(TYPES).sort());
 for(const type of ORDER)for(const edge of ["def","min","max"]){const p=Object.fromEntries(TYPES[type].params.map(q=>[q.key,q.bool?edge!=="min":q[edge]])),m=build({type,p});assert.ok(m.parts.length,type);
  for(const s of solids(m.parts))faces(s,(v,n)=>{assert.ok(v.flat().every(Number.isFinite),type);const u=v[1].map((q,i)=>q-v[0][i]),w=v[2].map((q,i)=>q-v[0][i]),d=(u[1]*w[2]-u[2]*w[1])*n[0]+(u[2]*w[0]-u[0]*w[2])*n[1]+(u[0]*w[1]-u[1]*w[0])*n[2];assert.ok(d>-1e-9,type+" "+s.t+" "+edge)});
  const c=toCAD(m);assert.equal(c.format,"BLACKLINE-CAD3D-1");assert.ok(c.records.length<=1000);assert.equal(new Set(c.records.map(r=>r.id)).size,c.records.length);
  for(const r of c.records){assert.ok(r.w>=.001&&r.d>=.001&&r.h>=.001&&r.z>=-1e-6);if(r.type==="imported3d"){assert.equal(r.meshVertices.length%9,0);assert.ok(r.meshVertices.length<=1080000)}if(r.type==="wall")for(const o of r.openings)assert.ok(Math.abs(o.offset)+o.w/2<=r.w/2+1e-6&&o.sill+o.h<=r.h+1e-6,type)}}
});
test("axo: requests in both languages set, add, remove and stay inside limits",()=>{
 let s=apply("Una torre de 20 pisos con balcones",null).spec;assert.equal(s.type,"tower");assert.equal(s.p.floors,20);
 s=apply("sacale dos pisos",s).spec;assert.equal(s.p.floors,18);s=apply("add three floors",s).spec;assert.equal(s.p.floors,21);s=apply("sin balcones",s).spec;assert.equal(s.p.balcony,false);
 s=apply("90 floors",s).spec;assert.equal(s.p.floors,40);
 const h=apply("casa de 120 m2 con 4 dormitorios",null).spec;assert.equal(h.type,"house");assert.equal(h.p.beds,4);assert.ok(Math.abs(h.p.w*h.p.d-120)<2);
 assert.equal(apply("en un terreno con lomas y cerros",h).spec.ground,"hills");assert.equal(apply("biblioteca de 2,40 m de ancho",null).spec.p.w,240);
 assert.equal(apply("what is the weather",h).understood,false);
});
test("axo: exports carry the whole model",()=>{const m=build({type:"chair"}),stl=toSTL(m),n=new DataView(stl).getUint32(80,true);assert.equal(stl.byteLength,84+n*50);assert.equal(n,72);assert.match(toOBJ(m).obj,/^f \d+ \d+ \d+ \d+$/m)});
test("axo: the AI answer is only ever a known model inside its limits",async()=>{
 assert.equal(read("no puedo",null),null);assert.equal(read('{"type":"none"}',null),null);
 const r=read('```json\n{"type":"tower","p":{"floors":900,"hack":1},"ink":"zzz","say":"<b>Torre</b>"}\n```',clean({type:"tower",p:{w:30}}));assert.equal(r.spec.p.floors,40);assert.equal(r.spec.p.w,30);assert.equal(r.spec.p.hack,undefined);assert.ok(!/[<>]/.test(r.say));
 const res=await onRequestPost({request:new Request("https://blackline-cad.org/axo/plan",{method:"POST",headers:{Origin:"https://otro.org"},body:"{}"}),env:{}});assert.equal(res.status,403);
});
