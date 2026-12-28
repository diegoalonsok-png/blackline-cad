'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('Styles actual floor contours retain patio voids and separated section edges',async()=>{
 const {floorContours,cutIntervals}=await import('../styles/level-view.mjs');
 const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]],S={floor:[rect(0,0,4,4),rect(6,0,10,4)],rooms:[{name:{en:'Courtyard'},spans:[{x0:1,y0:1,x1:3,y1:3}]}]};
 const {loops,voids}=floorContours(S);assert.equal(loops.length,2);assert.equal(voids.length,1);assert.deepEqual(cutIntervals(loops,voids,2,10),[[0,1],[3,4],[6,10]]);
 assert.deepEqual(floorContours({floor:[],rooms:[]}),{loops:[],voids:[],union:false});const verified=floorContours({floor:[rect(0,0,10,10)],rooms:[{name:{en:'Room'},spans:[{x0:0,y0:0,x1:4,y1:4},{x0:0,y0:4,x1:2,y1:8}]}]},{preferRooms:true});assert.equal(verified.union,true);assert.equal(verified.loops.length,2);assert.deepEqual(cutIntervals(verified.loops,[],6,10,true),[[0,2]]);
});
test('detected source levels map uniquely to original drawing bodies and raised floor datums',async()=>{
 const {drawingLevels,scopeScene,sourceRoomsAtLevel,modelAtLevel}=await import('../styles/level-view.mjs');
 const levels=[{rank:0,z:0,sourceBox:[0,0,10,10],sourceOffset:[0,0]},{rank:1,z:2.9,sourceBox:[15,0,25,10],sourceOffset:[15,0]}],groups=[[0,0,10,10],[15,0,25,10]],rooms=[{name:{en:'Ground'},area:40,x:3,y:3,z:0,spans:[{x0:0,x1:4,y0:0,y1:10}]},{name:{en:'Upper'},area:30,x:18,y:3,z:2.9,spans:[{x0:15,x1:18,y0:0,y1:10}]}],D=drawingLevels(levels,groups,rooms);
 assert.equal(D.length,2); assert.equal(drawingLevels(levels,[groups[0]],rooms).length,0);
 const S={box:[0,0,25,10],rooms,levels:D};assert.deepEqual(scopeScene(S,1).rooms,[rooms[1]]);assert.deepEqual(scopeScene(S,1).box,groups[1]);assert.equal(sourceRoomsAtLevel(S,1)[0].spans[0].x0,0);assert.equal(S.rooms.length,2);
 const model={parts:[{t:'wall',z:0,h:2.7},{t:'wall',z:2.9,h:2.7},{k:'slab',t:'box',z:2.7},{k:'furniture',t:'box',z:.4},{k:'furniture',t:'box',z:3.4},{k:'roof',t:'box',z:5.6}]};
 assert.deepEqual(modelAtLevel(model,0,2.9,rooms).model.parts,[model.parts[0],model.parts[3]]);assert.deepEqual(modelAtLevel(model,2.9,undefined,rooms).model.parts,[model.parts[1],model.parts[2],model.parts[4]]);assert.deepEqual(modelAtLevel(model,2.9,undefined,rooms).rooms,[rooms[1]]);
 assert.throws(()=>modelAtLevel(model,9,null,rooms),/no matching/);
});
