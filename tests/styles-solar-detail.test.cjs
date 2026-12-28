const test=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('solar detail projects real component silhouettes onto the floor and onto another object, only from upstream',async()=>{
 const {solarProjector,solarDetailSVG}=await import('../styles/solar-detail.mjs');
 const a={c:1},behind={c:1},glass={c:6},room={spans:[{x0:0,x1:3,y0:-1,y1:1}]};
 const q={x:0,y:0,z:.2,h:2.2,w:2,u:[0,1],n:[1,0],room};
 const front=(x,y0,y1,z)=>[[[x,y0,0],[x,y1,0],[x,y1,z],[x,y0,z]],[-1,0,0]];
 const geometry=new Map([[a,[[[[.65,-.25,1.2],[.9,-.25,1.2],[.9,.25,1.2],[.65,.25,1.2]],[0,0,1]],front(.65,-.25,.25,1.2)]],[behind,[front(2,-.8,-.4,1.1)]],[glass,[front(.2,-1,1,2.2)]]]);
 const options={local:p=>p,rot:(x,y)=>[x,y],faces:(p,f)=>geometry.get(p).forEach(([V,N])=>f(V,N)),slope:1,height:2.7};
 const projector=solarProjector([q],[a,behind,glass],options);
 const floor=projector([[0,-1,0],[3,-1,0],[3,1,0],[0,1,0]],[0,0,1],null,true,0);
 assert.equal(floor.length,1);
 assert.ok(floor[0].shadows.length>=2);
 assert.ok(floor[0].shadows.flat().every(p=>p[0]>=.2-1e-7&&p[0]<=2.4+1e-7&&Math.abs(p[1])<=1+1e-7&&Math.abs(p[2])<1e-7));
 const R=[[1.6,-1,0],[1.6,1,0],[1.6,1,2],[1.6,-1,2]],wall=projector(R,[-1,0,0]);
 assert.equal(wall.length,1);
 assert.equal(wall[0].shadows.length,2,'upstream solid but not downstream solid or glazing casts onto receiving face');
 assert.ok(wall[0].shadows.flat().every(p=>Math.abs(p[0]-1.6)<1e-7&&Math.abs(p[1])<=.25+1e-7&&p[2]>=-1e-7&&p[2]<=.8+1e-7));
 assert.deepEqual(projector(R,[1,0,0]),[],'surface faces away from aperture');
 assert.equal(projector(R,[-1,0,0],a)[0].shadows.length,0,'receiver is not its own blocker');
 assert.equal(solarProjector([q],[behind,glass],options)(R,[-1,0,0])[0].shadows.length,0,'a hidden object is absent from the visible solids and cannot cast');
 assert.equal(projector(R,[-1,0,0],null,false)[0].shadows.length,0,'independent cast shadows switch');
 const svg=solarDetailSVG(wall,p=>p.slice(1),{lightInk:'#fff1ca',shadowInk:'#333333',power:.65,strength:.4});
 assert.match(svg,/data-solar-receiver/);assert.match(svg,/data-solar-occlusion/);assert.doesNotMatch(svg,/NaN|Infinity/);
});
test('detailed Styles sheets use directional shadows and preserve switches, dimensions and model geometry',async()=>{
 const {read}=await import('../styles/engine.mjs'),{interiorModel,interiorSheet}=await import('../styles/interior.mjs');
 globalThis.window=globalThis;
 vm.runInThisContext(readFileSync(path.join(__dirname,'../cad-dxf-parser.js'),'utf8'));
 for(const name of ['amb-cocina-09','amb-estar-07']){
  const S=read(window.CAD2DDxfParser.parse(readFileSync(path.join(__dirname,'../assets/ambientes/v1/'+name+'.dxf'),'utf8'),{explodeInserts:true,tagBlocks:true})),d=interiorModel(S),before=JSON.stringify(d.extra);
  for(const perspectivePlan of [false,true]){
   const f=o=>interiorSheet(d,{perspectivePlan,enhanced:true,sunlight:true,sunStrength:65,clearGlass:true,look:'warmstudy',cut:0,...o});
   const on=f({}),off=f({sunlight:false}),without=f({shadows:false}),basic=f({enhanced:false});
   assert.ok((on.svg.match(/data-solar-shadow-face="true"/g)||[]).length>=10,name);
   assert.ok((on.svg.match(/data-solar-face-light="true"/g)||[]).length>=5,name);
   assert.match(on.svg,/data-cast-shadows="true" data-directional-solar="true"/);
   assert.match(on.svg,perspectivePlan?/data-overhead-shadows="true" data-directional-solar="true"/:/data-plan-directional-shadows="true"/);
   assert.doesNotMatch(off.svg,/data-solar-(?:receiver|occlusion)/);
   assert.doesNotMatch(without.svg,/data-solar-occlusion/);assert.match(without.svg,/data-solar-receiver/);
   assert.doesNotMatch(f({sunStrength:0}).svg,/data-solar-(?:receiver|occlusion)/);
   assert.doesNotMatch(f({curtains:true}).svg,/data-solar-(?:receiver|occlusion)/);
   assert.doesNotMatch(f({shadowStrength:0}).svg,/data-solar-occlusion/);
   assert.match(basic.svg,/data-solar-occlusion="true" data-solar-detail="basic"/);assert.match(on.svg,/data-solar-occlusion="true" data-solar-detail="refined"/);
   assert.equal(on.faces,off.faces);assert.equal(on.faces,without.faces);assert.equal(JSON.stringify(d.extra),before);
   assert.doesNotMatch(on.svg,/NaN|Infinity|undefined/);
  }
 }
});

