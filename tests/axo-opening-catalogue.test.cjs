'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('AXO carpentry catalogue offers 979 selections and all 960 parametric configurations have distinct closed geometry plus materials',async()=>{
 const {catalogue}=await import('../axo/paleta.mjs'),{bimLeaf,bimOf,operationOf}=await import('../axo/carpinteria.mjs');
 const rows=catalogue().filter(r=>['door','window'].includes(r.o)),ids=new Set(rows.map(r=>r.id));assert.equal(rows.length,979);assert.equal(ids.size,rows.length);
 const models=rows.filter(r=>r.p.st.startsWith('bl-carp3-')),signatures=new Set(),ops=new Set();
 for(const r of models){const door=r.o==='door',o={...r.p,door,at:0,frame:.046};let boxes=[];assert.ok(bimOf(o));assert.ok(bimLeaf(o,o.h,.2,(...v)=>boxes.push(v),6,5));assert.ok(boxes.length);
  for(const q of boxes){assert.ok(q.slice(0,5).every(Number.isFinite),r.id);assert.ok(q.slice(2,5).every(v=>v>0),r.id);assert.ok(q[0]-q[2]/2>=-o.w/2-.025&&q[0]+q[2]/2<=o.w/2+.025,r.id);assert.ok(q[1]>=o.sill-.03&&q[1]+q[3]<=o.sill+o.h+.03,r.id)}
  const sig=JSON.stringify(boxes);assert.ok(!signatures.has(sig),r.id+' duplicate closed geometry/material');signatures.add(sig);ops.add(r.o+':'+bimOf(o).op);assert.ok(operationOf(o));
 }
 assert.equal(models.length,960);assert.equal(models.filter(r=>r.o==='door').length,594);assert.equal(models.filter(r=>r.o==='window').length,366);assert.equal(ops.size,30);
 for(const op of ['door:sectional','door:pivot','door:vaiven','window:sash','window:fixed-casement','window:fixed-awning'])assert.ok(ops.has(op),op);
});
test('new closed families preserve real hosted openings, edit dimensions, export native styles and distinct plan symbols',async()=>{
 const {familyFields,familyChange}=await import('../axo/familias.mjs'),{build,solids,faces,toCAD}=await import('../axo/model.mjs'),{layerOf}=await import('../axo/colors.mjs'),{archPlan,toDXF}=await import('../axo/plan.mjs'),{operationOf}=await import('../axo/carpinteria.mjs');
 const families=[['door','sectional','plain',2.70,2.2,0],['door','pivot','plain',1.2,2.4,0],['door','double-vaiven','plain',1.6,2.1,0],['door','double-pocket','plain',1.6,2.1,0],['window','sash','plain',1,1.4,.85],['window','fixed-casement','g2x2',1.5,1.2,.9],['window','fixed-awning','plain',1.2,1.2,.9],['window','tilt-turn','plain',.7,1.2,.9]];
 const make=(o,st,w,h,sill,r=0)=>build({type:'blank',ground:'none',extra:[{o:'wall',x:0,y:0,r,p:{w:8,t:.2,h:3.2}},{o,x:0,y:0,r,p:{w,h,sill,st,frame:.05}}]});
 for(const [kind,op,pat,w,h,sill] of families){
  const st='bl-carp3-'+op+'-white-'+pat,m=make(kind,st,w,h,sill),wall=m.parts.find(p=>p.t==='wall'),o=wall.openings[0];
  assert.ok(familyFields(m.spec.extra[1]).find(p=>p.key==='op').opts.some(p=>p[0]===op),st);assert.ok(familyChange(m.spec.extra[1],'op',op),st);
  assert.equal(wall.openings.length,1);assert.equal(o.st,st);assert.equal(o.own,2);assert.ok(Math.abs(o.w-w)<1e-8);assert.ok(Math.abs(o.h-h)<1e-8);assert.ok(Math.abs(o.sill-sill)<1e-8);
  const parts=solids(m.parts).filter(p=>p.k===kind);assert.ok(parts.length>1,st);for(const p of parts)faces(p,P=>P.forEach(v=>assert.ok(v.every(Number.isFinite),st)));
  const changed=make(kind,st,w+.2,h,sill,90),q=changed.parts.find(p=>p.t==='wall').openings[0];assert.equal(q.st,st);assert.ok(Math.abs(q.w-w-.2)<1e-8);assert.equal(q.own,2);
  const cad=toCAD(m).records.find(r=>r.type==='wall').openings[0];assert.equal(cad.styleId,st);assert.equal(cad.w,w);assert.equal(cad.h,h);assert.equal(cad.sill,sill);assert.ok(cad.operation);
  const plan=archPlan(m,1.20,{solids,faces});assert.ok(plan.some(q=>q.kind===kind),st);
  const dxf=toDXF(m,'3d',{layerOf,solids,faces,names:{},nameOf:()=>''});assert.match(dxf,/3DFACE/);assert.doesNotMatch(dxf,/NaN|Infinity/);
 }
 const P=globalThis.BlacklinePlanView,W={x:0,y:0,r:0,t:.2},sig=(kind,operation,leaves)=>JSON.stringify(P.opening(W,{kind,operation,leaves,w:1.5,offset:0}));
 assert.notEqual(sig('door','pivot',1),sig('door','hinged',1));assert.notEqual(sig('door','double-acting',1),sig('door','hinged',1));assert.notEqual(sig('window','sash',2),sig('window','fixed',2));assert.notEqual(sig('window','fixed-casement',2),sig('window','casement',2));
});
test('IFC4 window partition is horizontal for explicit sash/awning and never claims multi-panel units as triple',()=>{
 const src=fs.readFileSync('cad3d-lab.js','utf8'),a=src.indexOf('function cad3dEncodeIFCBim(model,randomBytes,meta){'),b=src.indexOf('function exportIFC(){',a),ctx={BigInt};vm.createContext(ctx);vm.runInContext(src.slice(a,b),ctx);
 let seed=7;const random=()=>{const b=new Uint8Array(16);for(let i=0;i<16;i++){seed=(seed*1103515245+12345)>>>0;b[i]=seed>>>24}return b};
 const win=(id,offset,st,operation,leaves)=>({id,kind:'window',styleId:st,offset,w:1.2,h:1.2,sill:.9,operation,leaves,parts:[]});
 const openings=[win(2,-2.5,'bl-carp3-sash-white-plain','sash',2),win(3,0,'bl-carp3-four-sliding-white-plain','sliding',4),win(4,2.5,'bl-carp3-fixed-casement-white-plain','casement',2)];
 const model={walls:[{id:1,name:'Wall',x:0,y:0,z:0,w:8,d:.2,h:3.2,rot:0,level:{name:'PB',elevation:0},openings}],slabs:[],others:[]},{content}=ctx.cad3dEncodeIFCBim(model,random,{date:'2026-12-29T00:00:00'});
 assert.match(content,/IFCWINDOWTYPE\([^\n]*bl-carp3-sash[^\n]*\.DOUBLE_PANEL_HORIZONTAL\./);
 assert.match(content,/IFCWINDOWTYPE\([^\n]*bl-carp3-four-sliding[^\n]*\.NOTDEFINED\./);
 assert.match(content,/IFCWINDOWTYPE\([^\n]*bl-carp3-fixed-casement[^\n]*\.DOUBLE_PANEL_VERTICAL\./);
});
