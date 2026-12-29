import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
import {build,clean} from '../axo/model.mjs';import {readHouse,toCSV,houseDataTables} from '../axo/ficha.mjs';import {roomsOf} from '../axo/rooms.mjs';import {refineRoomUses,labelsFromPlan,setRoomOverride} from '../axo/room-use.mjs';
import {planOf,piecesOf} from '../axo/plan.mjs';import {revised} from '../axo/revision.mjs';
globalThis.window=globalThis;createRequire(import.meta.url)('../cad-dxf-parser.js');
const source=planOf(CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/amb-casa-2p-01.dxf',import.meta.url),'latin1'),{explodeInserts:true,tagBlocks:true}));
const geom=piecesOf(revised(source),2.7,{roof:true});
const m=build({type:'blank',extra:geom,roomLabels:labelsFromPlan(source)}),l=readHouse(m,m.spec).levels[0];
const num=v=>Number(v).toFixed(2),t=(e,s)=>e;
test('Casa Gabriela source annotation Lavadero, not generic Hall or extra bathroom',()=>{
 const r=l.plan.at(-3.3464,1.76);assert.ok(r);assert.ok(Math.abs(r.area-3.67875)<.015);assert.equal(r.doors,1);
 assert.equal(r.name.es,'Lavadero');assert.equal(r.name.en,'Laundry');assert.equal(r.nameSource,'source');assert.deepEqual(r.sourceLabels,['Lavadero']);
 const D=readHouse(m,m.spec);assert.equal(D.bathrooms,4);assert.match(toCSV(D,t,num),/Laundry/);assert.ok(houseDataTables(D,t,num).some(x=>x.rows.some(row=>row.includes('Laundry'))));assert.ok(D.levels[1].rooms.some(x=>x.name.en==='Hall'||x.sourceLabels?.includes('Hall')));
});
test('name correction survives clean, model save/reopen and report; reset restores source',()=>{
 const r=l.plan.at(-3.3464,1.76),roomOverrides=setRoomOverride([],r,l.z,{en:'Storage',es:'Guardado'});
 const spec=clean({...m.spec,roomOverrides}),reopened=build(JSON.parse(JSON.stringify(spec)));
 const D=readHouse(reopened,reopened.spec),q=D.levels[0].plan.at(r.x,r.y);assert.equal(q.name.es,'Guardado');assert.equal(q.nameSource,'manual');assert.match(toCSV(D,t,num),/Storage/);
 const cleared=build({...spec,roomOverrides:setRoomOverride(roomOverrides,r,l.z,null)});assert.equal(readHouse(cleared,cleared.spec).levels[0].plan.at(r.x,r.y).name.es,'Lavadero');
 const unmatched=build({...spec,roomOverrides:[{...roomOverrides[0],area:r.area*2}]});assert.equal(readHouse(unmatched,unmatched.spec).levels[0].plan.at(r.x,r.y).name.es,'Lavadero');
});
test('only single-entry enclosed room with positive storage evidence becomes storage; never wet or traversal',()=>{
 const walls=[{x:1,y:0,w:2,t:.15,r:0},{x:1,y:2,w:2,t:.15,r:0},{x:0,y:1,w:2,t:.15,r:90},{x:2,y:1,w:2,t:.15,r:90}];
 const classify=(names,doors,labels=[])=>{const R=roomsOf(walls,names.map(n=>({x:1,y:1,n})));assert.equal(R.length,1);R[0].doors=doors;refineRoomUses(R,0,labels);return R[0]};
 assert.equal(classify(['wardrobe'],1).name.en,'Storage');assert.equal(classify(['wardrobe'],2).name.en,'Hall');assert.equal(classify(['wardrobe','basin'],1).name.en,'Hall');
 assert.equal(classify(['wardrobe','basin'],1).useReview,'wet-fixtures');assert.equal(classify([],1).name.en,'Hall');
 assert.equal(classify(['basin'],1,[{x:1,y:1,z:0,s:'Lavadero'}]).name.es,'Lavadero');assert.equal(classify(['basin'],1,[{x:1,y:1,z:0,s:'Guardado'}]).name.en,'Hall');
 assert.equal(classify(['basin'],1,[{x:1,y:1,z:3.2,s:'Lavadero'}]).name.en,'Hall');
});
