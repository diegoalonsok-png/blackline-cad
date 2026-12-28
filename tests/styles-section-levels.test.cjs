'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let sourceSlabs,sourceDatum,levelReference,slabProfiles,read,interiorModel,interiorSheet;
globalThis.window=globalThis;
vm.runInThisContext(readFileSync(path.join(__dirname,'../cad-dxf-parser.js'),'utf8'));
test.before(async()=>{({sourceSlabs,sourceDatum,levelReference,slabProfiles}=await import('../styles/section-levels.mjs'));({read}=await import('../styles/engine.mjs'));({interiorModel,interiorSheet}=await import('../styles/interior.mjs'))});
const P=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]],poly=(layer,points)=>({type:'polyline',closed:true,layer,pts:points.map(([x,y])=>({x,y}))}),base=P(0,0,8,6),hole=P(3,2,5,4);
const raw=(layer,P,z,th)=>[0,'SECTION',2,'ENTITIES',0,'LWPOLYLINE',8,layer,70,1,90,P.length,38,z,39,th,...P.flatMap(([x,y])=>[10,x,20,y]),0,'ENDSEC',0,'EOF'].join('\n')+'\n';
const ref=(b,text)=>({p:[(b[0]+b[2])/2,(b[1]+b[3])/2],s:[text]});
test('Styles uses explicit DXF slab footprint and raw thickness only from the correct closed model-space layer, preserving holes',()=>{
 const d={entities:[poly('A-LOSA',base),poly('A-LOSA-HUECO',hole),poly('A-LOSA-COTAS',base),poly('A-PIso',base),{...poly('A-LOSA',base),closed:false}],layers:[]};
 const slabs=sourceSlabs(d,{k:1,c:[0,0]},raw('A-LOSA',base,-.24,.24));
 assert.equal(slabs.length,2);assert.equal(slabs[0].thickness,.24);assert.equal(slabs[0].base,-.24);assert.equal(slabs[0].top,0);assert.equal(slabs[1].role,'void');
 const S={box:[0,0,8,6],texts:[ref([0,0,8,6],'NPT ±0.00 m')],slabs,rooms:[],pieces:[]};
 const q=slabProfiles(S,{local:p=>p,w:8,d:6,near:3,height:2.7,footprintLoops:[base],footprintVoids:[],roomWhole:true});
 assert.equal(q.source,true);assert.deepEqual(q.profiles.map(p=>[p.a,p.b,p.z0,p.z1,p.basis]),[[0,3,-.24,0,'source-z'],[5,8,-.24,0,'source-z']]);
 const unknown=sourceSlabs(d,{k:1,c:[0,0]},null);assert.equal(unknown[0].thickness,undefined);
 const u=slabProfiles({...S,slabs:unknown},{local:p=>p,w:8,d:6,near:3,height:2.7,footprintLoops:[base],footprintVoids:[],roomWhole:true,assumedThickness:.28});
 assert.ok(u.profiles.every(p=>p.z0===-.28&&p.z1===0&&p.basis==='source-outline'));
 const altered=raw('A-LOSA',base,-.24,.24).replace('70\n1','70\n0');assert.equal(sourceSlabs(d,{k:1,c:[0,0]},altered)[0].thickness,undefined,'open source DXF record is not slab geometry');
});
test('Styles indicative section slabs stay on the real L footprint and do not invent a roof or cover upstairs stair openings',()=>{
 const left=P(0,0,3,6),lower=P(3,0,8,3),S={box:[0,0,8,6],slabs:[],pieces:[],rooms:[]};
 const opts={local:p=>p,w:8,d:6,near:4,height:2.70,footprintLoops:[left,lower],footprintVoids:[],roomWhole:true,assumedThickness:.20};
 const q=slabProfiles(S,opts);assert.deepEqual(q.profiles,[{a:0,b:3,z0:-.2,z1:0,basis:'indicative'}]);
 const upper=slabProfiles({...S,activeLevel:{rank:1,z:2.9,box:S.box},rooms:[{name:{es:'Escalera'},spans:[{x0:1,x1:2,y0:3,y1:5}]}]},opts);
 assert.deepEqual(upper.profiles.map(x=>[x.a,x.b]),[[0,1],[2,3]]);
 const room=slabProfiles(S,{...opts,roomWhole:false});assert.ok(room.profiles.some(q=>q.z0===2.7&&Math.abs(q.z1-2.9)<1e-9));
 const none=slabProfiles(S,{...opts,footprintLoops:[]});assert.deepEqual(none.profiles,[]);
});
test('Styles spot-level reference is sourced, local, estimated, or manually chosen without treating a floor rank as measured elevation',()=>{
 const b=[0,0,8,6],S={box:b,texts:[ref(b,'N.P.T. +3,20 m')]};
 assert.equal(sourceDatum(S),3.2);assert.deepEqual(levelReference(S,null),{value:3.2,basis:'source'});
 assert.deepEqual(levelReference({box:b,texts:[ref(b,'Level 1')]},null),{value:0,basis:'reference'});
 const upper={box:b,activeLevel:{rank:1,z:2.9,box:b},texts:[]};assert.deepEqual(levelReference(upper,null),{value:2.9,basis:'model'});
 assert.deepEqual(levelReference(upper,0),{value:0,basis:'manual'});assert.deepEqual(levelReference(upper,-.45),{value:-.45,basis:'manual'});
 assert.equal(sourceDatum({...S,texts:[...S.texts,ref(b,'NPT 0.00')]}),null);
});
test('Styles section slab layer and spot-level marks are independent, off restores exact sheet, assumed dimensions are labeled, source not altered',()=>{
 const raw=readFileSync(path.join(__dirname,'../styles/example.dxf'),'utf8'),S=read(window.CAD2DDxfParser.parse(raw,{explodeInserts:true,tagBlocks:true}),null,{rawDXF:raw}),d=interiorModel(S),before=JSON.stringify(d.extra);
 for(const perspectivePlan of [false,true]){const f=opts=>interiorSheet(d,{look:'warmstudy',es:true,enhanced:true,room:d.rooms.length-1,side:0,cut:0,perspectivePlan,...opts});
  const off=f({}),slab=f({showSlabs:true,slabThickness:.26}),lev=f({levelMarks:true,levelDatum:-.45}),both=f({showSlabs:true,levelMarks:true,levelDatum:-.45,slabThickness:.26,dimensions:false});
  assert.doesNotMatch(off.svg,/data-section-slabs|data-section-level-marks/);assert.ok(slab.slabCount>0);assert.match(slab.svg,/data-section-slabs="true"/);assert.doesNotMatch(slab.svg,/data-section-level-marks/);
  assert.match(slab.svg,/Losa indicativa · supuesta 0,26 m|Contorno de losa DXF · espesor supuesto 0,26 m|Losa DXF/);
  assert.match(lev.svg,/data-section-level-marks="true"/);assert.doesNotMatch(lev.svg,/data-section-slabs/);
  assert.match(both.svg,/data-level-mark="floor" data-level-elevation-m="-0.45" data-level-basis="manual"/);assert.match(both.svg,/NPT −0,45 m/);assert.match(both.svg,/Altura elegida \(supuesta\)/);
  assert.match(both.svg,/data-section-slab="true"/);assert.match(both.svg,/data-section-mark="A–A"/);assert.match(both.svg,/data-real-floor="section"/);
  assert.equal(f({showSlabs:false,levelMarks:false,levelDatum:-.45,slabThickness:.26}).svg,off.svg);
 }
 assert.equal(JSON.stringify(d.extra),before);
});

