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