test('native sunlight occluder retains visible objects and fabric curtains without changing classic AXO defaults',async()=>{
 const {closedHouse}=await import('../axo/abierta.mjs');
 const wall={t:'wall',k:'wall',z:0,h:2.7},sofa={t:'box',k:'furniture',z:0},pane={t:'box',k:'window',c:6},curtain={t:'box',k:'furniture',stylesCurtain:true},tree={t:'box',k:'tree'};
 const model={parts:[wall,sofa,pane,curtain,tree]},base=closedHouse(model),detailed=closedHouse(model,{objects:true});
 assert.ok(!base.parts.includes(sofa)&&!base.parts.includes(tree));
 assert.ok(base.parts.includes(curtain),'fabric curtains must cast even without refined style');
 assert.ok(detailed.parts.includes(sofa)&&detailed.parts.includes(tree)&&detailed.parts.includes(pane)&&detailed.parts.includes(curtain));
 assert.deepEqual(model.parts,[wall,sofa,pane,curtain,tree]);
 assert.ok(!closedHouse({...model,parts:model.parts.filter(p=>p!==sofa)},{objects:true}).parts.includes(sofa),'hidden object never reappears in shadow mesh');
});
test('ordinary orthogonal plan + perspective section has clearly adjustable directional shadows in the living room',async()=>{
 const {read}=await import('../styles/engine.mjs'),{interiorModel,interiorSheet}=await import('../styles/interior.mjs');
 globalThis.window=globalThis;
 vm.runInThisContext(readFileSync(path.join(__dirname,'../cad-dxf-parser.js'),'utf8'));
 const d=interiorModel(read(window.CAD2DDxfParser.parse(readFileSync(path.join(__dirname,'../assets/ambientes/v1/amb-estar-01.dxf'),'utf8'),{explodeInserts:true,tagBlocks:true})));
 const scene=o=>interiorSheet(d,{look:'amber',enhanced:false,perspectivePlan:false,sunlight:true,sunStrength:67,sunAltitude:35,shadowColor:'#111111',shadowStrength:80,roomLights:true,objectLights:true,clearGlass:true,clouds:true,...o}).svg;
 const plan=s=>s.slice(s.indexOf('<g data-floor='),s.indexOf('<g data-section=')),on=plan(scene({})),low=plan(scene({shadowStrength:20}));
 assert.ok((on.match(/data-solar-shadow-face="true"/g)||[]).length>10);assert.match(on,/data-plan-solar-mask="true" mask="url\(#planSolarMask\)"/);
 assert.match(on,/data-solar-detail="basic" opacity="0.496"/);assert.match(on,/fill="#111111" stroke="none" data-solar-shadow-face/);
 assert.match(low,/data-solar-detail="basic" opacity="0.124"/);
 assert.doesNotMatch(plan(scene({shadows:false})),/data-solar-shadow-face/);
 assert.doesNotMatch(plan(scene({sunStrength:0})),/data-solar-shadow-face/);
 assert.match(plan(scene({enhanced:true})),/data-solar-detail="refined" opacity="0.577"/);
});

test('sun strength paints recognized faces with increasing opacity and selected hue, without changing geometry',async()=>{
 const {solarDetailSVG}=await import('../styles/solar-detail.mjs');
 const patches=[{light:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],shadows:[[[0,0,0],[.4,0,0],[.4,.4,0],[0,.4,0]]]}],project=p=>p.slice(0,2),opt={lightInk:'#ffb95d',shadowInk:'#545454',strength:.8,clearGlass:true};
 const opacity=s=>+(s.match(/data-solar-receiver="true" data-solar-detail="(?:basic|refined)" opacity="([^"]+)"/)?.[1]||0);
 for(const detailed of [false,true]){
  const render=(power,clearGlass=true)=>solarDetailSVG(patches,project,{...opt,power,detailed,clearGlass});
  assert.equal(opacity(render(0)),0);
  assert.equal(opacity(render(.65)),detailed?.611:.572);
  assert.equal(opacity(render(1)),detailed?.94:.88);
  assert.ok(opacity(render(.65,false))<opacity(render(.65)));
  assert.match(render(1),/fill="#ffb95d" stroke="none" data-solar-face-light/);
  const polygon=s=>s.match(/<polygon[^>]*data-solar-face-light[^>]*>/)?.[0];
  assert.equal(polygon(render(.65)),polygon(render(1)),'light changes intensity, not shape');
 }
 const {read}=await import('../styles/engine.mjs'),{interiorModel,interiorSheet}=await import('../styles/interior.mjs');
 globalThis.window=globalThis;vm.runInThisContext(readFileSync(path.join(__dirname,'../cad-dxf-parser.js'),'utf8'));
 const d=interiorModel(read(window.CAD2DDxfParser.parse(readFileSync(path.join(__dirname,'../styles/example.dxf'),'utf8'),{explodeInserts:true,tagBlocks:true})));
 const f=o=>interiorSheet(d,{room:d.rooms.length-1,side:0,cut:15,look:'whitecut',sunlight:true,sunStrength:65,sunColor:'#ffb95d',enhanced:true,clearGlass:true,shadowStrength:80,perspectivePlan:true,...o});
 const normal=f({}),max=f({sunStrength:100}),off=f({sunStrength:0}),noShadow=f({shadows:false});
 assert.equal(opacity(normal.svg),.611);assert.equal(opacity(max.svg),.94);
 assert.match(normal.svg,/fill="#ffb95d" stroke="none" data-solar-face-light/);
 const lightFaces=s=>s.match(/<polygon[^>]*data-solar-face-light[^>]*>/g)||[];
 assert.ok(lightFaces(normal.svg).length>20);
 assert.deepEqual(lightFaces(normal.svg),lightFaces(max.svg),'strength preserves receiving polygons');
 assert.deepEqual(lightFaces(normal.svg),lightFaces(noShadow.svg),'shadows toggle does not erase paint');
 assert.equal(lightFaces(off.svg).length,0);
 assert.doesNotMatch(noShadow.svg,/data-solar-shadow-face/);
 assert.equal(normal.faces,max.faces);assert.equal(normal.faces,off.faces);
});

