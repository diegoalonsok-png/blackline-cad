const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p));
async function sample(id){
 globalThis.window=globalThis;
 if(!globalThis.CAD2DDxfParser)vm.runInThisContext(read('cad-dxf-parser.js').toString());
 const E=await import('../styles/engine.mjs'),I=await import('../styles/interior.mjs');
 const S=E.read(CAD2DDxfParser.parse(read('assets/ambientes/v1/amb-'+id+'.dxf').toString(),{explodeInserts:true,tagBlocks:true}));
 const d=I.interiorModel(S),r=d.rooms[d.best];
 return {d,I,r,scene:{box:r.box,kind:r.kind,extra:d.extra,rooms:S.rooms}};
}
test('camera casts slat shadows from a real opening, leaves ambient pixels alone and preserves the source',async()=>{
 const {interiorPhoto,loadInteriorBlocks}=await import('../styles/interior-photo.mjs');
 const {RICH}=await import('../axo/model.mjs');
 const {d,I,r,scene}=await sample('estar-07'),before=JSON.stringify(scene),old=globalThis.fetch;
 try{
  globalThis.fetch=async u=>new Response(read(String(u).slice(1).split('?')[0]));
  await loadInteriorBlocks(scene.extra);
 }finally{globalThis.fetch=old}
 const f=opt=>interiorPhoto(scene,{size:320,side:r.side,sunAltitude:17,lens:19,blinds:52,...opt});
 const base=f({sunlight:false}),zero=f({sunStrength:0}),shade=f({}),open=f({blinds:0}),fabric=f({curtains:true}),manual=f({sunAzimuth:180});
 assert.ok(shade.triangles>10000&&shade.litWalls>500);
 assert.ok(shade.blocked>open.blocked&&shade.litWalls<open.litWalls);
 assert.ok(shade.triangles>f({enhanced:false}).triangles);
 assert.deepEqual(base.bytes,zero.bytes);assert.equal(fabric.litPixels,0);
 assert.equal(manual.litPixels,0);assert.equal(f({sunAzimuth:0,northTurn:180}).litPixels,0);
 assert.ok(f({sunAzimuth:0}).litPixels>100);
 let changed=0,brighter=0;
 for(let i=0;i<base.bytes.length;i+=4){
  const diff=shade.bytes[i]-base.bytes[i];
  if(diff)changed++;if(diff>20)brighter++;
 }
 assert.ok(brighter>700&&changed<.5*shade.pixels);
 const section=I.interiorSheet(d,{sunlight:true,blinds:52,sunAltitude:17});
 assert.match(section.svg,/data-sun-wall="true"/);assert.match(section.svg,/data-solar-shadow-face/);
 assert.equal(JSON.stringify(scene),before);assert.equal(RICH.on,false);
});
test('angles move light between appliance and wall and no windows produce no direct light',async()=>{
 const {interiorPhoto}=await import('../styles/interior-photo.mjs');
 for(const id of ['cocina-09','bano-09']){
  const {r,scene}=await sample(id);
  const opts={side:r.side,size:260,sunAltitude:17};
  const a=interiorPhoto(scene,opts),b=interiorPhoto(scene,{...opts,sunAltitude:46});
  assert.ok(a.litPixels>80,id);assert.notEqual(a.litPixels,b.litPixels);
  assert.equal(interiorPhoto({...scene,extra:scene.extra.filter(e=>e.o!=='window')},opts).litPixels,0);
 }
});
test('5% and 10% pose the selected leaf about its real hinge and keep other doors and DXF intact',async()=>{
 const {doorKey,poseDoors}=await import('../styles/door-pose.mjs');
 const {solids,build}=await import('../axo/model.mjs');
 const {d,I}=await sample('estar-08'),extra=d.extra,e=extra.find(q=>q.o==='door'),key=doorKey(e);
 const p=solids(build({type:'blank',ground:'none',extra}).parts),before=JSON.stringify(p);
 const f=v=>poseDoors(p,extra,{[key]:v}).leaves[0];
 const start=f(0),tip=v=>Math.atan2(v.end[1]-v.origin[1],v.end[0]-v.origin[0]);
 for(const pct of [5,10,100]){
  const leaf=f(pct);assert.deepEqual(leaf.origin,start.origin);
  assert.ok(Math.abs(tip(leaf)-tip(start)-pct*Math.PI/200)<1e-6);
  const image=I.interiorSheet(d,{openings:{[key]:pct}});
  assert.ok(image.svg.includes('data-door-opening="'+pct+'"'));assert.doesNotMatch(image.svg,/NaN|undefined|Infinity/);
 }
 assert.equal(JSON.stringify(p),before);assert.equal(poseDoors(p,extra,{}).parts,p);
 const pocket={...e,p:{...e.p,st:'pocket'}},doors=[pocket,{...pocket,x:2}],panels=[{own:1,k:'door'},{own:2,k:'door'}];
 const half=poseDoors(panels,doors,{[doorKey(pocket)]:50});
 assert.ok(half.parts.includes(panels[1]));
 const {origin,end}=half.leaves[0];assert.ok(Math.abs(Math.hypot(origin[0]-end[0],origin[1]-end[1])-(pocket.p.w-.05)/2)<1e-6);
});
