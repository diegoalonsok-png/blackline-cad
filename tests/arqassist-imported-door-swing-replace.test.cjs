'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const src=read('cad-aberturas.js');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
function fixture(name='DOOR_SWING',sx=1.19,sy=1.19,rot=90){
 const lines=['0','SECTION','2','HEADER','9','$INSUNITS','70','6','0','ENDSEC','0','SECTION','2','BLOCKS','0','BLOCK','2',name,'10','0','20','0',
 '0','LINE','8','0','10','0','20','0','11','0','21','1','0','ARC','8','0','10','0','20','0','40','1','50','0','51','90','0','ENDBLK','0','ENDSEC','0','SECTION','2','ENTITIES',
 '0','INSERT','8','0','2',name,'10','2','20','3','41',String(sx),'42',String(sy),'50',String(rot),'0','ENDSEC','0','EOF'];
 const parse=new Function('performance',read('cad-dxf-parser.js')+';return globalThis.CAD2DDxfParser.parse')({now:()=>0});
 return parse(lines.join('\n'),{},{textHeight:.2});
}
function harness(d){
 const defOf=e=>d.blocks[e.blockName],KINDS=['swing-door','double-door','framed-window'];
 const types=section('const TYPES=','const defOf=');
 const code=types+section('function openingInfo','const isOpening=')+
 section('const family=','const k=')+';return {openingInfo,choices}';
 return new Function('defOf','KINDS','window',code)(defOf,KINDS,{});
}
test('DXF DOOR_SWING from ArqAssist opens only the door family at actual span',()=>{
 for(const name of ['DOOR_SWING','PUERTA','DOOR_SWING (2)','DOOR_080_020','DOOR_080_020 (2)']){
  const d=fixture(name),ref=d.entities[0],before=JSON.stringify(d);
  const {openingInfo,choices}=harness(d),info=openingInfo(ref);
  assert.equal(info.kind,'swing-door',name);assert.ok(Math.abs(info.params.width-1.19)<1e-8);
  assert.ok(Math.abs(info.rotation%360-90)<1e-8);assert.equal(info.flip,false);
  assert.deepEqual(choices([ref]).map(t=>t.id),['door-l','door-r','double']);
  assert.equal(JSON.stringify(d),before);
 }
});
test('mirrored and nonuniform imports retain span and orientation, without opening arbitrary blocks',()=>{
 const d=fixture('DOOR_SWING',1.19,-.83,0),ref=d.entities[0],{openingInfo}=harness(d),i=openingInfo(ref);
 assert.ok(i);assert.ok(Math.abs(i.params.width-1.19)<1e-8);assert.equal(i.flip,true);
 const fake=fixture('TREE');assert.equal(harness(fake).openingInfo(fake.entities[0]),null);
 const bad=fixture();bad.blocks[bad.entities[0].blockName].entities=bad.blocks[bad.entities[0].blockName].entities.filter(e=>e.type!=='line');
 assert.equal(harness(bad).openingInfo(bad.entities[0]),null);
});
test('replacement routes through dedicated opening editor, preserving position, scale-adjusted span and layer',()=>{
 const d=fixture(),ref=d.entities[0];ref.id='door-1';ref.layerId='A-DOORS';const position={...ref.p};
 d.selected=[ref.id];d.tool='select';d.unit='m';
 let updates=0,saves=0;
 const core={layerFor:()=>({locked:false,visible:true}),saveHistory:()=>saves++,updateAll:()=>updates++,toast:()=>{}};
 const models=[{id:'door-right-90',kind:'swing-door',w:.9,reverse:true},{id:'window-90',kind:'framed-window',w:.9}];
 const window={CAD2D_OPENING_CATALOGUE:{list:()=>models,ensure:id=>{d.blocks[id]={parametric:{kind:'swing-door',defaults:{width:.9,frameWidth:.04,frameDepth:.12,mirror:true}}};return id}}};
 const code=section('const KINDS=','/* ---------- Barra flotante')+';return swap';
 const swap=new Function('CORE','S','L','window','bar',code)(Object.assign(core,{U:{m:1000}}),()=>d,(a,b)=>b,window,{refresh(){}});
 assert.equal(swap('window',[ref],'window-90'),0);
 assert.equal(swap('door-r',[ref],'door-right-90'),1);
 assert.equal(ref.blockName,'door-right-90');assert.equal(ref.params.mirror,true);assert.ok(Math.abs(ref.params.width-1.19)<1e-8);
 assert.deepEqual(ref.p,position);assert.equal(ref.layerId,'A-DOORS');assert.equal(ref.rotation,90);assert.equal(saves,1);assert.equal(updates,1);
 assert.match(read('cad-arq-pro.js'),/CAD2D_OPENINGS\?\.isOpening\?\.\(ref\)\)return null/);
});
