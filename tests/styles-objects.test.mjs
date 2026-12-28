import test from 'node:test';
import assert from 'node:assert/strict';
import {objectPresentation} from '../styles/objects.mjs';
import {dxf,STYLES} from '../styles/engine.mjs';
test('Styles object visibility is independent, reversible, and shared by model and plan',async()=>{
 const thing={o:'sofa',x:1,y:2,r:0,p:{d:.8,w:1.8},ids:[0]},thing2={o:'kitchen',x:4,y:2,r:90,p:{w:.7,d:.55},ids:[1]};
 const item=(src,ly)=>({src,from:'Block '+src,lines:[[0,0,1,1,ly,src]],loops:[[[0,0],[1,0],[1,1],[0,1]]],area:1});
 const scene={raised:{things:[thing,thing2],walls:[{x:0,y:0}]},items:[item(0,'FURN'),item(1,'FURN')],lines:[{s:[0,0,1,1,'FURN',0]},{s:[0,0,3,4,'WALL',0],heavy:true}],layers:['WALL','FURN'],rooms:[],pieces:[],floor:[],notes:[],texts:[],box:[0,0,5,5]};
 const parsed={inserts:[{layer:'FURN'},{layer:'FURN'}]},S=objectPresentation();S.sync(scene,parsed);assert.equal(S.rows.length,2);
 const A=[{i:7,o:'sofa',x:1,y:2,z:0},{i:9,o:'kitchen',x:4,y:2,z:0}];
 assert.deepEqual(S.hiddenAX(A),[]);
 S.toggle(S.rows[0],false);let d=S.derive(scene);assert.equal(d.items.length,1);assert.deepEqual(d.raised.things,[thing2]);assert.equal(d.lines.length,1);assert.deepEqual(S.hiddenAX(A),[7]);assert.equal(scene.items.length,2);assert.equal(d.raised.walls,scene.raised.walls);
 assert.notEqual(dxf(d,STYLES[0]),dxf(scene,STYLES[0]));
 S.toggleLayer('FURN',false);assert.equal(S.derive(scene).items.length,0);S.toggleLayer('FURN',true);assert.equal(S.derive(scene).items.length,1);S.toggle(S.rows[0],true);
 S.toggleLayer('WALL',false);assert.equal(S.layerOn('WALL'),true);
 await S.replace(S.rows[0],null,0,'tub');d=S.derive(scene);assert.equal(d.raised.things[0].o,'tub');assert.equal(d.items.find(i=>i.o==='tub')?.lines.length>10,true);assert.equal(d.raised.things[0].x,1);assert.equal(S.swapsAX(A)[0].o,'tub');assert.equal(scene.raised.things[0].o,'sofa');
 await S.replace(S.rows[1],null,0,'bidet');d=S.derive(scene);assert.equal(d.raised.things[1].o,'bidet');assert.equal(d.items.find(i=>i.o==='bidet')?.lines.length>10,true);assert.ok(dxf(d,STYLES[0]).includes('STYLE_FURNITURE'));
 S.reset();assert.equal(S.derive(scene),scene);assert.equal(S.swapsAX(A).length,0);S.toggle(S.rows[1],false);S.sync(null,null);S.sync(scene,parsed);assert.ok(S.rows.every(r=>S.visible(r)));
});
