'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
globalThis.window=globalThis;
require('../cad-dxf-parser.js');
const modules=Promise.all([import('../styles/interior.mjs'),import('../styles/engine.mjs'),import('../axo/looks.js')]);
async function sample(){
 const [{interiorModel,interiorSheet},E]=await modules;
 const content=fs.readFileSync(path.resolve(__dirname,'../styles/example.dxf'),'utf8');
 const drawing=E.read(CAD2DDxfParser.parse(content,{explodeInserts:true,tagBlocks:true}));
 const data=interiorModel(drawing);
 return {data,render:(opts={})=>interiorSheet(data,{room:data.rooms.length-1,side:0,perspectivePlan:true,look:'amber',...opts}).svg}
}
test('Styles cuts glazing, sliding frames and curtains at wall height, retaining the full elevation',async()=>{
 const {data,render}=await sample(),original=JSON.stringify(data.extra);
 assert.equal(data.extra.filter(e=>e.o==='window').length,6);
 for(const side of [0,1,2,3]){
  const svg=render({side,curtains:true,enhanced:side%2===1,cut:25});
  const z=[...svg.matchAll(/data-overhead-opening="[^"]+" data-max-z-m="([^"]+)"/g)].map(m=>+m[1]);
  assert.ok(z.length>10&&Math.max(...z)===1.05);
  assert.match(svg,/data-overhead-opening-cap="window" data-z-m="1.05"/);
  assert.match(svg,/data-overhead-opening="curtain"/);
  assert.match(svg,/data-glazing="window"/);
  assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
 }
 assert.equal(JSON.stringify(data.extra),original);
});
test('High sill omits the whole window in plan but keeps its original full section',async()=>{
 const [{interiorSheet}]=await modules;
 const room={area:16,spans:[{x0:0,x1:4,y0:0,y1:4,wx:4,wy:4}],name:{en:'Test',es:'Prueba'}};
 const data={rooms:[{box:[0,4,0,4],name:room.name,whole:true,side:0}],best:0,S:{rooms:[room],items:[],lines:[],pieces:[]},
  extra:[{o:'wall',x:2,y:4,r:0,p:{w:4,t:.2,h:2.7}},{o:'window',x:2,y:4,r:0,p:{sill:1.2,h:1,w:1.4,st:'casement'}}]};
 const draw=()=>interiorSheet(data,{perspectivePlan:true,clearGlass:true,clouds:true}).svg;
 const high=draw();assert.doesNotMatch(high,/data-overhead-opening|data-overhead-glazing/);assert.match(high,/data-glazing="window"/);
 data.extra[1].p.sill=.7;
 const low=draw();assert.match(low,/data-overhead-opening-cap="window"/);assert.match(low,/data-overhead-glazing/);
});
test('A–A across a side window cuts individual profiles and leaves the gap above its sill',async()=>{
 const {render}=await sample();
 for(const perspectivePlan of [true,false]){
  const cut=render({cut:25,perspectivePlan});
  assert.match(cut,/data-side-wall="0" data-z0-m="0" data-z1-m="0.9"/);
  assert.match(cut,/data-side-wall="0" data-z0-m="2.1" data-z1-m="2.7"/);
  assert.match(cut,/data-section-opening-cap="window" data-z0-m="1" data-z1-m="2"/);
  const outside=render({cut:45,perspectivePlan});
  assert.doesNotMatch(outside,/data-section-opening-cap="window"/);
  assert.match(outside,/data-side-wall="0" data-z0-m="0" data-z1-m="2.7"/);
 }
});
test('Styles uses light fills on black blocks in plan, section and gradient stops, keeping fine ink',async()=>{
 const [{blockPalette},,{LOOKS}]=await modules;
 for(const style of Object.values(LOOKS)){
  const before=style.inks.slice(),colors=blockPalette(style.inks);
  assert.deepEqual(style.inks,before);assert.equal(colors[6],before[6]);
  for(const i of [1,3,5])assert.ok(parseInt(colors[5].slice(i,i+2),16)>=172);
 }
 const {render,data}=await sample();assert.ok(data.extra.some(e=>e.o==='kitchen'));
 const tone=blockPalette(LOOKS.amber.inks)[5],pen=LOOKS.amber.line;
 const raw=render({shadows:false,cut:25}),parts=raw.split('<g data-section="true"');
 assert.equal(parts.length,2);
 for(const p of parts){assert.ok(p.includes('fill="'+tone+'"'));assert.ok(p.includes('stroke="'+pen+'"'))}
 const refined=render({enhanced:true});
 assert.ok(refined.includes('stop-color="'+tone+'"'));
 assert.ok(!refined.includes('stop-color="'+LOOKS.amber.inks[5]+'" stop-opacity="1"'));
});
