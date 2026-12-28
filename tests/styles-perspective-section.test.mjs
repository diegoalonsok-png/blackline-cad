import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {read} from '../styles/engine.mjs';
import {interiorModel,interiorSheet} from '../styles/interior.mjs';
import {windowOpenings} from '../styles/presentation.mjs';
import {build} from '../axo/model.mjs';
globalThis.window=globalThis;
vm.runInThisContext(readFileSync(new URL('../cad-dxf-parser.js',import.meta.url),'utf8'));
test('perspective plan uses real wall caps, furnishing faces, measured dimensions and independently adjustable room/sun light',()=>{
 const S=read(window.CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/amb-cocina-09.dxf',import.meta.url),'utf8'),{explodeInserts:true,tagBlocks:true})),d=interiorModel(S),before=JSON.stringify(d.extra),base={look:'warmstudy',es:true,enhanced:true,cut:20};
 for(const perspectivePlan of [false,true]){
  const f=(opts={})=>interiorSheet(d,{...base,perspectivePlan,...opts});
  const off=f({roomLights:false,sunlight:true,sunStrength:0}),half=f({roomLights:false,sunlight:true,sunStrength:50}),on=f({roomLights:true,sunlight:true,sunStrength:100});
  assert.doesNotMatch(off.svg,/data-(overhead-sunlight|plan-sunlight|window-light)="true"/);
  assert.match(half.svg,/data-window-light="true" fill-opacity="0.16"/);assert.match(half.svg,/data-sun-core="true" fill-opacity="0.19"/);assert.doesNotMatch(off.svg,/data-sun-core/);assert.match(on.svg,/data-window-light="true" fill-opacity="0.32"/);
  assert.match(on.svg,perspectivePlan?/data-overhead-room-light="true"/:/data-plan-room-light="true"/);
  assert.match(on.svg,/15,00 m²/);assert.match(off.svg,/15,00 m²/);assert.equal(off.faces,on.faces);
  assert.doesNotMatch(on.svg,/NaN|undefined|Infinity/);assert.equal(JSON.stringify(d.extra),before);
  if(perspectivePlan){assert.match(on.svg,/data-overhead-wall-cap="true"/);assert.match(on.svg,/data-projection="pinhole"/);assert.match(on.svg,/SIN ESCALA/);assert.match(on.svg,/data-dim-metres="4.1"/);assert.match(on.svg,/data-dim-metres="3.65"/);assert.doesNotMatch(f({dimensions:false}).svg,/data-dim-metres/)}
  assert.doesNotMatch(f({curtains:true,sunlight:true,sunStrength:100}).svg,/data-(overhead-sunlight|plan-sunlight|window-light)="true"/);
 }
});
test('explicit full-height side glazing projects onto measured interior floor, not outside or with curtains closed',()=>{
 const room={z:0,h:2.7,area:16,name:{en:'Room',es:'Ambiente'},spans:[{x0:0.1,x1:4.1,y0:0,y1:4,wx:4,wy:4}]};
 const extra=[{o:'curtain',x:0,y:2,r:90,z:0,p:{w:3,h:2.7}},{o:'wall',x:4.1,y:2,r:90,p:{w:4,t:.15,h:2.7}}],model=build({type:'blank',ground:'none',extra});
 const q=windowOpenings(model,[room]);assert.equal(q.length,1);assert.equal(q[0].curtainWall,true);assert.ok(q[0].n[0]>.99);assert.ok(q[0].z<.05);assert.equal(windowOpenings(model,[]).length,0);
 assert.equal(windowOpenings(model,[room,{...room,spans:[{x0:-4,x1:-.1,y0:0,y1:4}]}]).length,0,'ambiguous room side');
 const S={rooms:[room],pieces:[],lines:[],items:[]},data={S,extra,rooms:[{box:[.1,4.1,0,4],area:16,name:room.name,side:0}],best:0};
 for(const perspectivePlan of [false,true]){const r=interiorSheet(data,{perspectivePlan,sunlight:true,sunStrength:100,clearGlass:true});assert.match(r.svg,/data-sun-aperture="curtain-wall"/);assert.match(interiorSheet(data,{perspectivePlan,clouds:true,clearGlass:true}).svg,/data-window-clouds="true"/);assert.doesNotMatch(interiorSheet(data,{perspectivePlan,clouds:true,curtains:true}).svg,/data-window-clouds="true"/);assert.doesNotMatch(r.svg,/data-window-clouds="true"/);assert.match(r.svg,/data-window-light="true" fill-opacity="0.55"/);const normal=interiorSheet(data,{perspectivePlan,sunlight:true,sunStrength:65,clearGlass:true});assert.match(normal.svg,/data-sun-core="true" fill-opacity="0.351"/);assert.doesNotMatch(interiorSheet(data,{perspectivePlan,sunlight:true,sunStrength:0}).svg,/data-sun-aperture/);}
});
