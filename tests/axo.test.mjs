import test from "node:test";import assert from "node:assert/strict";
import {TYPES,ORDER,build,clean,solids,faces,toCAD,toSTL,toOBJ} from "../axo/model.mjs";import {apply} from "../axo/parse.mjs";import {read,onRequestPost} from "../functions/axo/plan.js";
test("axo: every model builds at its limits with finite, outward faces, and fits a CAD project",()=>{
 assert.deepEqual([...ORDER].sort(),Object.keys(TYPES).sort());
 for(const type of ORDER)for(const edge of ["def","min","max"]){const p=Object.fromEntries(TYPES[type].params.map(q=>[q.key,q.bool?edge!=="min":q[edge]])),m=build({type,p});if(type!=="blank")assert.ok(m.parts.length,type);
  for(const s of solids(m.parts))faces(s,(v,n)=>{assert.ok(v.flat().every(Number.isFinite),type);/* Área con signo de toda la cara: en un perfil cóncavo, las tres primeras puntas no alcanzan. */const d=v.reduce((a,p,i)=>{const q=v[(i+1)%v.length];return a+(p[1]*q[2]-p[2]*q[1])*n[0]+(p[2]*q[0]-p[0]*q[2])*n[1]+(p[0]*q[1]-p[1]*q[0])*n[2]},0);assert.ok(d>-1e-9,type+" "+s.t+" "+edge)});
  const c=toCAD(m);assert.equal(c.format,"BLACKLINE-CAD3D-1");assert.ok(c.records.length<=1000);assert.equal(new Set(c.records.map(r=>r.id)).size,c.records.length);
  for(const r of c.records){assert.ok(r.w>=.001&&r.d>=.001&&r.h>=.001);/* La losa de un ambiente suelto queda debajo del piso. */assert.ok(r.z>=(r.type==='slab'?-.15001:-.005),type+' '+r.type+' '+r.z);if(r.type==="imported3d"){assert.equal(r.meshVertices.length%9,0);assert.ok(r.meshVertices.length<=1080000)}if(r.type==="wall")for(const o of r.openings)assert.ok(Math.abs(o.offset)+o.w/2<=r.w/2+1e-6&&o.sill+o.h<=r.h+1e-6,type)}}
});
test("axo: requests in both languages set, add, remove and stay inside limits",()=>{
 let s=apply("Una torre de 20 pisos con balcones",null).spec;assert.equal(s.type,"tower");assert.equal(s.p.floors,20);
 s=apply("sacale dos pisos",s).spec;assert.equal(s.p.floors,18);s=apply("add three floors",s).spec;assert.equal(s.p.floors,21);s=apply("sin balcones",s).spec;assert.equal(s.p.balcony,false);
 s=apply("90 floors",s).spec;assert.equal(s.p.floors,40);
 const h=apply("casa de 120 m2 con 4 dormitorios",null).spec;assert.equal(h.type,"house");assert.equal(h.p.beds,4);assert.ok(Math.abs(h.p.w*h.p.d-120)<2);
 assert.equal(apply("en un terreno con lomas y cerros",h).spec.ground,"hills");assert.equal(apply("biblioteca de 2,40 m de ancho",null).spec.p.w,240);
 assert.equal(apply("what is the weather",h).understood,false);
});
test("axo: exports carry the whole model",()=>{const m=build({type:"chair"}),stl=toSTL(m),n=new DataView(stl).getUint32(80,true);assert.equal(stl.byteLength,84+n*50);assert.ok(n>200);assert.match(toOBJ(m).obj,/^f \d+ \d+ \d+ \d+$/m)});
test("axo: the AI answer is only ever a known model inside its limits",async()=>{
 assert.equal(read("no puedo",null),null);assert.equal(read('{"type":"none"}',null),null);
 const r=read('```json\n{"type":"tower","p":{"floors":900,"hack":1},"ink":"zzz","say":"<b>Torre</b>"}\n```',clean({type:"tower",p:{w:30}}));assert.equal(r.spec.p.floors,40);assert.equal(r.spec.p.w,30);assert.equal(r.spec.p.hack,undefined);assert.ok(!/[<>]/.test(r.say));
 const res=await onRequestPost({request:new Request("https://blackline-cad.org/axo/plan",{method:"POST",headers:{Origin:"https://otro.org"},body:"{}"}),env:{}});assert.equal(res.status,403);
});
import {PIECES,fresh,cleanPiece,polys,volume,loosen,combine} from "../axo/pieces.mjs";import {toSTEP,readModel} from "../axo/files.mjs";import {sunAt} from "../axo/sun.mjs";import fs from "node:fs";
const V=e=>volume(polys(cleanPiece(e))),near=(a,b,m)=>assert.ok(Math.abs(a-b)<1e-3*Math.max(1,Math.abs(b)),m+" "+a+" ≠ "+b);
test("axo: every piece builds at its limits, turned and tilted, with closed outward solids",()=>{
 for(const [o,T] of Object.entries(PIECES)){if(!T.g)continue;for(const edge of ["def","min","max"])for(const at of [{},{r:33},{rx:20,ry:15}]){const p=Object.fromEntries(T.params.map(q=>[q.key,q.bool||q.opts?q.def:edge==="max"&&q.key==="n"?Math.min(q.max,40):q[edge]])),m=build({type:"blank",extra:[{o,p,...at}]});if(!cleanPiece({o,p,...at})){/* Medidas que no cierran entre sí, como un ojo más ancho que la escalera: se rechazan enteras. */assert.match(o,/^(?:spiral|stair-)/,o);assert.equal(edge,'max',o);assert.equal(m.parts.length,0);continue}assert.ok(m.parts.length,o);for(const s of solids(m.parts))faces(s,v=>assert.ok(v.flat().every(Number.isFinite),o+" "+edge))}if(T.solid)assert.ok(V(fresh(o))>0,o)}
});
test("axo: join, subtract and intersect give exact volumes and nest",()=>{
 const a=fresh("box"),b=fresh("box",{x:1}),B=(op,a,b)=>({o:"bool",op,a,b});near(V(B("join",a,b)),12,"join");near(V(B("cut",a,b)),4,"cut");near(V(B("common",a,b)),4,"common");
 const c=fresh("cylinder",{p:{w:1,h:9},z:-2}),hole=B("cut",a,c);near(V(hole),8-V(fresh("cylinder",{p:{w:1,h:2}})),"hole");near(V(B("cut",hole,fresh("box",{z:1}))),V(hole)/2,"nested");near(V({...a,rep:{n:3,x:5}}),24,"array");near(V({...a,s:2,m:1,rx:30}),64,"scale, mirror and tilt");
});
test("axo: doors and windows find their wall, even turned, and corners close",()=>{
 const m=build({type:"blank",extra:[{o:"wall",r:30,p:{w:5}},{o:"door",x:.5,y:.3},{o:"window",x:-1.3,y:-.75}]});assert.equal(m.stats.doors,1);assert.equal(m.stats.windows,1);assert.equal(m.parts.length,1);
 const c=build({type:"blank",extra:[{o:"wall",p:{w:4},x:2},{o:"wall",p:{w:3},x:4,y:1.5,r:90}]});near(c.bounds.max[0],4.1,"corner");near(c.bounds.min[1],-.1,"corner");
});
test("axo: a parametric model separates into pieces without changing size",()=>{const h=build({type:"house",p:{floors:2}}),l=loosen(h.parts),m=build({type:"blank",p:{w:40,d:40},extra:l});for(let i=0;i<3;i++){near(m.bounds.min[i],h.bounds.min[i],"min");near(m.bounds.max[i],h.bounds.max[i],"max")}assert.equal(m.stats.doors,h.stats.doors);assert.ok(l.some(e=>e.o==="wall"))});
test("axo: STEP writes one closed shell per solid and projects open again",()=>{
 const m=build({type:"blank",extra:[{o:"box"},{o:"cylinder",x:4}]}),s=toSTEP(m);assert.equal((s.match(/MANIFOLD_SOLID_BREP/g)||[]).length,2);const uses=new Map();for(const q of s.matchAll(/ORIENTED_EDGE\('',\*,\*,(#\d+),\.([TF])\.\)/g))uses.set(q[1],(uses.get(q[1])||"")+q[2]);for(const v of uses.values())assert.ok(v==="TF"||v==="FT",v);
 const r=readModel("a.json",new TextEncoder().encode(JSON.stringify({format:"BLACKLINE-AXO-1",...m.spec})).buffer);assert.deepEqual(r.spec.extra,m.spec.extra);const c=readModel("a.3djson",fs.readFileSync("examples/casa-dos-plantas/casa-dos-plantas.3djson"));assert.ok(c.extra.length>=128);assert.throws(()=>readModel("a.stl",new ArrayBuffer(90)));
});
test("axo: the sun is north at noon in Buenos Aires and south in Madrid",()=>{const b=sunAt({hour:12,month:12,lat:-34.6}),m=sunAt({hour:12,month:6,lat:40.4});assert.ok(b.dir[1]>0&&b.alt>76&&b.alt<80);assert.ok(m.dir[1]<0&&m.alt>71&&m.alt<74);assert.ok(sunAt({hour:9,month:3,lat:40}).dir[0]>0);assert.equal(sunAt({hour:1,month:3,lat:40}).up,false)});

test('the guide lists every command and piece of the modeller, in both languages',async()=>{
 const {page,COMMANDS}=await import('../scripts/axo-manual.mjs'),{readFileSync}=await import('node:fs'),{bare}=await import('../scripts/page-meta.mjs');assert.ok(COMMANDS.length>=60);
 for(const [l,f] of [['en','guide'],['es','guia']])assert.equal(bare(readFileSync(new URL('../axo/'+f+'.html',import.meta.url),'utf8')),page(l),'node scripts/axo-manual.mjs');
});
test('dimension, text, smooth curve and ring build and export',async()=>{const {build}=await import('../axo/model.mjs'),{cleanPiece,strokes}=await import('../axo/pieces.mjs');for(const e of [{o:'dim',p:{w:3.5}},{o:'text',txt:'Living 25 m²'},{o:'spline'},{o:'donut'}]){const m=build({type:'blank',extra:[cleanPiece(e)]});assert.ok(m.parts.some(p=>p.own===1),e.o)}assert.ok(strokes('Ñandú 0',1).w>3)});

test('a DXF plan opens at scale and its double lines become walls; a person finds the way in',async()=>{const {planOf,wallsOf}=await import('../axo/plan.mjs'),{route}=await import('../axo/stroll.mjs'),{build}=await import('../axo/model.mjs'),{createRequire}=await import('node:module');const Q=createRequire(import.meta.url)('../cad-dxf-parser.js'),P=globalThis.CAD2DDxfParser||Q;
 const p=planOf(P.parse(fs.readFileSync(new URL('../examples/plantas/vivienda-planta-baja.dxf',import.meta.url),'utf8'),{explodeInserts:true})),w=wallsOf(p.segs);assert.ok(p.w>10.9&&p.w<11.2&&w.length>20&&w.every(q=>q.t>=.06&&q.t<=.46));const R=route(build({type:'house'}));assert.ok(R.pts.length>8)});

test('openings are recognised, and the plan comes back from its own DXF with the same doors and windows',async()=>{const M=await import('../axo/plan.mjs'),{build,solids,faces}=await import('../axo/model.mjs'),{layerOf}=await import('../axo/colors.mjs'),{createRequire}=await import('node:module');const Q=createRequire(import.meta.url)('../cad-dxf-parser.js'),P=globalThis.CAD2DDxfParser||Q;
 const m=build({type:'blank',extra:[{o:'wall',p:{w:8,t:.2,h:2.7}},{o:'door',x:-2,p:{w:.9}},{o:'window',x:1.5,p:{w:1.5}}]}),x=M.toDXF(m,'plan',{layerOf,solids,faces,names:{walls:'Muros',doors:'Puertas',windows:'Ventanas'}}),p=M.planOf(P.parse(x,{explodeInserts:true})),r=M.openingsOf(M.wallsOf(p.segs),p.segs,p.arcs);
 assert.equal(r.walls.length,1);assert.ok(Math.abs(r.walls[0].w-8)<.01);assert.deepEqual(r.openings.map(o=>o.o),['door','window']);assert.ok(Math.abs(r.openings[1].w-1.5)<.01);assert.match(M.toDXF(m,'3d',{layerOf,solids,faces,names:{}}),/3DFACE/)});

test('the AI programme is read safely, and each request becomes its own plan with a door, a bath and every room',async()=>{const {cleanDesign,programOf,draw}=await import('../axo/design.mjs'),{readProgram,onRequestPost}=await import('../functions/axo/plan.js'),{build}=await import('../axo/model.mjs');
 const r=readProgram('```json\n{"design":{"kind":"house","shape":"zig","floors":9,"rooms":[{"t":"living","n":"<b>Estar</b>","a":28},{"t":"nave","a":1e9},{"t":"bath"}]},"say":"ok"}\n```');assert.equal(r.design.floors,2);assert.equal(r.design.rooms[1].t,'other');assert.equal(r.design.rooms[1].a,200);assert.ok(!/[<>]/.test(r.design.rooms[0].n));assert.equal(readProgram('{"design":null}'),null);
 const seen=new Set();for(const q of ['casa en L de 3 dormitorios y 2 baños con pileta','casa compacta de 90 m2 con 2 dormitorios','house with 4 bedrooms, 3 bathrooms and two floors','casa con patio, 5 dormitorios y estudio','monoambiente']){const D=programOf(q),R=draw(D),m=build({type:'blank',extra:R.pieces}),n=o=>R.pieces.filter(p=>p.o===o).length;assert.equal(R.rooms.length,D.rooms.length,q);assert.ok(n('door')>=2&&n('wall')>=4&&n('wc')>=1,q);assert.ok(m.parts.every(p=>!['door','window'].includes(p.k)||p.t!=='wall'));assert.ok(R.pieces.every(p=>[p.x,p.y,p.z,p.r||0].every(Number.isFinite)),q);seen.add(R.pieces.length+'/'+Math.round(R.m2))}assert.equal(seen.size,5);
 const big=draw(cleanDesign({kind:'school',rooms:Array.from({length:12},(_,i)=>({t:i%6?'class':'bath',a:45}))}));assert.ok(big.rooms.length>=12)});

test('a doubtful gap is asked about, and the answer becomes editable pieces',async()=>{const {answerOf}=await import('../axo/plan.mjs'),{build}=await import('../axo/model.mjs'),d={x:1,y:2,w:.95,t:.15,r:90};
 const p=answerOf(d,'puerta 0,80');assert.deepEqual(p.map(q=>q.o),['wall','door']);assert.equal(p[1].p.w,.8);assert.ok(Math.abs(answerOf(d,'window 120')[1].p.w-.93)<1e-6);assert.equal(answerOf(d,'nada').length,0);assert.equal(answerOf(d,'no sé'),null);assert.ok(build({type:'blank',extra:p}).parts.some(q=>q.t==='wall'&&q.openings.some(o=>o.door)))});
test('raised walls meet: broken runs become one wall, corners close and partitions reach the face',async()=>{const {knit}=await import('../axo/plan.mjs'),{walls:W}=knit([{x:-2,y:0,w:3.9,t:.2,r:0},{x:2.05,y:0,w:3.9,t:.2,r:0},{x:4.1,y:1.6,w:3,t:.2,r:90},{x:0,y:1.6,w:2.9,t:.1,r:90}]);assert.equal(W.length,3);const a=W.find(w=>w.t===.2&&w.r===0),b=W.find(w=>w.t===.2&&w.r===90),c=W.find(w=>w.t===.1);assert.ok(Math.abs(a.x+a.w/2-4.1)<1e-6&&Math.abs(b.y-b.w/2)<1e-6&&Math.abs(c.y-c.w/2-.1)<1e-6)});
test('furniture rises with the plan: loose lines by layer and size, blocks by name, and a drawn wall corner closes by itself',async()=>{const {thingsOf}=await import('../axo/plan.mjs'),{build}=await import('../axo/model.mjs');const R=(x,y,w,d,l,s)=>[[x,y,x+w,y,l,s],[x+w,y,x+w,y+d,l,s],[x+w,y+d,x,y+d,l,s],[x,y+d,x,y,l,s]],T=thingsOf([{name:'Cama 2p',layer:'0',parent:-1,rot:0},{name:'x91',layer:'SANITARIOS',parent:-1,rot:0},{name:'puerta 90',layer:'0',parent:-1,rot:0}],[...R(0,0,1.6,2,'0',0),...R(4,0,.38,.65,'SANITARIOS',1),...R(8,0,.9,.9,'0',2)]);assert.deepEqual(T.map(t=>t.k),['bed','wc']);
 const W=build({type:'blank',extra:[{o:'wall',x:0,y:0,p:{w:4,t:.2,h:2.7}},{o:'wall',x:2.1,y:1.6,r:90,p:{w:3,t:.2,h:2.7}}]}).parts.filter(p=>p.t==='wall'),a=W.find(p=>!p.rot);assert.ok(Math.abs(a.x+a.len/2-2.2)<.01,'corner reaches the outer face')});
test("axo plan: a door beside a corner closes its wall, a leaf gives the width, and library names are read",async()=>{
 const P=await import("../axo/plan.mjs"),W=(a,b,c,d)=>[[a,b,c,b,"A-WALL"],[a,d,c,d,"A-WALL"]],V=(a,b,c,d)=>[[a,b,a,d,"A-WALL"],[c,b,c,d,"A-WALL"]];
 const S=[...W(0,0,8,.2),...W(0,5,8,5.2),...V(0,0,.2,5.2),...V(7.8,0,8,5.2),...W(1.1,2.5,3.5,2.65),...W(5.2,2.5,7.8,2.65)];
 const R=P.openingsOf(P.wallsOf(S),S,[[.2,2.57,.85],[3.6,2.57,.75]]),D=R.openings.filter(o=>o.o==="door").sort((a,b)=>a.x-b.x);assert.equal(D.length,2);assert.ok(D[0].x>.2&&D[0].x<1.1&&Math.abs(D[0].w-.9)<.05);assert.ok(Math.abs(D[1].w-.815)<.03&&D[1].x<4.2);
 const mid=R.walls.filter(w=>w.r<1&&Math.abs(w.y-2.575)<.05);assert.equal(mid.length,1);assert.ok(mid[0].w>7.5);
 const box=(id,x,y,w,h,l)=>[[x,y,x+w,y,l,id],[x+w,y,x+w,y+h,l,id],[x+w,y+h,x,y+h,l,id],[x,y+h,x,y,l,id]],I=(name)=>({name,layer:"A",parent:-1,rot:0});
 const T=P.thingsOf([I("ARQ · Mesada (largo variable)"),I("ARQ · Cocina de pie"),I("ARQ · Bacha simple + escurridor"),I("ARQ · Mesa comedor 4 personas")],[...box(0,0,0,.6,.6,"K"),...box(1,.6,0,.6,.6,"K"),...box(2,1.2,0,.8,.6,"K"),...box(3,3,3,1.2,1.8,"F")]);
 assert.deepEqual(T.map(t=>t.k),["kitchen","dining"]);assert.ok(Math.abs(T[0].w-2)<.01);
});
test("axo check: it fixes what is certain and points at what is not",async()=>{
 const {review,report,label}=await import("../axo/check.mjs"),w=(x,y,l,r)=>({x,y,w:l,t:.2,r}),R=()=>({walls:[w(4,0,8,0),w(4,5,8,0),w(0,2.5,5,90),w(8,2.5,5,90),w(4,2.5,5,90)],glass:[],doubts:[],things:[{o:"wardrobe",x:4,y:1,p:{}}],openings:[{o:"door",x:2,y:0,r:0,w:.9},{o:"window",x:2.1,y:0,r:0,w:1.2},{o:"window",x:7.8,y:5,r:0,w:1.2}]});
 const r=review({arcs:[[4,3,.85]]},R());assert.equal(r.openings.length,2);assert.deepEqual(r.review.fixed.map(f=>f.k).sort(),["inside","moved","twice"]);assert.deepEqual(r.review.issues.map(i=>i.k).sort(),["door","room"]);const room=r.review.issues.find(i=>i.k==="room");assert.ok(room.x>5&&Math.abs(room.v-18.2)<1);
 assert.ok(r.openings.every(o=>o.x+o.w/2<=8));assert.match(report(r,(a,b)=>b),/3 correcciones.*1 local sin puerta, 1 puerta dibujada/);assert.match(label(room,a=>a),/Room without a door/);
 const ok=R();ok.openings=[{o:"door",x:2,y:0,r:0,w:.9},{o:"door",x:4,y:2,r:90,w:.8}];ok.things=[];assert.equal(report(review({arcs:[]},ok),a=>a),"Automatic check: nothing pending.");
});
test("axo openings: a style changes one opening or all of them, and keeps its size",async()=>{
 const {build,solids}=await import("../axo/model.mjs"),{WINDOWS,DOORS}=await import("../axo/leaves.mjs"),{volume}=await import("../axo/pieces.mjs"),{openingAt,restyle}=await import("../axo/openings.js");
 const ex=[{o:"wall",x:0,y:0,p:{w:8}},{o:"window",x:-2,y:0,p:{w:1.2}},{o:"window",x:2,y:0,p:{w:1.2}},{o:"door",x:0,y:0,p:{}}],mk=extra=>build({type:"blank",ground:"none",extra}),m=mk(ex);
 const hit=openingAt(m.parts,[-2,-.1,1.4]);assert.equal(hit.o.own,2);assert.equal(openingAt(m.parts,[-3.6,-.1,1.4]),null);
 const one=mk(restyle(m.spec.extra,hit,"arch",false)).spec.extra;assert.deepEqual(one.map(e=>e.p.st),[undefined,"arch","panes","plain"]);assert.equal(one[1].p.w,1.2);
 assert.deepEqual(restyle(m.spec.extra,hit,"grid",true).map(e=>e.p.st),[undefined,"grid","grid","plain"]);
 for(const [o,L] of [["window",WINDOWS],["door",DOORS]])for(const [st] of L){const s=solids(mk([ex[0],{o,x:0,y:0,p:{st}}]).parts);assert.ok(s.some(p=>p.k===o),st);assert.ok(s.filter(p=>p.t==="mesh").every(p=>volume(p.polys)>0),st)}
 const own=mk([{o:"wall",x:0,y:0,p:{w:6},op:[{at:-1,w:1,h:1,sill:1},{at:1,w:1,h:1,sill:1}]}]),h=openingAt(own.parts,[1,0,1.5]);assert.deepEqual(restyle(own.spec.extra,h,"sliding",false)[0].op.map(o=>o.st),[undefined,"sliding"]);
});
test("axo guide: the layer names it recommends are the ones the program reads",async()=>{
 const {readFileSync}=await import("node:fs"),{planOf,raiseOf}=await import("../axo/plan.mjs"),box=l=>[[0,0,8,6],[.2,.2,7.8,5.8]].flatMap(([a,b,c,d])=>[[a,b,c,b],[c,b,c,d],[c,d,a,d],[a,d,a,b]]).map(q=>({type:"line",a:{x:q[0],y:q[1]},b:{x:q[2],y:q[3]},layer:l})),walls=l=>raiseOf(planOf({entities:box(l),layers:[{name:l}],units:6})).walls.length;
 for(const f of ["guide.html","guia.html"]){const rows=[...readFileSync(new URL("../axo/"+f,import.meta.url),"utf8").split('id="prepare"')[1].split("</table>")[0].matchAll(/<tr><td>[^<]*<\/td><td>([^<]*)/g)].map(m=>m[1].split(", "));assert.equal(rows.length,6);for(const l of rows[0])assert.equal(walls(l),4,l);for(const l of rows[5])assert.throws(()=>walls(l),/bad/,l)}
});
test("axo exchange: a BIM wall comes back with its measurements, door and window",async()=>{
 const {toPieces,toRecords,holesOf,toDAE}=await import("../axo/bim.mjs"),{build,solids,faces}=await import("../axo/model.mjs");
 const m=build({type:"blank",ground:"none",extra:[{o:"wall",x:0,y:0,r:30,p:{w:6}},{o:"door",x:-1.3,y:-.75,r:30,p:{}},{o:"window",x:1.3,y:.75,r:30,p:{}},{o:"column",x:5,y:0,p:{s:"square"}},{o:"slab",x:0,y:0,z:-.2,p:{}},{o:"sphere",x:9,y:0,p:{}}]});
 const as=()=>{const by=new Map();for(const p of solids(m.parts)){const id=p.own||p.g;if(!by.has(id))by.set(id,{id,cls:/wall|door|window|column|slab/.test(p.k)?p.k:null,name:"x",meshes:[]});const T=[];faces(p,v=>{for(let i=1;i+1<v.length;i++)T.push([v[0],v[i],v[i+1]].map(q=>[q[0]+4e5,q[1]+3e5,q[2]]))});by.get(id).meshes.push({tris:T,rgb:0xffffff,alpha:1})}return [...by.values()]};
 const r=toPieces(as());assert.deepEqual(r.counts,{doors:1,windows:1,walls:1,columns:1,slabs:1,shapes:1});const w=r.extra.find(e=>e.o==="wall");assert.ok(Math.abs(w.p.w-6)<.01&&Math.abs(w.p.t-.2)<.01&&w.r%180>29.9&&w.r%180<30.1);assert.ok(Math.abs(r.moved[0]-4e5)<20);
 const again=build({type:"blank",ground:"none",extra:r.extra});assert.equal(again.stats.doors,1);assert.equal(again.stats.windows,1);
 const n=toRecords(as());assert.deepEqual(n.records.find(q=>q.type==="wall").openings.map(o=>o.kind).sort(),["door","window"]);assert.equal(n.used.size,4);
 assert.equal(holesOf([[[0,0],[4,0],[2,3]]],0,4,0,3),null);assert.match(toDAE(m),/<node id="n1" name="Wall 1">[\s\S]*Z_UP|Z_UP[\s\S]*name="Wall 1"/);
});

test("axo bar: plan requests go to ArqAssist and volumes, furniture and edits stay in Axo",async()=>{
 const {readFileSync}=await import("node:fs"),{isPlanRequest,why}=await import("../axo/assist.js");
 for(const f of ["guide.html","guia.html"]){const rows=[...readFileSync(new URL("../axo/"+f,import.meta.url),"utf8").split('id="ask"')[1].split("</table>")[0].matchAll(/<code>([^<]*)/g)].map(m=>m[1]);assert.equal(rows.length,5);for(const q of rows)assert.ok(isPlanRequest(q),q)}
 for(const q of ["torre girada de 24 pisos","twisted tower, 24 floors","una mesa para 6","más alta","agregá un dormitorio","bloque con patio","kitchen 5 × 4 m"])assert.ok(!isPlanRequest(q),q);
 assert.equal(why(Error("Worker failed")),"");assert.match(why(Error("Indicá ancho × profundidad del salón.")),/ancho/);
 assert.match(readFileSync(new URL("../cad-arq-pro.js",import.meta.url),"utf8"),/CAD2D_ARQ_BRIDGE=Object\.freeze/);assert.match(readFileSync(new URL("../index.html",import.meta.url),"utf8"),/indexedDB[^\n]*arqBridge/);
});
test("axo plans: short piers between a door and a window are kept, and a bed with side tables is a bed",async()=>{
 const {planOf,raiseOf}=await import("../axo/plan.mjs"),L=(a,b,c,d,layer="A-WALL")=>({type:"line",a:{x:a,y:b},b:{x:c,y:d},layer});
 const E=[L(0,0,.35,0),L(.35,0,2,0),L(0,.15,2,.15)];for(const [a,b] of [[2.8,3],[4.2,8]])E.push(L(a,0,b,0),L(a,.15,b,.15),L(a,0,a,.15));E.push(L(0,6,8,6),L(.15,5.85,7.85,5.85),L(0,0,0,6),L(.15,.15,.15,5.85),L(8,0,8,6),L(7.85,.15,7.85,5.85),L(3,.05,4.2,.05,"A-WIND"),L(3,.1,4.2,.1,"A-WIND"));
 const R=raiseOf(planOf({entities:E,unitCode:6}));assert.ok(R.openings.some(o=>Math.abs(o.w-1.2)<.05),"window beside the 20 cm pier");
});

test("rooms: enclosed spaces get their useful area and a name from what is inside",async()=>{
 const {roomsOf,axesOf}=await import("../axo/rooms.mjs"),W=(x,y,r,w)=>({x,y,r,w,t:.2});
 const R=roomsOf([W(4,0,0,8.2),W(4,5,0,8.2),W(0,2.5,90,5.2),W(8,2.5,90,5.2),W(5,2.5,90,5)],[{x:2,y:2,n:"Cama doble"},{x:6.5,y:2,n:"Inodoro"}]);
 assert.deepEqual(R.map(r=>r.name.en).sort(),["Bathroom","Bedroom"]);const b=R.find(r=>r.name.es==="Dormitorio"),t=R.find(r=>r.name.es==="Baño");
 assert.ok(Math.abs(b.area-4.8*4.8)<.7,b.area);assert.ok(Math.abs(t.area-2.8*4.8)<.6,t.area);assert.equal(R.at(2,2),b);assert.equal(R.at(20,2),null);assert.ok(Math.abs(R.covered-8.2*5.2)<1.2,R.covered);
 assert.deepEqual(axesOf([W(4,0,0,8),W(0,2,90,4),W(8,2,90,4)]),{x:[0,8],y:[0]});
});

test("house data: areas, openings and rooms measured on the pieces; blocks read as one named object",async()=>{
 const {build}=await import("../axo/model.mjs"),{readHouse,toCSV}=await import("../axo/ficha.mjs"),W=(x,y,r,w)=>({o:"wall",x,y,r,p:{w,t:.2,h:2.7}});
 const m=build({type:"blank",ground:"none",extra:[W(4,0,0,8.2),W(4,5,0,8.2),W(0,2.5,90,5.2),W(8,2.5,90,5.2),W(5,2.5,90,5),{o:"door",x:2,y:0,r:0,p:{w:.9,h:2.1}},{o:"window",x:2.5,y:5,r:0,p:{w:1.5,h:1.2,sill:.9}},{o:"bed",x:2,y:2,r:0,p:{}},{o:"wc",x:6.5,y:2,r:0,p:{}}]}),D=readHouse(m,m.spec);
 assert.equal(D.levels.length,1);assert.equal(D.bedrooms,1);assert.equal(D.bathrooms,1);assert.equal(D.doors,1);assert.equal(D.windows,1);assert.ok(Math.abs(D.glass-1.8)<.01);assert.ok(Math.abs(D.covered-8.2*5.2)<1.2);
 const b=D.levels[0].rooms.find(r=>r.name.en==="Bedroom");assert.ok(Math.abs(b.glass-1.8)<.01);assert.equal(b.doors,1);assert.match(toCSV(D,(a,b)=>a,v=>v.toFixed(2)),/"Bedroom";"4\.80 × 4\.80";"23\.04"/);
 assert.equal(readHouse(build({type:"blank",extra:[W(0,0,0,4)]}),{extra:[]}),null);
 const {planOf,asBlock,looseThings}=await import("../axo/plan.mjs"),R=(a,b,c,d)=>[[a,b,c,b],[c,b,c,d],[c,d,a,d],[a,d,a,b]].map(q=>({type:"line",a:{x:q[0],y:q[1]},b:{x:q[2],y:q[3]},layer:"0"}));
 const T=looseThings(planOf(asBlock({entities:[...R(0,0,1.6,2),...R(.2,1.4,.7,1.9)],unitCode:6},"Cama 160")));assert.equal(T.length,1);assert.equal(T[0].o,"bed");
});

test('3D block palette: every block unpacks at its size, builds, and survives a saved project',async()=>{const fs=await import('node:fs'),{unpack,parts,simplify,count,trisOf,openGLB}=await import('../axo/convert.mjs'),K=await import('../axo/kit.mjs'),{cleanPiece}=await import('../axo/pieces.mjs'),R=new URL('../axo/blocks3d/',import.meta.url),J=JSON.parse(fs.readFileSync(new URL('index.json',R)));assert.ok(J.items.length>=250);assert.equal(new Set(J.items.map(i=>i.id)).size,J.items.length);const bins={};
 for(const i of J.items){assert.match(i.id,/^[a-z0-9-]{1,60}$/);bins[i.cat]||=(b=>new Uint16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))(fs.readFileSync(new URL(i.cat+'.bin',R)));assert.ok(fs.existsSync(new URL(i.cat+'.webp',R)));const n=i.head.reduce((a,h)=>a+(h[1]+h[2])*3,0),by=unpack(i,bins[i.cat].subarray(i.o,i.o+n));assert.equal(count(by),i.n);const z=[...by.values()].flat(2).map(v=>v[2]);assert.ok(Math.abs(Math.max(...z)-i.h)<.01*Math.max(1,i.h)&&Math.min(...z)>-.01,i.id);K.keep(i.id,by)}
 const e=cleanPiece(JSON.parse(JSON.stringify(cleanPiece({o:'kit',id:'sofa',n:'Sofa',x:2,s:2}))));assert.equal(e.id,'sofa');assert.equal(cleanPiece({o:'kit',id:'../x'}),null);const m=build({type:'blank',ground:'none',extra:[e]});assert.ok(m.parts.length&&toCAD(m).records.length&&toSTL(m));assert.deepEqual(K.missing([e,{o:'kit',id:'nope'}]),['nope']);
 const grid=[];for(let x=0;x<60;x++)for(let y=0;y<60;y++)grid.push([[x,y,0],[x+1,y,0],[x,y+1,0]],[[x+1,y,0],[x+1,y+1,0],[x,y+1,0]]);assert.ok(count(simplify(new Map([[1,grid]]),900))<=900);assert.equal(parts(new Map([[1,grid.slice(0,2)]])).length,1)});
test('3D models from other programs: OBJ with its colours, and one that lies down stands up',async()=>{const {readOBJ,stand}=await import('../axo/bring.mjs'),by=readOBJ('usemtl W\nv 0 0 0\nv 1 0 0\nv 0 2 0\nf 1 2 3','newmtl W\nKd 0.6 0.4 0.2');assert.deepEqual([...by.keys()],[1]);const g=stand({parts:[{polys:[[[0,0,0],[1,0,0],[0,2,0]]]}]});assert.equal(Math.max(...g.parts[0].polys[0].map(v=>v[2])),2)});

test('film: people walk without crossing walls, stop, give way, and the MP4 index adds up',async()=>{const {crowd,ajar}=await import('../axo/stroll.mjs'),{mp4}=await import('../axo/mp4.mjs'),W=(x,y,r,w,op=[])=>({o:'wall',x,y,r,p:{w,t:.2,h:2.7},op}),D=at=>({at,w:.9,h:2.1,sill:0,door:true}),m=build({type:'blank',ground:'none',extra:[W(0,-4,0,8,[D(-2)]),W(0,4,0,8),W(-4,0,90,8),W(4,0,90,8),W(0,0,90,8,[D(1)])]}),C=crowd(m,4);assert.equal(C.people.length,4);let moved=0,rest=0;const was=C.people.map(p=>[p.x,p.y]);
 for(let i=0;i<1500;i++){C.step(1/30);C.people.forEach((p,j)=>{const d=Math.hypot(p.x-was[j][0],p.y-was[j][1]);assert.ok(d<.2||p.s<.1,'no jumps');d>.001?moved++:rest++;if(Math.abs(p.x)<.12&&Math.abs(p.y)<3.9)assert.ok(Math.abs(p.y-1)<.6,'crosses the middle wall only at its door: '+p.y);was[j]=[p.x,p.y]})}assert.ok(moved>1500&&rest>100);assert.ok(C.draw().parts.length>=4*8);for(const q of C.draw().parts)for(const t of q.polys)assert.ok(t.flat().every(Number.isFinite));
 const o=ajar(m);assert.equal(o.parts.length,m.parts.length+2);assert.ok(o.parts.filter(p=>p.t==='wall').every(w=>w.openings.every(q=>!q.door)));assert.ok(m.parts.some(w=>w.openings?.some(q=>q.door)),'the model itself does not change');
 const f=mp4({frames:[{data:new Uint8Array(5),key:true},{data:new Uint8Array(7)}],desc:new Uint8Array([1,2,3]),width:64,height:48,fps:30}),v=new DataView(f.buffer),kids={};let at=0;while(at<f.length){const n=v.getUint32(at);kids[String.fromCharCode(...f.slice(at+4,at+8))]=[at,n];at+=n}assert.equal(at,f.length);assert.deepEqual(Object.keys(kids),['ftyp','moov','mdat']);const s=Buffer.from(f).indexOf('stco');assert.equal(v.getUint32(s+12),kids.mdat[0]+8)});

test('section lid: every cut wall closes without holes, a tube stays a ring',async()=>{const {caps}=await import('../axo/caps.mjs'),{cleanPiece}=await import('../axo/pieces.mjs'),area=L=>L.reduce((s,{tri:[a,b,c]})=>{const u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]);return s+Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2},0),fan=q=>q.slice(2).map((_,i)=>[0,i+1,i+2]);
 const w=op=>build({type:'blank',ground:'none',extra:[cleanPiece({o:'wall',p:{w:4,t:.2,h:2.7},op})]}),door=[{at:0,w:1,h:2.1,sill:0,door:true}];assert.ok(Math.abs(area(caps(w([]).parts,[0,0,1],1.2,fan))-.8)<.005);const cut=area(caps(w(door).parts.filter(p=>p.k==='wall'||p.t==='wall'),[0,0,1],2.4,fan));assert.ok(Math.abs(cut-.8)<.01,'over the door the wall is whole: '+cut);assert.ok(Math.abs(area(caps(w([]).parts,[1,0,0],0,fan))-.54)<.005);
 let holes=0;caps(build({type:'blank',ground:'none',extra:[cleanPiece({o:'tube'})]}).parts,[0,0,1],1,(q,h)=>{holes+=h.length;return []});assert.equal(holes,1)});

test('detailed models: only files listed by the library are served, and Spanish words find English names',async()=>{const {onRequestGet:f}=await import('../functions/blocks/polyhaven.js'),{wide}=await import('../axo/fine.mjs'),{cleanPiece}=await import('../axo/pieces.mjs'),was=globalThis.fetch,idx={gltf:{'1k':{gltf:{url:'https://dl.polyhaven.org/a.gltf',size:9,include:{'x.bin':{url:'https://dl.polyhaven.org/x.bin',size:9},'y.bin':{url:'https://example.com/y',size:9}}}}}};globalThis.fetch=async u=>new Response(String(u).includes('api.polyhaven.com/files')?JSON.stringify(idx):'ok');
 try{const s=async q=>(await f({request:{url:'https://x/blocks/polyhaven?'+q}})).status;assert.equal(await s('model=A_1'),200);assert.equal(await s('model=A_1&file=x.bin'),200);assert.equal(await s('model=A_1&file=y.bin'),502);assert.equal(await s('model=A_1&file=../x'),400);assert.equal(await s('model=A_1&file=constructor'),404);assert.equal(await s('model=../x'),400)}finally{globalThis.fetch=was}
 assert.ok(wide('sillon').includes('armchair')&&wide('sillas').includes('chair'));assert.equal(cleanPiece({o:'kit',id:'ph:ArmChair_01'}).id,'ph:ArmChair_01');assert.equal(cleanPiece({o:'kit',id:'ph:../a'}),null)});

test('detailed furniture: every simple piece has its detailed twin with the same width and depth, and it can be turned off',async()=>{const fs=await import('node:fs'),{unpack}=await import('../axo/convert.mjs'),K=await import('../axo/kit.mjs'),M=await import('../axo/model.mjs'),R=new URL('../axo/blocks3d/',import.meta.url),J=JSON.parse(fs.readFileSync(new URL('index.json',R))),b=fs.readFileSync(new URL('home.bin',R)),D=new Uint16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
 for(const id of M.RICH_KIT){const i=J.items.find(i=>i.id===id);assert.ok(i,id);K.keep(id,unpack(i,D.subarray(i.o,i.o+i.head.reduce((a,h)=>a+(h[1]+h[2])*3,0))))}
 const box=(o,p)=>M.build({type:'blank',ground:'none',extra:[{o,p}]}).bounds;try{/* Muebles y cocina tienen su propio dibujo moderno; el doble detallado queda para estos artefactos. */for(const [o,p] of [['bidet',{}],['shower',{}],['wc',{}]]){M.RICH.on=false;const a=box(o,p),n=M.build({type:'blank',ground:'none',extra:[{o,p}]}).parts.length;M.RICH.on=true;const q=M.build({type:'blank',ground:'none',extra:[{o,p}]}),c=q.bounds;assert.ok(q.parts.some(v=>v.rich),o);for(const i of [0,1])if(o!=='bed')assert.ok(Math.abs((c.max[i]-c.min[i])-(a.max[i]-a.min[i]))<.03,o+i);M.RICH.on=false;assert.equal(M.build({type:'blank',ground:'none',extra:[{o,p}]}).parts.length,n)}}finally{M.RICH.on=false}});

test('open house: the outside walls between the camera and the rooms turn off, the rest keep a filled cut, and it changes with the side',async()=>{const {openHouse,openKey,outer}=await import('../axo/abierta.mjs'),W=(x,y,r,w)=>({o:'wall',x,y,r,p:{w,t:.2,h:2.7}}),m=build({type:'blank',ground:'none',extra:[W(0,-3,0,8.2),W(0,3,0,8.2),W(-4,0,90,5.8),W(4,0,90,5.8),W(0,0,90,5.8)]}),w=q=>q.parts.filter(p=>p.t==='wall');
 assert.equal(outer(m.parts).length,4);const a=openHouse(m,35),b=openHouse(m,215);assert.equal(w(a).length,3);assert.ok(!w(a).some(p=>p.y<-2.9||p.x>3.9));assert.ok(!w(b).some(p=>p.y>2.9||p.x<-3.9));assert.ok(w(a).some(p=>Math.abs(p.x)<.1&&Math.abs(p.y)<.1));assert.ok(a.parts.filter(p=>p.cut).length>=5);assert.notEqual(openKey(m,35),openKey(m,215));assert.equal(openKey(m,35),openKey(m,50));assert.equal(w(m).length,5)});
