'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const close=(a,b,e=1e-7)=>Math.abs(a-b)<e;
test('true sun azimuth is relative to the selected north; only the exterior-facing apertures are illuminated and oblique rays preserve lateral direction',async()=>{
 const {northVector,solarDirection,apertureBeam,apertureSpace,apertureFloorPatch,nativeSunAzimuth}=await import('../styles/solar-orientation.mjs');
 const {solarProjector}=await import('../styles/solar-detail.mjs'),{sunRay}=await import('../axo/abierta.mjs');
 const room={spans:[{x0:0,x1:4,y0:0,y1:4}]},make=(id,x,y,u,n)=>({id,x,y,z:.4,h:2,w:1.2,u,n,room}),west=make('W',0,2,[0,1],[1,0]),east=make('E',4,2,[0,1],[-1,0]),north=make('N',2,4,[1,0],[0,-1]),south=make('S',2,0,[1,0],[0,1]),windows=[west,east,north,south];
 const list=(turn,az)=>windows.filter(q=>apertureBeam(q,solarDirection(turn,az))).map(q=>q.id);
 assert.deepEqual(list(0,270),['W']);assert.deepEqual(list(0,90),['E']);assert.deepEqual(list(0,0),['N']);assert.deepEqual(list(0,180),['S']);assert.deepEqual(list(90,270),['N']);assert.deepEqual(list(0,315),['W','N']);
 assert.deepEqual(windows.filter(q=>apertureBeam(q,null)).map(q=>q.id),['W','E','N','S'],'automatic illustrative fallback');
 const oblique=solarDirection(0,315),opts={local:p=>p,rot:(x,y)=>[x,y],slope:1,height:2.7,direction:oblique,faces:()=>{}};
 const patch=apertureFloorPatch(west,opts);assert.equal(patch.length,4);assert.ok(patch[2][0]>patch[1][0]&&patch[2][1]<patch[1][1],'ray drops inward and sideways from NW');assert.deepEqual(apertureFloorPatch(east,opts),[]);
 const space=apertureSpace(west,opts),P=[1.2,1.4,.6],Q=space.from(space.to(P));assert.ok(Q.every((v,k)=>close(v,P[k])),'light-space inverse is coherent for oblique rays');
 const floor=[[0,0,0],[4,0,0],[4,4,0],[0,4,0]],lit=(turn,az)=>solarProjector(windows,[],{...opts,direction:solarDirection(turn,az)})(floor,[0,0,1],null,false,0);
 assert.deepEqual(lit(0,270).map(v=>v.window.id),['W']);assert.deepEqual(lit(90,270).map(v=>v.window.id),['N']);assert.deepEqual(lit(0,315).map(v=>v.window.id),['W','N']);
 for(const p of lit(0,315).flatMap(v=>v.light))assert.ok(p[0]>=-1e-6&&p[0]<=4+1e-6&&p[1]>=-1e-6&&p[1]<=4+1e-6&&Math.abs(p[2])<1e-6);
 for(const [turn,az] of [[0,0],[0,90],[45,270],[90,270],[180,45]]){const d=solarDirection(turn,az),native=sunRay(nativeSunAzimuth(turn,az),35),c=Math.cos(35*Math.PI/180);assert.ok(close(native[0]/c,d.source[0])&&close(native[1]/c,d.source[1]),'native light vector is same source-facing world direction');assert.ok(native[2]>0)}
});
test('rotated north symbol is detected only with explicit labelled DXF compass evidence and ambiguous symbols are ignored',async()=>{
 const {detectNorth,projectedNorthAngle}=await import('../styles/solar-orientation.mjs');
 const circle={type:'circle',src:0,c:{x:10,y:10},r:1},label={type:'text',src:0,text:'N',p:{x:12,y:10}},d={inserts:[{name:'NORTH-arrow',parent:-1}],entities:[circle,label],layers:[]};
 assert.deepEqual(detectNorth(d),{turn:90,basis:'dxf-label'});assert.equal(detectNorth({...d,entities:[circle]}),null);assert.equal(detectNorth({...d,inserts:[{name:'silla',parent:-1}]}),null);
 const second=[{...circle,src:1,c:{x:20,y:20}},{...label,src:1,p:{x:20,y:22}}];
 assert.equal(detectNorth({...d,inserts:[{name:'NORTH-arrow',parent:-1},{name:'Norte',parent:-1}],entities:[...d.entities,...second]}),null);
 assert.deepEqual(projectedNorthAngle([0,0],[2,0],0),{angle:90,basis:'projected'});assert.deepEqual(projectedNorthAngle(null,null,270),{angle:270,basis:'plan-reference'});
});
test('Styles real kitchen sheet changes eligible apertures and projected light with manual azimuth while preserving cut, areas, slab and source geometry',async()=>{
 globalThis.window=globalThis;vm.runInThisContext(readFileSync(path.join(__dirname,'../cad-dxf-parser.js'),'utf8'));
 const {read}=await import('../styles/engine.mjs'),{interiorModel,interiorSheet}=await import('../styles/interior.mjs');
 const raw=readFileSync(path.join(__dirname,'../assets/ambientes/v1/amb-cocina-09.dxf'),'utf8'),S=read(window.CAD2DDxfParser.parse(raw,{explodeInserts:true,tagBlocks:true})),d=interiorModel(S),before=JSON.stringify(d.extra);
 for(const perspectivePlan of [false,true]){const f=o=>interiorSheet(d,{perspectivePlan,enhanced:true,sunlight:true,sunStrength:65,clearGlass:true,look:'warmstudy',cut:0,showSlabs:true,levelMarks:true,...o}),values=[0,90,180,270].map(sunAzimuth=>f({sunAzimuth,northTurn:0})),positive=values.findIndex(z=>z.sunApertures>0),none=values.findIndex(z=>z.sunApertures===0);
 assert.ok(positive>=0&&none>=0,'some cardinal sun directions face the actual window, others do not');const a=values[positive],z=values[none];
 assert.match(a.svg,/data-styles-north="true"/);assert.doesNotMatch(a.svg,/<g data-north>|<path data-n d=/);assert.match(a.svg,/data-section-mark="A–A"/);assert.match(a.svg,/data-section-level-marks="true"/);assert.match(a.svg,/data-section-slab-note/);
 assert.ok(a.svg.includes('15.00 m²'));assert.equal(a.faces,z.faces);assert.doesNotMatch(z.svg,/data-sun-core="true"|data-solar-face-light="true"/);
 const rotated=f({northTurn:(none-positive+4)%4*90,sunAzimuth:positive*90});assert.equal(rotated.sunApertures,z.sunApertures,'rotating north rotates the same selected azimuth to the other cardinal face');
 const off=f({northTurn:0,sunAzimuth:positive*90,sunStrength:0});assert.doesNotMatch(off.svg,/data-sun-core="true"|data-solar-face-light="true"/);
 const auto=f({sunAzimuth:null});assert.ok(auto.svg.includes('data-sun-core="true"'));assert.doesNotMatch(f({showNorth:false,sunAzimuth:positive*90}).svg,/data-styles-north=/);
 assert.doesNotMatch(a.svg,/NaN|Infinity|undefined/);
 }
 assert.equal(JSON.stringify(d.extra),before);
});

test('native Styles sheet exports projected north when image provides two real points, or explicitly marks plan-reference fallback',async()=>{
 const {sheetOf}=await import('../styles/axo.mjs'),opts={W:297,H:420,look:'plugin',title:'North QA',es:false,view:'top',cam:false,north:75,northBasis:'manual',sunAzimuth:90};const img={w:900,h:600,url:'data:image/png;base64,AA',northPts:[[.5,.5],[.7,.5]]};
 const p=sheetOf(img,opts).svg;assert.match(p,/data-north-turn="75"/);assert.match(p,/data-north-screen="90"/);assert.match(p,/data-north-angle-basis="projected"/);assert.match(p,/Azimuth 90° from N/);
 const f=sheetOf({...img,northPts:null},opts).svg;assert.match(f,/data-north-angle-basis="plan-reference"/);assert.match(f,/Plan north/);assert.doesNotMatch(sheetOf(img,{...opts,north:null}).svg,/data-styles-north/);
});