test('A cut with no supported slab outline does not invent one',()=>{
 const raw=readFileSync(path.join(__dirname,'../assets/ambientes/v1/amb-cocina-09.dxf'),'utf8'),S=read(window.CAD2DDxfParser.parse(raw,{explodeInserts:true,tagBlocks:true}),null,{rawDXF:raw}),d=interiorModel(S);
 const result=interiorSheet(d,{look:'warmstudy',es:true,enhanced:true,cut:35,showSlabs:true});
 assert.equal(result.slabCount,0);assert.doesNotMatch(result.svg,/data-section-slab="true"/);assert.match(result.svg,/No hay contorno de losa en este corte/);
});

test('Whole-dwelling indicative top cover follows measured interior spans; requested overhang extends exterior edges only and explicit DXF overhang is retained',()=>{
 const b=[0,0,8,6],span=(x0,y0,x1,y1)=>({x0,y0,x1,y1}),rooms=[{name:{es:'Estar'},spans:[span(.20,.20,7.80,2.8)]},{name:{es:'Dormitorio'},spans:[span(.2,2.8,2.8,5.8)]},{name:{es:'Patio'},spans:[span(3,3,8,6)]},{name:{es:'Escalera'},spans:[span(1,3,2,5)]}],S={box:b,slabs:[],pieces:[],rooms};
 const opts={local:p=>p,w:8,d:6,near:0,height:2.7,footprintLoops:[P(0,0,8,3),P(0,3,3,6)],footprintVoids:[],roomWhole:true,floorOverhang:.20,roofOverhang:.10};
 const q=slabProfiles(S,opts).profiles,lower=q.filter(x=>x.z1===0),upper=q.filter(x=>x.basis==='indicative-roof');
 assert.deepEqual(lower.map(x=>[x.a,x.b]),[[-.2,8.2]]);assert.deepEqual(upper.map(x=>[x.a,x.b]),[[-.1,8.1]]);assert.equal(upper[0].z0,2.7);
 const patio=slabProfiles(S,{...opts,near:4}).profiles.filter(x=>x.basis==='indicative-roof');
 assert.deepEqual(patio.map(x=>[x.a,x.b]),[[-.1,1],[2,2.8]],'no roof over patio/void or across stairs and no internal eave into void');
 const explicit={box:b,rooms:[],pieces:[],texts:[ref(b,'NPT 0.00')],slabs:[{role:'slab',points:P(-.40,0,8.30,6),box:[-.4,0,8.3,6],thickness:.2,base:-.2,top:0,explicitZ:true}]};
 const e=slabProfiles(explicit,{...opts,floorOverhang:.70,roofOverhang:.70,near:2}).profiles;
 assert.equal(e.length,1);assert.equal(e[0].basis,'source-z');assert.ok(Math.abs(e[0].a+.4)<1e-8&&Math.abs(e[0].b-8.3)<1e-8,'real DXF overhang survives and illustrative controls do not alter it');
});