test('geometric sunlight paints only the local receiver polygons, preserving material bases and independent controls',async()=>{
 const {read}=await import('../styles/engine.mjs'),{interiorModel,interiorSheet}=await import('../styles/interior.mjs');globalThis.window=globalThis;vm.runInThisContext(readFileSync(path.join(__dirname,'../cad-dxf-parser.js'),'utf8'));
 const d=interiorModel(read(window.CAD2DDxfParser.parse(readFileSync(path.join(__dirname,'../assets/ambientes/v1/amb-estar-01.dxf'),'utf8'),{explodeInserts:true,tagBlocks:true})));
 const f=o=>interiorSheet(d,{room:0,side:3,look:'whitecut',sunlight:true,sunStrength:65,sunAltitude:15,shadowStrength:71,clearGlass:true,perspectivePlan:true,...o});
 const a=f({}),b=f({sunAltitude:65}),color=f({sunColor:'#35b5ff'}),strength=f({sunStrength:100}),room=f({roomLights:true}),zero=f({sunStrength:0}),off=f({sunlight:false}),curtain=f({curtains:true}),noShadows=f({shadows:false});
 const shapes=s=>[...s.svg.matchAll(/<polygon points="([^"]+)"[^>]*data-solar-face-light="true"/g)].map(m=>m[1]);
 assert.ok(shapes(a).length>10);assert.notDeepEqual(shapes(a),shapes(b),'altitude moves actual receiving polygons');
 assert.deepEqual(shapes(a),shapes(color));assert.deepEqual(shapes(a),shapes(strength));assert.deepEqual(shapes(a),shapes(room));assert.deepEqual(shapes(a),shapes(noShadows));
 assert.match(color.svg,/fill="#35b5ff" stroke="none" data-solar-face-light/);
 assert.doesNotMatch(a.svg,/data-solar-ambient/);assert.match(room.svg,/data-room-light="true"/);assert.equal(a.solarCut,true);assert.equal(zero.solarCut,false);assert.equal(curtain.solarCut,false);
 assert.doesNotMatch(noShadows.svg,/data-solar-occlusion/);
 assert.doesNotMatch(zero.svg,/data-solar-(?:ambient|receiver|occlusion)/);assert.doesNotMatch(curtain.svg,/data-solar-(?:ambient|receiver|occlusion)/);
 assert.equal(zero.svg,off.svg);assert.equal(a.faces,b.faces);assert.equal(a.faces,color.faces);
 const paper=s=>s.svg.match(/<rect x="0" y="0" width="297" height="420" fill="[^"]+"/)?.[0];
 assert.equal(paper(a),paper(off),'page colour is unchanged');
 // With shadows off, all ordinary material polygons keep their exact fills and
 // coordinates when toggling sunlight. Only the aperture/receiver fills differ;
 // technical edge pens are drawn once after the affected receiver.
 const material=s=>[...s.svg.matchAll(/<polygon points="([^"]+)" fill="([^"]+)"[^>]*>/g)].filter(m=>m[2]!=='none'&&!/data-solar-|data-sun-/.test(m[0])).map(m=>m[1]+'|'+m[2]).sort();
 for(const look of ['amber','whitecut','teal'])assert.deepEqual(material(f({look,shadows:false})),material(f({look,shadows:false,sunlight:false})),look);
 const empty={...d,extra:d.extra.filter(e=>e.o!=='window')},absent=interiorSheet(empty,{room:0,side:3,sunlight:true,sunStrength:65,shadows:false,perspectivePlan:true});
 assert.equal(absent.solarCut,false);
 assert.doesNotMatch(absent.svg,/data-solar-face-light|data-sun-aperture/);
});
