'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('intense sun is additive and opt-in; editable lighting never alters geometry or other defaults',async()=>{
 const {INTENSE_SUN,solarPresetControl,sunPresetDefaults,sunShadowDefaults}=await import('../styles/sun-preset.mjs');
 const {STYLES}=await import('../styles/engine.mjs'),{LOOKS,LOOK_NAMES,ORDER}=await import('../styles/axo.mjs');
 const palette=STYLES.find(q=>q.id===INTENSE_SUN),look=LOOKS[INTENSE_SUN];assert(palette&&look&&look.solarContrast);
 assert.equal(STYLES[0].id,'amber');assert.ok(ORDER.includes('warmstudy')&&ORDER[0]!==INTENSE_SUN);assert.equal(LOOK_NAMES[INTENSE_SUN][1],'Sol intenso');
 assert.equal(ORDER.filter(k=>k===INTENSE_SUN).length,1);assert.equal(STYLES.filter(k=>k.id===INTENSE_SUN).length,1);
 assert.equal(palette.paper,look.paper);assert.equal(palette.floor,look.floor[0]);assert.equal(palette.wall,look.cut);assert.equal(palette.ink,look.line);
 assert(Object.entries(LOOKS).filter(([k,v])=>k!==INTENSE_SUN).every(([k,v])=>!v.solarContrast));
 const options={sunlight:false,shadows:true,clearGlass:false,curtains:true,objectLights:true,sunStrength:18,sunColor:'#aabbcc',sunAltitude:52,sunAzimuth:123,areas:true},sh={on:false,c:'#123456',k:34},lit={on:true},before=JSON.stringify([options,sh,lit]);
 const choose=solarPresetControl(options,sh,lit);choose('stone');assert.equal(JSON.stringify([options,sh,lit]),before);
 choose(INTENSE_SUN);for(const [k,v] of Object.entries(sunPresetDefaults))assert.equal(options[k],v);assert.deepEqual(sh,sunShadowDefaults);assert.equal(options.sunAzimuth,null);assert.equal(options.areas,true);
 options.sunStrength=21;options.sunColor='#eeccee';choose(INTENSE_SUN);assert.equal(options.sunStrength,21);assert.equal(options.sunColor,'#eeccee');
 choose('stone');assert.equal(JSON.stringify([options,sh,lit]),before);
});
test('real opaque slat geometry casts separate clipped bands; a plain aperture has no invented stripes',async()=>{
 const {solarProjector,solarDetailSVG}=await import('../styles/solar-detail.mjs');
 const q={x:0,y:0,z:.2,h:2.2,w:2,u:[0,1],n:[1,0],room:{spans:[{x0:0,x1:3,y0:-1,y1:1}]}};
 const a={c:1},b={c:1},glass={c:6},behind={c:1};
 const front=(x,z0,z1)=>[[[x,-1,z0],[x,1,z0],[x,1,z1],[x,-1,z1]],[-1,0,0]];
 const faces=new Map([[a,[front(.05,1.65,1.73)]],[b,[front(.05,2.02,2.10)]],[glass,[front(.04,.2,2.4)]],[behind,[front(2.8,0,2.7)]]]);
 const opts={local:p=>p,rot:(x,y)=>[x,y],faces:(p,f)=>faces.get(p).forEach(([V,N])=>f(V,N)),slope:1,height:2.7};
 const floor=[[0,-1,0],[3,-1,0],[3,1,0],[0,1,0]],wall=[[1.3,-1,0],[1.3,1,0],[1.3,1,2],[1.3,-1,2]];
 const withSlats=solarProjector([q],[a,b,glass,behind],opts),plain=solarProjector([q],[glass,behind],opts);
 for(const [R,N,axis] of [[floor,[0,0,1],0],[wall,[-1,0,0],2]]){
  const lit=withSlats(R,N,null,true,0),clean=plain(R,N,null,true,0);
  assert.equal(lit.length,1);assert.equal(clean.length,1);assert.equal(lit[0].shadows.length,2,'two modeled opaque slats, not glass or downstream blockers');assert.equal(clean[0].shadows.length,0,'plain aperture never invents slats');assert.deepEqual(lit[0].light,clean[0].light);
  const bands=lit[0].shadows.map(P=>[Math.min(...P.map(p=>p[axis])),Math.max(...P.map(p=>p[axis]))]).sort((x,y)=>x[0]-y[0]);assert(bands[0][1]<bands[1][0]-.1,'discrete band spacing is geometry-derived');
  const project=p=>R===floor?p.slice(0,2):p.slice(1),args={lightInk:'#fff5dc',shadowInk:'#20272e',power:1,strength:1,clearGlass:true,hardContrast:true};
  const svg=solarDetailSVG(lit,project,args);assert.match(svg,/data-solar-receiver="true" data-solar-detail="basic" opacity="0.98"/);assert.match(svg,/data-solar-occlusion="true" data-solar-detail="basic" opacity="0.86"/);assert.equal((svg.match(/data-solar-shadow-face=/g)||[]).length,2);assert.doesNotMatch(solarDetailSVG(clean,project,args),/data-solar-occlusion/);
  assert.doesNotMatch(solarDetailSVG(lit,project,{...args,strength:0}),/data-solar-occlusion/);assert.match(solarDetailSVG(lit,project,{...args,power:.5}),/opacity="0.49"/);
  const standard=solarDetailSVG(lit,project,{...args,hardContrast:false});assert.match(standard,/opacity="0.88"/);assert.match(standard,/opacity="0.58"/);
 }
});
test('real stock section and paired plan keep geometry and expose adjustable high-contrast solar receivers',async()=>{
 globalThis.window=globalThis;vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../cad-dxf-parser.js'),'utf8'));
 const {read}=await import('../styles/engine.mjs'),{interiorModel,interiorSheet}=await import('../styles/interior.mjs');
 const data=interiorModel(read(window.CAD2DDxfParser.parse(fs.readFileSync(path.join(__dirname,'../assets/ambientes/v1/amb-cocina-09.dxf'),'utf8'),{explodeInserts:true,tagBlocks:true}))),before=JSON.stringify(data.extra);
 for(const perspectivePlan of [false,true]){
  const render=o=>interiorSheet(data,{look:'intense-sun',sunlight:true,clearGlass:true,sunStrength:100,sunAltitude:28,sunColor:'#fff5dc',shadowColor:'#20272e',shadowStrength:100,perspectivePlan,...o});
  const on=render({}),off=render({sunlight:false}),lo=render({sunStrength:50}),noShadow=render({shadows:false});
  assert.match(on.svg,/data-solar-receiver="true" data-solar-detail="basic" opacity="0.98"/);assert.match(on.svg,/data-solar-occlusion="true" data-solar-detail="basic" opacity="0.86"/);
  assert.match(on.svg,perspectivePlan?/data-overhead-sunlight="true"/:/data-plan-sunlight="true"/);
  assert.ok((on.svg.match(/data-solar-shadow-face="true"/g)||[]).length>10);assert.ok(on.solarCut);
  const faces=s=>s.match(/<polygon[^>]*data-solar-face-light[^>]*>/g)||[];assert.ok(faces(on.svg).length>5);assert.deepEqual(faces(on.svg),faces(lo.svg));
  assert.doesNotMatch(off.svg,/data-solar-(?:receiver|occlusion)/);assert.doesNotMatch(noShadow.svg,/data-solar-occlusion/);
  assert.equal(on.faces,off.faces);assert.equal(on.faces,lo.faces);assert.equal(JSON.stringify(data.extra),before);
 }
});