test('Indicative roof and floor meet actual exterior wall faces at front/offset/rotated cuts; no fabricated connection over a patio',()=>{
 const W=(x,y,w,t,r)=>({x,y,w,t,r}),R=(x0,y0,x1,y1)=>({x0,y0,x1,y1}),name={es:'Estar'},S={box:[0,0,8,3],slabs:[],rooms:[{name,spans:[R(.2,.2,7.8,2.8)]}],pieces:[P(0,0,.4,.2),P(2,0,8,.2)],raised:{walls:[W(4,.1,8,.2,0),W(.1,1.5,3,.2,90),W(7.9,1.5,3,.2,90),W(4,2.9,8,.2,0)]}},local=p=>p;
 const opts={local,w:8,d:3,near:0,height:2.7,footprintLoops:[P(.2,.2,7.8,2.8)],footprintVoids:[],roomWhole:true,assumedThickness:.2},fmt=z=>z.profiles.map(p=>[+p.a.toFixed(5),+p.b.toFixed(5),p.basis]);
 for(const near of [0,.7,2.2])assert.deepEqual(fmt(slabProfiles(S,{...opts,near})),[[0,8,'indicative'],[0,8,'indicative-roof']],'both slabs reach measured outer wall faces without default overhang');
 assert.deepEqual(fmt(slabProfiles(S,{...opts,floorOverhang:.2,roofOverhang:.1})),[[-.2,8.2,'indicative'],[-.1,8.1,'indicative-roof']]);
 const rotate=p=>[3-p[1],p[0],p[2]],turned={...opts,local:rotate,w:3,d:8,footprintLoops:opts.footprintLoops.map(L=>L.map(rotate))};
 assert.deepEqual(fmt(slabProfiles(S,{...turned,near:1.4})),[[0,3,'indicative'],[0,3,'indicative-roof']],'a rotated actual wall width is used');
 const patio={box:[0,0,8,3],slabs:[],pieces:[],rooms:[{name,spans:[R(.2,.2,2.8,2.8),R(5.2,.2,7.8,2.8)]},{name:{es:'Patio'},spans:[R(3,0,5,3)]}],raised:{walls:[W(.1,1.5,3,.2,90),W(2.9,1.5,3,.2,90),W(5.1,1.5,3,.2,90),W(7.9,1.5,3,.2,90),W(4,.1,8,.2,0)]}};
 const split=slabProfiles(patio,{...opts,near:0,footprintLoops:[P(.2,.2,2.8,2.8),P(5.2,.2,7.8,2.8)],footprintVoids:[P(3,0,5,3)]}).profiles;
 assert.ok(!split.some(p=>p.a<4&&p.b>4),'wall support cannot fabricate a slab across the explicitly measured courtyard');
 assert.deepEqual(split.filter(x=>x.basis==='indicative-roof').map(x=>[+x.a.toFixed(4),+x.b.toFixed(4)]),[[0,3],[5,8]]);
});
