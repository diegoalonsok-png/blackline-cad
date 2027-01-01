import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {read} from '../styles/engine.mjs';
import {interiorModel,interiorSheet} from '../styles/interior.mjs';
import {windowOpenings,curtainParts,withCurtains,objectLamps,mergeLamps} from '../styles/presentation.mjs';
import {areasOf,sheetOf,LOOKS} from '../styles/axo.mjs';
import {build} from '../axo/model.mjs';
globalThis.window=globalThis;
vm.runInThisContext(readFileSync(new URL('../cad-dxf-parser.js',import.meta.url),'utf8'));
const drawing=name=>read(window.CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/'+name+'.dxf',import.meta.url),'utf8'),{explodeInserts:true,tagBlocks:true}));
test('presentation geometry is attached to recognized windows and rooms and does not edit the saved model',()=>{
 const S=drawing('amb-cocina-09'),d=interiorModel(S),rooms=S.rooms.map(r=>({...r,z:0,h:2.7}));
 const M=build({type:'blank',ground:'none',extra:d.extra}),before=JSON.stringify(M);
 const W=windowOpenings(M,rooms),C=curtainParts(M,rooms);
 assert.ok(W.length>=1);assert.ok(C.length>0);
 for(const c of C){assert.equal(c.stylesCurtain,true);assert.ok(c.h>0&&c.w>0&&c.d>0);assert.ok(W.some(q=>Math.hypot(c.x-q.x,c.y-q.y)<q.w/2+.4))}
 assert.equal(withCurtains(M,rooms,false),M);
 assert.equal(withCurtains(M,rooms,true).parts.length,M.parts.length+C.length);
 assert.equal(JSON.stringify(M),before);assert.equal(curtainParts(M,[]).length,0);
 assert.equal(objectLamps(M,rooms).length,0);
 const r=rooms[0].spans[0],lamp={o:'lamp',x:(r.x0+r.x1)/2,y:(r.y0+r.y1)/2,z:0,p:{h:1.65}};
 const L=build({type:'blank',ground:'none',extra:[...d.extra,lamp]});
 assert.equal(objectLamps(L,rooms).length,1);assert.equal(mergeLamps(objectLamps(L,rooms),[]).length,1);
});
test('the section draws independently enabled shadows, real window glazing and curtains, room areas and fixture lights',()=>{
 for(const name of ['amb-bano-09','amb-cocina-09']){
  const S=drawing(name),d=interiorModel(S),r=d.rooms[d.best],box=r.box;
  const lamp={o:'lamp',x:(box[0]+box[1])/2,y:(box[2]+box[3])/2,z:0,p:{h:1.55}};
  const data={...d,extra:[...d.extra,lamp]};
  const before=JSON.stringify(data.extra);
  const off=interiorSheet(data,{look:'warmstudy',cut:25,es:true,shadows:false,roomLights:false,objectLights:false,clearGlass:false,curtains:false,areas:false});
  const on=interiorSheet(data,{look:'warmstudy',cut:25,es:true,shadows:true,roomLights:true,objectLights:true,clearGlass:true,curtains:true,areas:true});
  const clean=interiorSheet(data,{look:'warmstudy',cut:25,es:true,dimensions:false,shadows:false,areas:false});assert.doesNotMatch(clean.svg,/Cotas en m|<g transform="translate/);
  const lit=interiorSheet(data,{look:'warmstudy',cut:25,es:true,dimensions:true,shadows:true,shadowColor:'#75654c',shadowStrength:85,sunlight:true,sunColor:'#ffcc88',sunStrength:90,sunAltitude:25,clearGlass:true});/* Con sol, la sombra sale de la geometría; sin sol, es la silueta con la intensidad elegida. */assert.match(lit.svg,/data-cast-shadows="true" data-directional-solar="true"/);assert.match(interiorSheet(data,{look:'warmstudy',cut:25,es:true,shadows:true,shadowColor:'#75654c',shadowStrength:85,sunlight:false}).svg,/data-cast-shadows="true" fill-opacity="0.51"/);assert.match(lit.svg,/data-window-light="true" fill-opacity="0.702"/);assert.match(lit.svg,/#75654c/);assert.match(lit.svg,/#ffcc88/);assert.doesNotMatch(off.svg,/data-window-light="true"/);
  assert.doesNotMatch(off.svg,/data-(cast-shadows|room-light|object-lights|interior-curtain|room-areas)="true"/);
  for(const tag of ['cast-shadows','room-light','object-lights','interior-curtain','room-areas'])assert.match(on.svg,new RegExp('data-'+tag+'="true"'));
  assert.match(on.svg,/data-glazing="window" opacity="0.14"/);
  assert.match(off.svg,/data-glazing="window" opacity="0.76"/);
  assert.ok(on.fixtures>=1&&on.windows>=1);
  assert.match(on.svg,/m²/);assert.match(on.svg,/CROQUIS|Croquis arquitectónico cálido/);
  assert.doesNotMatch(on.svg,/NaN|undefined|Infinity/);assert.equal(JSON.stringify(data.extra),before);
  assert.ok(on.faces>off.faces);assert.notEqual(on.svg,off.svg);
 }
});
test('camera and open-view sheets include only measured room area labels when enabled',()=>{
 const info={rooms:[{k:'living',z:0,h:2.7,area:15,spans:[{x0:0,x1:5,y0:0,y1:3}]},{k:'bath',z:0,h:2.7,area:1.5,spans:[{x0:6,x1:7,y0:0,y1:1.5}]}]};
 const A=areasOf(info,{view:'open',es:true});assert.equal(A.length,2);assert.deepEqual(A.map(a=>a.area),[15,1.5]);assert.ok(A.every(a=>a.point.length===3));
 const opts={W:297,H:420,look:'warmstudy',es:true,view:'open'};
 const img={url:'data:image/png;base64,AA==',w:400,h:300};
 assert.match(sheetOf(img,{...opts,areas:A.map((a,i)=>({...a,pt:[.4,.3+i*.3]}))}).svg,/15,00 m²/);
 assert.doesNotMatch(sheetOf(img,opts).svg,/data-room-areas/);
 const cam=areasOf(info,{view:'cam',spot:{r:info.rooms[0],name:'Living comedor'},es:true});
 assert.match(sheetOf(img,{...opts,view:'cam',cam:true,areas:cam}).svg,/Living comedor · 15,00 m²/);
 const src=[{area:15.04,spans:info.rooms[0].spans,name:{es:'Comedor',en:'Dining'}}];
 const source=areasOf(info,{view:'open',es:true,sourceRooms:src});assert.equal(source[0].area,15.04);assert.equal(source[0].name,'Comedor');assert.equal(source[0].fromPlan,true);assert.equal(source[1].fromPlan,false);assert.ok(LOOKS.warmstudy);
});
